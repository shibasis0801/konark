import {filmColor,sampleFilm} from './film-color.js';
import * as T from 'three';
import {visibleBatches} from './visibility.js';
import {reconstruction} from './reconstruct.js';
import {temporal} from './temporal.js';
import {trails} from './trail.js';
import {slim} from './stage.js';
import {sun,lightLevel} from './sea.js';
import {bloomChain,hdrRGB} from './bloom.js';

// One colour/depth pass supplies contact shadows, the air between the eye
// and each surface, lens bloom and falloff. The mobile path uses the direct
// antialiased renderer and the fog built into each material.
export function finish(renderer,scene,camera,light,allocate){
  const selectBatches=visibleBatches(scene,camera,allocate);
  const key=light.key,air=light.air;
  // The scene itself. Every placement in it is worked out once, here, for
  // whatever is drawn ahead of the picture (the water's mirror, see
  // reflection.js) and for the picture.
  const view=run=>{
    const own=scene.matrixWorldAutoUpdate;
    if(own){scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false}
    try{
      if(!camera.parent&&camera.matrixWorldAutoUpdate)camera.updateMatrixWorld();
      selectBatches();
      run.before?.(renderer,scene,camera);renderer.render(scene,camera)
    }
    finally{scene.matrixWorldAutoUpdate=own}
  };
  if(!renderer.extensions.has('EXT_color_buffer_float')||slim){
    const direct=Object.assign(()=>view(direct),{post:false});
    return direct
  }
  const resolution=new T.Vector2(),crop=new T.Vector4(0,0,1,1);
  const rt=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),depthBuffer:true
  });
  const post=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  // Light scattering and occlusion are slowly varying relative to cloth,
  // rigging and stone. Filter that lighting separately in motion. The main
  // surface, visibility test, sharpening and display transform stay native.
  const illumination=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  // Pack SSGI bounce into 32-bit R11G11B10F when supported (half bandwidth of RGBA16F)
  const rgb=hdrRGB(renderer);
  const bounce=new T.WebGLRenderTarget(1,1,{...rgb,depthBuffer:false});
  const gradeShader=`
      #include <tonemapping_pars_fragment>
      // Reference Rec.2020 AgX (Three.js tonemapping_pars_fragment) + Punchy filmic look.
      // Calibrated for deep cinematic contrast, crisp sunrise amber gradients, rich
      // velvety Kartika Purnima skies and incandescent oil flames without neon shift.
      vec3 grade(vec3 hdr){
        vec3 c=AgXToneMapping(max(hdr,vec3(0.))*1.19);
        c=pow(max(c,vec3(0.)),vec3(1.135));
        float y=dot(c,vec3(.2126,.7152,.0722));
        c=max(vec3(0.),mix(vec3(y),c,1.15));
        return sRGBTransferOETF(vec4(clamp(c,0.,1.),1.)).rgb;
      }
  `;
  const options={
    depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{footprint:{value:1},sceneSize:{value:new T.Vector2()},edgeFilter:{value:false},lighting:{value:illumination.texture},bounceMap:{value:bounce.texture},lightSize:{value:new T.Vector2()},giSize:{value:new T.Vector2()},star:{value:sun},lightLevel,shadowAtlas:{value:null},sunView:{value:key.shadow.matrix},
      bloom:{value:null},bloomGain:{value:.05},frame:{value:0},skyGlow:air.probe,airBeam:air.beam,airShape:air.shape,airDust:air.dust,
      toneMappingExposure:{value:1},exposure:{value:renderer.toneMappingExposure},
      unproject:{value:camera.projectionMatrixInverse},eyeWorld:{value:camera.matrixWorld},crop:{value:crop},image:{value:rt.texture},depthMap:{value:rt.depthTexture},res:{value:resolution},nearFar:{value:new T.Vector2(camera.near,camera.far)}},
    vertexShader:`varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      #include <packing>
      ${gradeShader}
      uniform sampler2D image,depthMap,shadowAtlas,lighting,bounceMap,bloom;
      uniform samplerCube skyGlow;
      uniform vec2 lightSize,giSize,sceneSize;
      uniform mat4 sunView,unproject,eyeWorld;
      uniform vec3 star,airBeam;
      uniform vec4 airShape;
      uniform float lightLevel,bloomGain,frame,airDust;
      uniform bool edgeFilter;
      uniform float footprint,exposure;
      uniform vec2 res,nearFar;
      uniform vec4 crop;
      varying vec2 screenUV;
      vec2 coord;
      float metres(float depth){return nearFar.x*nearFar.y/(nearFar.y-depth*(nearFar.y-nearFar.x));}
      float zAt(vec2 st){return metres(texture2D(depthMap,st).r);}
      // Jimenez et al. (SIGGRAPH 2016) multi-bounce coloured ambient occlusion:
      // light reflecting repeatedly inside sandstone carvings and cloth folds
      // warms and saturates the cavity instead of extinguishing it to neutral grey.
      vec3 multiBounceAO(float vis,vec3 albedo){
        vec3 a=2.0404*albedo-.3324;
        vec3 b=-4.7951*albedo+.6417;
        vec3 c=2.7552*albedo+.6903;
        return max(vec3(vis),((vis*a+b)*vis+c)*vis);
      }
      ${sampleFilm}
      // Sea mist lies against the ground and a thinner haze reaches far
      // higher. Both thin exponentially with height, so the amount of air
      // along any ray has a closed form. Nothing is added below the sea.
      float column(float k,float y0,float dy,float t){
        if(dy<-.00001)t=min(t,max(0.,(y0+2.)/-dy));
        float e=exp(-k*max(y0,-2.)),x=k*dy*t;
        return abs(x)<.002?t*e*(1.-.5*x):(e-exp(-k*(y0+dy*t)))/(k*dy);
      }
      float opticalDepth(float y0,float dy,float t){
        return airShape.x*column(airShape.z,y0,dy,t)+airShape.y*column(airShape.w,y0,dy,t);
      }
      float mist(float y){y=max(y,-2.);return airShape.x*exp(-airShape.z*y)+airShape.y*exp(-airShape.w*y);}
      // Reconstruct an eye-space tangent from the side with the smallest
      // discontinuity. A depth jump across a silhouette is never a surface.
      vec3 tangent(vec2 axis,vec3 sight,float z){
        float za=zAt(coord+axis/res),zb=zAt(coord-axis/res);
        vec3 da=vec3(axis*2.*vec2(unproject[0][0],unproject[1][1])/res,0.);
        return abs(za-z)<abs(zb-z)?da*za+sight*(za-z):da*zb+sight*(z-zb);
      }
      float horizon(vec2 px,vec3 sight,vec3 n,float z,vec2 pixel,float extent){
        float depth=zAt(coord+px/res);
        vec3 d=sight*(depth-z)+vec3(pixel*px*depth,0.);
        float r2=dot(d,d);
        float angle=max(0.,dot(n,d)*inversesqrt(max(r2,.0000001))-.102);
        return angle*(1.-smoothstep(.14,1.,r2/(extent*extent)));
      }
      // Cosine-weighted screen-space indirect radiance bounce. Samples nearby
      // visible lit geometry (khondalite walls, sunlit sand, brass/fire glow)
      // and rejects sky/silhouettes so bounce never leaks across edges.
      vec3 sampleBounce(vec2 px,vec3 sight,vec3 n,float z,vec2 pixel,float reach){
        vec2 uvTap=coord+px/res;
        if(min(uvTap.x,uvTap.y)<.004||max(uvTap.x,uvTap.y)>.996)return vec3(0.);
        float dRaw=texture2D(depthMap,uvTap).r;
        if(dRaw>=.99998)return vec3(0.);
        float depth=metres(dRaw);
        vec3 d=sight*(depth-z)+vec3(pixel*px*depth,0.);
        float r2=dot(d,d);
        if(r2<.0004||r2>reach*reach)return vec3(0.);
        float invR=inversesqrt(r2);
        float facing=max(0.,dot(n,d*invR)-.08);
        if(facing<=0.)return vec3(0.);
        float atten=(1.-smoothstep(.12,1.,r2/(reach*reach)))/(1.+.28*r2);
        vec3 rad=texture2D(image,uvTap).rgb;
        float peak=max(rad.r,max(rad.g,rad.b));
        if(peak>2.8)rad*=2.8/peak;
        return rad*(facing*atten);
      }
      void main(){
        coord=screenUV;
        #if defined(LIGHTING) || defined(BOUNCE)
          // Centring the depth taps prevents horizontal seams when the
          // lighting grid lands exactly between a pair of depth texels.
          coord=(floor(coord*res)+.5)/res;
        #endif
        float depth=texture2D(depthMap,coord).r;
        float z=metres(depth);
        vec2 st=crop.xy+coord/crop.zw;
        vec3 sight=(unproject*vec4(coord*2.-1.,1.,1.)).xyz;
        vec3 ray=mat3(eyeWorld)*sight;
        vec3 eye=eyeWorld[3].xyz;
        // The sky has no surface. Its light crosses the whole atmosphere.
        float reach=depth<1.?z*length(ray):200000.;
        ray=normalize(ray);
        #ifdef BOUNCE
          vec3 indirect=vec3(0.);
          if(depth<.99998&&z<145.){
            vec2 pixel=2.*vec2(unproject[0][0],unproject[1][1])/res;
            float scale=clamp(res.y*crop.w/900.,.84,2.63);
            vec3 t=tangent(vec2(1.,0.),sight,z),b=tangent(vec2(0.,1.),sight,z);
            vec3 n=normalize(cross(t,b));
            float giReach=clamp(.78+.072*z,.85,6.8);
            float giRad=clamp(giReach/(z*pixel.y),5.,44.*scale);
            float phase=6.2831853*fract(52.9829189*fract(dot(floor(coord*giSize)+frame*vec2(19.,37.),vec2(.06711056,.00583715))));
            vec2 dir=vec2(cos(phase),sin(phase));
            mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
            for(int i=0;i<6;i++){
              float k=(float(i)+.45)/6.;
              vec2 pos=round(dir*(2.2+k*k*(giRad-2.2)));
              dir=turn*dir;
              indirect+=sampleBounce(pos,sight,n,z,pixel,giReach);
            }
            indirect*=.23*(1.-smoothstep(65.,145.,z));
          }
          gl_FragColor=vec4(indirect,z);
          return;
        #endif
        #ifdef RESOLVE
          // Each lighting sample carries its own distance. Blend only the
          // neighbours on this side of a silhouette, so neither shade, bounce
          // nor a sunbeam leaks across a mast, a sail or a figure.
          vec2 cell=coord*lightSize-.5,f=fract(cell);
          ivec2 corner=ivec2(floor(cell)),top=ivec2(lightSize)-1;
          vec4 s00=texelFetch(lighting,clamp(corner,ivec2(0),top),0);
          vec4 s10=texelFetch(lighting,clamp(corner+ivec2(1,0),ivec2(0),top),0);
          vec4 s01=texelFetch(lighting,clamp(corner+ivec2(0,1),ivec2(0),top),0);
          vec4 s11=texelFetch(lighting,clamp(corner+ivec2(1,1),ivec2(0),top),0);
          vec4 same=1.-smoothstep(.021,.148,abs(vec4(s00.b,s10.b,s01.b,s11.b)-z)/max(z,.001));
          vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)*same;
          float found=w.x+w.y+w.z+w.w;
          float visibility=1.,deficit=0.,dust=0.;
          vec3 giBounce=vec3(0.);
          if(found>.0001){
            visibility=mix(1.,dot(w,vec4(s00.r,s10.r,s01.r,s11.r))/found,smoothstep(0.,.2,found));
            deficit=dot(w,vec4(s00.g,s10.g,s01.g,s11.g))/found;
            dust=dot(w,vec4(s00.a,s10.a,s01.a,s11.a))/found;
            // Low-frequency indirect bounce uses single hardware bilinear tap
            giBounce=texture2D(bounceMap,coord).rgb*smoothstep(0.,.2,found);
          }
        #else
        vec2 pixel=2.*vec2(unproject[0][0],unproject[1][1])/res;
        float scale=clamp(res.y*crop.w/900.,.84,2.63);
        float visibility=1.;
        vec3 giBounce=vec3(0.);
        if(z<255.){
          vec3 t=tangent(vec2(1.,0.),sight,z),b=tangent(vec2(0.,1.),sight,z);
          vec3 n=normalize(cross(t,b));
          float extent=clamp(.169+.0174*z,.175,1.74);
          float radius=clamp(extent/(z*pixel.y),3.,18.*scale);
          float occ=0.;
          #ifdef LIGHTING
            float aoPhase=6.2831853*fract(52.9829189*fract(dot(floor(coord*lightSize)+frame*vec2(13.,29.),vec2(.06711056,.00583715))));
            vec2 offset=vec2(cos(aoPhase),sin(aoPhase));
            const int AO_DIRS=6;
            const float AO_SCALE=.198;
          #else
            vec2 offset=vec2(.579,.815);
            const int AO_DIRS=9;
            const float AO_SCALE=.134;
          #endif
          mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
          for(int i=0;i<AO_DIRS;i++){
            float k=(float(i)+.381)/float(AO_DIRS);
            vec2 pos=round(offset*(1.1+k*k*(radius-1.1)));
            offset=turn*offset;
            occ+=horizon(pos,sight,n,z,pixel,extent)+horizon(-pos,sight,n,z,pixel,extent);
          }
          visibility=1.-min(.56,occ*AO_SCALE)*(1.-smoothstep(112.,255.,z));
          // 6-step jittered Screen-Space Contact Shadows (micro-raymarched sun shadows):
          // grounds carved reliefs, wheel spokes, stair risers, clay pots, baskets and sandals
          // with sub-centimetre crispness beyond shadow-map texel resolution.
          if(z<44.&&depth<.99998&&airBeam.r+airBeam.g+airBeam.b>.01){
            vec3 sunEye=vec3(dot(eyeWorld[0].xyz,star),dot(eyeWorld[1].xyz,star),dot(eyeWorld[2].xyz,star));
            if(dot(n,sunEye)>.04){
              vec3 posEye=sight*z;
              vec2 projScale=vec2(.5/unproject[0][0],.5/unproject[1][1]);
              float csLen=clamp(.11+.016*z,.12,.78);
              float csThick=clamp(.038+.014*z,.042,.36);
              #ifdef LIGHTING
                vec2 csPx=floor(coord*lightSize);
              #else
                vec2 csPx=floor(coord*res);
              #endif
              float csJit=fract(52.9829189*fract(dot(csPx+frame*vec2(23.,41.),vec2(.06711056,.00583715))));
              float csHit=0.;
              for(int s=0;s<6;s++){
                float t=(float(s)+.35+.6*csJit)/6.;
                vec3 pStep=posEye+sunEye*(csLen*t);
                if(pStep.z>=-nearFar.x)break;
                float stepZ=-pStep.z;
                vec2 uvStep=pStep.xy/stepZ*projScale+.5;
                if(min(uvStep.x,uvStep.y)<.002||max(uvStep.x,uvStep.y)>.998)break;
                float dz=stepZ-zAt(uvStep);
                if(dz>.009+.0035*z&&dz<csThick){
                  csHit=max(csHit,(1.-smoothstep(csThick*.55,csThick,dz))*(1.-.35*t));
                }
              }
              visibility*=1.-csHit*.44*(1.-smoothstep(24.,44.,z));
            }
          }
          #ifndef LIGHTING
          if(depth<.99998&&z<145.){
            float giReach=clamp(.82+.074*z,.9,7.0);
            float giRad=clamp(giReach/(z*pixel.y),5.,48.*scale);
            vec2 dir=vec2(.731,.682);
            for(int i=0;i<12;i++){
              float k=(float(i)+.4)/12.;
              vec2 pos=round(dir*(2.4+k*k*(giRad-2.4)));
              dir=turn*dir;
              giBounce+=sampleBounce(pos,sight,n,z,pixel,giReach);
            }
            giBounce*=.125*(1.-smoothstep(65.,145.,z));
          }
          #endif
        }
        // Estimate broad local contrast from a ring of samples. Reject
        // large ratios so a thin mast never picks up a halo from the sky.
        const vec3 luma=vec3(.213,.715,.072);
        float hereL=dot(texture2D(image,coord).rgb,luma);
        float structure=0.;
        #ifdef LIGHTING
          const int RING_TAPS=6;
          const float RING_GAIN=.108;
        #else
          const int RING_TAPS=9;
          const float RING_GAIN=.073;
        #endif
        for(int i=0;i<RING_TAPS;i++){
          float a=float(i)*2.4;
          vec2 d=vec2(cos(a),sin(a));
          vec3 c=texture2D(image,coord+d*(1.5+float(i)*1.82)*scale/res).rgb;
          float intensity=dot(c,vec3(.19,.69,.12));
          float relative=(hereL-intensity)/(.053+hereL+intensity);
          structure+=relative*(1.-smoothstep(.38,.822,abs(relative)));
        }
        visibility*=1.+RING_GAIN*structure*(1.-smoothstep(.47,1.49,hereL));
        // Sunlight reaches the eye from lit air only. March the stretch
        // of the ray inside the shadow atlas and total the mist that the
        // temple, the trees and the ships leave in shade.
        // Smoke from the hearths, incense and trodden dust hang over the
        // precinct in the evening. Where the sun reaches it, it glows.
        float deficit=0.,dust=0.;
        if(airBeam.r+airBeam.g+airBeam.b>.002){
          vec3 start=(sunView*vec4(eye,1.)).xyz;
          vec3 stepRay=mat3(sunView)*ray;
          vec3 hit0=-start/stepRay,hit1=(1.-start)/stepRay;
          vec3 entry=min(hit0,hit1),ext=max(hit0,hit1);
          float a=max(max(entry.x,entry.y),max(entry.z,0.));
          float b=min(min(ext.x,ext.y),min(ext.z,reach));
          float path=b-a;
          if(path>.01){
            float jitter=fract(52.9829189*fract(dot(floor(st*res*crop.zw)+frame*vec2(47.,17.),vec2(.06711056,.00583715))));
            #ifdef LIGHTING
              const int VOL_STEPS=10;
              float dt=path/10.;
            #else
              const int VOL_STEPS=24;
              float dt=path/24.;
            #endif
            float tau=opticalDepth(eye.y,ray.y,a);
            for(int i=0;i<VOL_STEPS;i++){
              float t=a+(float(i)+jitter)*dt;
              vec3 here=start+t*stepRay;
              float lit=smoothstep(-.0016,-.0004,unpackRGBAToDepth(texture2D(shadowAtlas,here.xy))-here.z);
              float y=eye.y+t*ray.y;
              float rho=mist(y)*dt,fade=exp(-tau-.5*rho);
              deficit+=(1.-lit)*rho*fade;
              // Thickest at head height, fading by the top of the tower.
              dust+=lit*dt*fade*exp(-max(0.,y-5.)*.054)*(1.-smoothstep(.36,.5,max(abs(here.x-.5),abs(here.y-.5))));
              tau+=rho;
            }
          }
        }
        #endif
        #ifdef LIGHTING
          gl_FragColor=vec4(visibility,deficit,z,dust);
        #else
        // Integrate the native raster over the physical display pixel.
        // Reuse the detail taps so small displays retain fine ropes and
        // edges without aliasing. Photo tiles keep the original filter.
        float coverage=smoothstep(1.2,3.6,footprint);
        vec2 span=coverage>0.?vec2(.25)*min(footprint,6.):vec2(1.,0.);
        vec2 dx=span/res,dy=vec2(-span.y,span.x)/res;
        vec3 avg=(texture2D(image,coord+dx).rgb+texture2D(image,coord-dx).rgb+
                    texture2D(image,coord+dy).rgb+texture2D(image,coord-dy).rgb)*.25;
        vec3 hdr=mix(texture2D(image,coord).rgb,avg,.89*coverage);
        float surfaceMask=step(depth,.99998);
        // Approximate surface reflectance tint for multi-bounce AO and SSGI coupling
        float maxC=max(hdr.r,max(hdr.g,hdr.b));
        vec3 approxAlbedo=clamp(hdr/max(maxC,.08)*.56,vec3(.09),vec3(.72));
        vec3 aoColor=mix(vec3(visibility),multiBounceAO(visibility,approxAlbedo),.76);
        hdr*=mix(vec3(.99,.996,1.01),vec3(1.),visibility)*aoColor;
        // Add subtle physically grounded indirect radiance bounce (strongest in
        // open shade and warm khondalite/sandstone enclosures, muted on bright sky/sunlit peaks).
        float shadeWeight=surfaceMask*(1.-smoothstep(.35,1.65,maxC));
        hdr+=giBounce*approxAlbedo*.62*shadeWeight;
        // A small four-way high pass preserves weave and stone pores.
        vec3 contrast=(hdr-avg*visibility)*(1.-coverage);
        #ifdef RESOLVE
          if(edgeFilter){
            // Use the same four taps as the sharpener to soften subpixel
            // rigging and thin highlights without blurring mineral texture.
            float signal=abs(dot(contrast,vec3(.22,.67,.11)));
            float edgeMix=smoothstep(.087,.37,signal/(.067+dot(avg,vec3(.22,.67,.11))));
            hdr+=mix(.231*clamp(contrast,-hdr*.31,hdr*.39),-.258*contrast,edgeMix);
          }else
        #endif
        #ifdef PERCEPTUAL
        hdr+=.265*clamp(contrast,-hdr*.34,hdr*.42);
        #else
        hdr+=.205*clamp(contrast,-hdr*.34,hdr*.39);
        #endif
        // The air takes light away along the ray and adds the light of
        // the sky behind it. Lit mist adds the sun, strongest toward it.
        float clear=exp(-opticalDepth(eye.y,ray.y,reach)),veil=1.-clear;
        float toSun=dot(ray,star);
        // Dual-lobe Henyey-Greenstein Mie forward scatter for luminous sun shafts
        vec2 phase=vec2(1.6084,1.1225)-vec2(1.56,.7)*toSun;
        float forward=dot(vec2(.029,.014),inversesqrt(phase)/phase)+.009*(1.+toSun*toSun);
        vec3 airInscatter=vec3(0.);
        if(veil>.0015){
          vec3 horizonGlow=textureLod(skyGlow,vec3(ray.x,max(ray.y,0.)*.6+.07,ray.z),2.4).rgb;
          vec3 domeGlow=textureLod(skyGlow,vec3(0.,1.,0.),5.).rgb;
          // Preserve distant silhouette contrast into the rising sun without haze washout
          float glareTrim=1.-.23*max(0.,toSun)*toSun*toSun*(1.-clamp(lightLevel-1.,0.,1.));
          airInscatter=mix(horizonGlow,domeGlow,.27)*veil*glareTrim;
        }
        hdr=hdr*clear+airInscatter+airBeam*forward*(max(0.,veil-deficit)+dust*airDust*1.44);
        // Glare forms inside the lens, after the air.
        hdr=mix(hdr,texture2D(bloom,st).rgb,bloomGain);
        float lum=dot(hdr,vec3(.23,.68,.09));
        // Saturated highlights roll gracefully into AgX. Preserve a clean black
        // floor for fine carving structure in eaves and shaded fabric.
        float late=clamp(lightLevel-1.,0.,1.);
        float shoulder=max(0.,lum-1.15);
        hdr=mix(vec3(lum),hdr,mix(1.01,.88,late));
        // Gentle midtone lift calibrated for AgX Punchy without blowing out sunlit clouds.
        float lit=1.-smoothstep(.26,1.15,lum);
        float middle=smoothstep(.011,.112,lum);
        hdr*=(1.04+.09*lit+(.15+.42*late)*lit*middle)/(1.+.058*shoulder);
        hdr+=vec3(.0016,.00205,.00285)*(1.-smoothstep(.024,.23,lum));
        hdr*=mix(vec3(.956,.998,1.048),vec3(1.038,1.005,.952),smoothstep(.03,.58,lum));
        vec2 off=st-.5;
        hdr*=1.-.38*pow(dot(off,off),1.16);
        // Unified AgX Punchy filmic display transform across all render paths
        gl_FragColor=vec4(filmSample(max(hdr,vec3(0.))*exposure),1.);
        gl_FragColor.rgb=(gl_FragColor.rgb-.5)*1.018+.5;
        float noise=fract(52.982*fract(dot(floor(st*res*crop.zw)+frame*vec2(17.,31.),vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(noise-.5)*(
        #ifdef PERCEPTUAL
          .0046
        #else
          .0088
        #endif
        );
        #endif
      }`
  };
  const single=new T.ShaderMaterial(options);
  const scatter=new T.ShaderMaterial({...options,defines:{LIGHTING:1}});
  const gi=new T.ShaderMaterial({...options,defines:{BOUNCE:1}});
  const combine=new T.ShaderMaterial({...options,defines:{RESOLVE:1}});
  const graded=new T.ShaderMaterial({...options,defines:{RESOLVE:1,PERCEPTUAL:1}});
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),single);
  post.add(screen);
  const u=options.uniforms;
  const color=filmColor(renderer,post,quadCamera,screen,gradeShader);
  Object.assign(u,color.uniforms);
  const moved=trails(renderer,camera);
  const aa=temporal(renderer,camera,post,quadCamera,screen,moved.texture);
  const glare=bloomChain(renderer,post,quadCamera,screen);
  const superRes=reconstruction(renderer,camera,post,quadCamera,screen,moved.texture);
  const display=new T.Vector2();
  const run=Object.assign((playing=false,fast=false,raw=null,output8k=false,ship=null,maximum=false)=>{
    // A device that could not keep up draws straight to the screen from here on.
    if(!run.post){renderer.setRenderTarget(null);view(run);return}
    u.nearFar.value.set(camera.near,camera.far);u.edgeFilter.value=fast;
    u.toneMappingExposure.value=1;u.exposure.value=renderer.toneMappingExposure;
    u.bloomGain.value=.052+.05*Math.min(1,Math.max(0,lightLevel.value-1));
    u.frame.value=playing?(u.frame.value+1)%64:0;
    const box=camera.view;
    if(box?.enabled)crop.set(box.offsetX/box.fullWidth,1-(box.offsetY+box.height)/box.fullHeight,box.fullWidth/box.width,box.fullHeight/box.height);
    else crop.set(0,0,1,1);
    renderer.getDrawingBufferSize(display);
    const reconstruct=playing&&raw&&!box?.enabled;
    resolution.copy(reconstruct?raw:display);
    u.footprint.value=maximum&&!box?.enabled?display.x/Math.max(1,innerWidth*devicePixelRatio):1;
    // Exposure is folded into the table coordinates. Photo tiles and
    // 1:1 native displays retain the continuous analytical curve.
    color.select(u.footprint.value>1.2);
    u.sceneSize.value.copy(resolution);
    if(reconstruct)u.edgeFilter.value=false;
    const area=resolution.x*resolution.y;
    const samples=fast||area>3900000?0:Math.min(4,renderer.capabilities.maxSamples);
    // The same framebuffer test gates the scene and the lighting passes.
    // Retain RGBA16F when this GPU cannot draw to R11G11B10F.
    const packed=playing&&samples===0&&rgb.format===T.RGBFormat;
    const colour=packed?rgb.format:T.RGBAFormat;
    if(samples!==rt.samples||colour!==rt.texture.format){
      rt.dispose();rt.samples=samples;
      rt.texture.format=colour;
      rt.texture.type=packed?rgb.type:T.HalfFloatType
    }
    rt.setSize(resolution.x,resolution.y);
    const upscale=output8k&&reconstruct;
    if(upscale)superRes.begin(rt,display,resolution,ship);
    else superRes.reset();
    if(reconstruct&&!upscale)aa.begin(rt,display,resolution);
    else aa.reset();
    renderer.setRenderTarget(rt);view(run);
    // The people's own movement, while the lens still has this frame's offset.
    if(reconstruct)moved.draw(resolution);else moved.reset();
    if(reconstruct&&!upscale)aa.restore();
    u.image.value=rt.texture;
    u.shadowAtlas.value=key.shadow.map.texture;
    if(playing){
      // Crossing from 3272 to 3072 scene pixels should lower the cost
      // of the wide lighting pass as well. Keep its pitch consistent.
      const divisor=upscale?4:area>17400000?4:area>5800000?3:2;
      const w=Math.ceil(resolution.x/divisor),h=Math.ceil(resolution.y/divisor);
      const gw=Math.max(1,Math.ceil(w/2)),gh=Math.max(1,Math.ceil(h/2));
      illumination.setSize(w,h);bounce.setSize(gw,gh);u.lightSize.value.set(w,h);u.giSize.value.set(gw,gh);
      screen.material=scatter;
      renderer.setRenderTarget(illumination);
      renderer.render(post,quadCamera);
      screen.material=gi;
      renderer.setRenderTarget(bounce);
      renderer.render(post,quadCamera);
      if(upscale){
        u.bloom.value=glare(rt.texture,resolution.x,resolution.y);
        screen.material=graded;
        superRes.resolve(moved.active);
        return
      }
      if(reconstruct){
        u.image.value=aa.resolve();
        resolution.copy(display)
      }
      u.bloom.value=glare(u.image.value,resolution.x,resolution.y);
      screen.material=combine
    }else{
      // A tiled photograph keeps the glare of the whole frame, which the
      // untiled pass before it has just measured.
      if(!box?.enabled||!u.bloom.value)u.bloom.value=glare(rt.texture,resolution.x,resolution.y);
      screen.material=single
    }
    renderer.setRenderTarget(null);renderer.render(post,quadCamera)
  },{post:true});
  return run
}
