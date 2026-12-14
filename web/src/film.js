import * as T from 'three';
import {reconstruction} from './reconstruct.js';
import {temporal} from './temporal.js';
import {trails} from './trail.js';
import {slim} from './stage.js';
import {sun,lightLevel} from './sea.js';
import {bloomChain} from './bloom.js';

// One colour/depth pass supplies contact shadows, the air between the eye
// and each surface, lens bloom and falloff. The mobile path uses the direct
// antialiased renderer and the fog built into each material.
export function finish(renderer,scene,camera,light){
  const key=light.key,air=light.air;
  // The scene itself. Every placement in it is worked out once, here, for
  // whatever is drawn ahead of the picture (the water's mirror, see
  // reflection.js) and for the picture.
  const view=run=>{
    const own=scene.matrixWorldAutoUpdate;
    if(own){scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false}
    try{run.before?.(renderer,scene,camera);renderer.render(scene,camera)}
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
  const options={
    depthWrite:false,depthTest:false,
    uniforms:{sceneSize:{value:new T.Vector2()},edgeFilter:{value:false},lighting:{value:illumination.texture},lightSize:{value:new T.Vector2()},star:{value:sun},lightLevel,shadowAtlas:{value:null},sunView:{value:key.shadow.matrix},
      bloom:{value:null},bloomGain:{value:.05},frame:{value:0},skyGlow:air.probe,airBeam:air.beam,airShape:air.shape,airDust:air.dust,
      unproject:{value:camera.projectionMatrixInverse},eyeWorld:{value:camera.matrixWorld},crop:{value:crop},image:{value:rt.texture},depthMap:{value:rt.depthTexture},res:{value:resolution},nearFar:{value:new T.Vector2(camera.near,camera.far)}},
    vertexShader:`varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      #include <packing>
      #ifdef PERCEPTUAL
        #include <tonemapping_pars_fragment>
      #endif
      uniform sampler2D image,depthMap,shadowAtlas,lighting,bloom;
      uniform samplerCube skyGlow;
      uniform vec2 lightSize,sceneSize;
      uniform mat4 sunView,unproject,eyeWorld;
      uniform vec3 star,airBeam;
      uniform vec4 airShape;
      uniform float lightLevel,bloomGain,frame,airDust;
      uniform bool edgeFilter;
      uniform vec2 res,nearFar;
      uniform vec4 crop;
      varying vec2 screenUV;
      vec2 coord;
      float metres(float depth){return nearFar.x*nearFar.y/(nearFar.y-depth*(nearFar.y-nearFar.x));}
      float zAt(vec2 st){return metres(texture2D(depthMap,st).r);}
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
      void main(){
        coord=screenUV;
        #ifdef LIGHTING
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
        #ifdef RESOLVE
          // Each lighting sample carries its own distance. Blend only the
          // neighbours on this side of a silhouette, so neither shade nor
          // a sunbeam leaks across a mast, a sail or a figure.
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
          if(found>.0001){
            visibility=mix(1.,dot(w,vec4(s00.r,s10.r,s01.r,s11.r))/found,smoothstep(0.,.2,found));
            deficit=dot(w,vec4(s00.g,s10.g,s01.g,s11.g))/found;
            dust=dot(w,vec4(s00.a,s10.a,s01.a,s11.a))/found;
          }
        #else
        vec2 pixel=2.*vec2(unproject[0][0],unproject[1][1])/res;
        float scale=clamp(res.y*crop.w/900.,.84,2.63);
        float visibility=1.;
        if(z<255.){
          vec3 t=tangent(vec2(1.,0.),sight,z),b=tangent(vec2(0.,1.),sight,z);
          vec3 n=normalize(cross(t,b));
          float extent=clamp(.169+.0174*z,.175,1.74);
          float radius=clamp(extent/(z*pixel.y),3.,18.*scale);
          float occ=0.;
          vec2 offset=vec2(.579,.815);
          mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
          for(int i=0;i<9;i++){
            float k=(float(i)+.381)/9.;
            vec2 pos=round(offset*(1.1+k*k*(radius-1.1)));
            offset=turn*offset;
            occ+=horizon(pos,sight,n,z,pixel,extent)+horizon(-pos,sight,n,z,pixel,extent);
          }
          visibility=1.-min(.54,occ*.131)*(1.-smoothstep(112.,255.,z));
        }
        // Estimate broad local contrast from a ring of samples. Reject
        // large ratios so a thin mast never picks up a halo from the sky.
        const vec3 luma=vec3(.213,.715,.072);
        float hereL=dot(texture2D(image,coord).rgb,luma);
        float structure=0.;
        for(int i=0;i<9;i++){
          float a=float(i)*2.4;
          vec2 d=vec2(cos(a),sin(a));
          vec3 c=texture2D(image,coord+d*(1.5+float(i)*1.82)*scale/res).rgb;
          float intensity=dot(c,vec3(.19,.69,.12));
          float relative=(hereL-intensity)/(.053+hereL+intensity);
          structure+=relative*(1.-smoothstep(.38,.822,abs(relative)));
        }
        visibility*=1.+.073*structure*(1.-smoothstep(.47,1.49,hereL));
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
            float dt=path/18.,tau=opticalDepth(eye.y,ray.y,a);
            for(int i=0;i<18;i++){
              float t=a+(float(i)+jitter)*dt;
              vec3 here=start+t*stepRay;
              float lit=smoothstep(-.0016,-.0004,unpackRGBAToDepth(texture2D(shadowAtlas,here.xy))-here.z);
              float y=eye.y+t*ray.y;
              float rho=mist(y)*dt,fade=exp(-tau-.5*rho);
              deficit+=(1.-lit)*rho*fade;
              // Thickest at head height, fading by the top of the tower.
              dust+=lit*dt*fade*exp(-max(0.,y-5.)*.058)*(1.-smoothstep(.36,.5,max(abs(here.x-.5),abs(here.y-.5))));
              tau+=rho;
            }
          }
        }
        #endif
        #ifdef LIGHTING
          gl_FragColor=vec4(visibility,deficit,z,dust);
        #else
        vec3 hdr=texture2D(image,coord).rgb;
        hdr*=mix(vec3(.983,1.,1.018),vec3(1.),visibility)*visibility;
        // A small four-way high pass preserves weave and stone pores.
        vec2 dx=vec2(1./res.x,0.),dy=vec2(0.,1./res.y);
        vec3 avg=(texture2D(image,coord+dx).rgb+texture2D(image,coord-dx).rgb+
                    texture2D(image,coord+dy).rgb+texture2D(image,coord-dy).rgb)*.25;
        vec3 contrast=hdr-avg*visibility;
        #ifdef RESOLVE
          if(edgeFilter){
            // Use the same four taps as the sharpener to soften subpixel
            // rigging and thin highlights without blurring mineral texture.
            float signal=abs(dot(contrast,vec3(.22,.67,.11)));
            float edgeMix=smoothstep(.087,.37,signal/(.067+dot(avg,vec3(.22,.67,.11))));
            hdr+=mix(.231*clamp(contrast,-hdr*.31,hdr*.39),-.258*contrast,edgeMix);
          }else
        #endif
        hdr+=.205*clamp(contrast,-hdr*.34,hdr*.39);
        // The air takes light away along the ray and adds the light of
        // the sky behind it. Lit mist adds the sun, strongest toward it.
        float clear=exp(-opticalDepth(eye.y,ray.y,reach)),veil=1.-clear;
        float toSun=dot(ray,star);
        float forward=.0336/pow(1.5776-1.52*toSun,1.5)+.011*(1.+toSun*toSun);
        vec3 horizonGlow=textureLod(skyGlow,vec3(ray.x,max(ray.y,0.)*.6+.07,ray.z),2.4).rgb;
        vec3 domeGlow=textureLod(skyGlow,vec3(0.,1.,0.),5.).rgb;
        hdr=hdr*clear+mix(horizonGlow,domeGlow,.27)*veil+airBeam*forward*(max(0.,veil-deficit)+dust*airDust);
        // Glare forms inside the lens, after the air.
        hdr=mix(hdr,texture2D(bloom,st).rgb,bloomGain);
        float lum=dot(hdr,vec3(.23,.68,.09));
        // Saturated highlights go pale gradually. Preserve a small black
        // pedestal for fine structure in eaves and shaded fabric.
        float late=clamp(lightLevel-1.,0.,1.);
        float shoulder=max(0.,lum-1.05);
        hdr=mix(vec3(lum),hdr,mix(.991,.864,late));
        // A modest midtone lift without expanding the sun or its reflection.
        float lit=1.-smoothstep(.28,1.13,lum);
        float middle=smoothstep(.011,.112,lum);
        hdr*=(.988+.096*lit+(.165+.44*late)*lit*middle)/(1.+.079*shoulder);
        hdr+=vec3(.00176,.00221,.00303)*(1.-smoothstep(.024,.23,lum));
        hdr*=mix(vec3(.942,.999,1.062),vec3(1.045,1.006,.942),smoothstep(.03,.56,lum));
        vec2 off=st-.5;
        hdr*=1.-.49*pow(dot(off,off),1.14);
        gl_FragColor=vec4(hdr,1.);
        #ifdef PERCEPTUAL
          gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(hdr),1.));
        #else
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #endif
        gl_FragColor.rgb=(gl_FragColor.rgb-.5)*1.024+.5;
        #ifndef PERCEPTUAL
        float noise=fract(52.982*fract(dot(floor(st*res*crop.zw),vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(noise-.5)*.0105;
        #endif
        #endif
      }`
  };
  const single=new T.ShaderMaterial(options);
  const scatter=new T.ShaderMaterial({...options,defines:{LIGHTING:1},toneMapped:false});
  const combine=new T.ShaderMaterial({...options,defines:{RESOLVE:1}});
  const graded=new T.ShaderMaterial({...options,toneMapped:false,defines:{RESOLVE:1,PERCEPTUAL:1},
    uniforms:{...options.uniforms,toneMappingExposure:{value:renderer.toneMappingExposure}}});
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),single);
  post.add(screen);
  const u=options.uniforms;
  const moved=trails(renderer,camera);
  const aa=temporal(renderer,camera,post,quadCamera,screen,moved.texture);
  const glare=bloomChain(renderer,post,quadCamera,screen);
  const superRes=reconstruction(renderer,camera,post,quadCamera,screen,moved.texture);
  const display=new T.Vector2();
  const run=Object.assign((playing=false,fast=false,raw=null,output8k=false,ship=null)=>{
    // A device that could not keep up draws straight to the screen from here on.
    if(!run.post){renderer.setRenderTarget(null);view(run);return}
    u.nearFar.value.set(camera.near,camera.far);u.edgeFilter.value=fast;
    u.bloomGain.value=.052+.05*Math.min(1,Math.max(0,lightLevel.value-1));
    u.frame.value=playing?(u.frame.value+1)%64:0;
    const box=camera.view;
    if(box?.enabled)crop.set(box.offsetX/box.fullWidth,1-(box.offsetY+box.height)/box.fullHeight,box.fullWidth/box.width,box.fullHeight/box.height);
    else crop.set(0,0,1,1);
    renderer.getDrawingBufferSize(display);
    const reconstruct=playing&&raw&&!box?.enabled;
    resolution.copy(reconstruct?raw:display);
    u.sceneSize.value.copy(resolution);
    if(reconstruct)u.edgeFilter.value=false;
    const area=resolution.x*resolution.y;
    const samples=fast||area>3900000?0:Math.min(4,renderer.capabilities.maxSamples);
    // Opaque HDR scene colour. The resolve consumes RGB only. Keep RGBA16F
    // for multisampling and tiled photos, and pack the large gameplay target.
    const packed=playing&&area>3900000;
    const colour=packed?T.RGBFormat:T.RGBAFormat;
    if(samples!==rt.samples||colour!==rt.texture.format){
      rt.dispose();rt.samples=samples;
      rt.texture.format=colour;
      rt.texture.type=packed?T.UnsignedInt101111Type:T.HalfFloatType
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
      const divisor=upscale?Math.max(3,Math.sqrt(area/1870000)):area>17400000?4:area>5800000?3:2;
      const w=Math.ceil(resolution.x/divisor),h=Math.ceil(resolution.y/divisor);
      illumination.setSize(w,h);u.lightSize.value.set(w,h);
      screen.material=scatter;
      renderer.setRenderTarget(illumination);
      renderer.render(post,quadCamera);
      if(upscale){
        u.bloom.value=glare(rt.texture,resolution.x,resolution.y);
        screen.material=graded;
        superRes.resolve();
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

