import * as T from 'three';
import {reconstruction} from './reconstruct.js';
import {temporal} from './temporal.js';
import {sun,lightLevel} from './sea.js';

// One colour/depth pass supplies contact shadows, lens falloff and a small
// highlight diffusion. The mobile path uses the direct antialiased renderer.
export function finish(renderer,scene,camera,key){
  if(!renderer.extensions.has('EXT_color_buffer_float')||matchMedia('(max-width:700px)').matches)
    return ()=>renderer.render(scene,camera);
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
      unproject:{value:camera.projectionMatrixInverse},eyeWorld:{value:camera.matrixWorld},crop:{value:crop},image:{value:rt.texture},depthMap:{value:rt.depthTexture},res:{value:resolution},nearFar:{value:new T.Vector2(camera.near,camera.far)}},
    vertexShader:`varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      #include <packing>
      #ifdef PERCEPTUAL
        #include <tonemapping_pars_fragment>
      #endif
      uniform sampler2D image,depthMap,shadowAtlas,lighting;
      uniform vec2 lightSize,sceneSize;
      uniform mat4 sunView,unproject,eyeWorld;
      uniform vec3 star;
      uniform float lightLevel;
      uniform bool edgeFilter;
      uniform vec2 res,nearFar;
      uniform vec4 crop;
      varying vec2 screenUV;
      vec2 coord;
      float zAt(vec2 st){
        float depth=texture2D(depthMap,st).r;
        return nearFar.x*nearFar.y/(nearFar.y-depth*(nearFar.y-nearFar.x));
      }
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
        float z=zAt(coord);
        vec2 st=crop.xy+coord/crop.zw;
        #ifdef RESOLVE
          // Avoid bringing an occlusion value from the far side of a
          // silhouette onto a bright ribbon or a sail against the sky.
          vec4 field=texture2D(lighting,coord);
          float zSample=zAt((floor((floor(coord*lightSize)+.5)*sceneSize/lightSize)+.5)/sceneSize);
          float edge=smoothstep(.021,.148,abs(zSample-z)/max(z,.001));
          float visibility=mix(field.a,1.,edge);
          vec3 glow=field.rgb;
        #else
        vec3 sight=(unproject*vec4(coord*2.-1.,1.,1.)).xyz;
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
        vec3 glow=vec3(0.);
        // Reuse the highlight samples to estimate broad local contrast.
        // Reject large ratios so a thin mast never picks up a sky halo.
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
          glow+=min(c,vec3(3.9))*smoothstep(.49,1.9,intensity);
        }
        glow*=.0074;
        visibility*=1.+.073*structure*(1.-smoothstep(.47,1.49,hereL));
        vec3 ray=mat3(eyeWorld)*sight;
        vec3 eye=eyeWorld[3].xyz;
        float clipped=z*length(ray);
        ray=normalize(ray);
        float glare=max(0.,dot(star,ray));
        float dusk=max(0.,lightLevel-1.);
        vec3 sunTint=mix(vec3(1.,.874,.679),vec3(1.,.474,.164),step(.5,lightLevel));
        if(glare>.2 && dusk<.94){
          // Integrate only the stretch of mist within the shadow atlas.
          vec3 start=(sunView*vec4(eye,1.)).xyz;
          vec3 stepRay=mat3(sunView)*ray;
          vec3 hit0=-start/stepRay,hit1=(1.-start)/stepRay;
          vec3 entry=min(hit0,hit1),ext=max(hit0,hit1);
          float a=max(max(entry.x,entry.y),max(entry.z,0.));
          float b=min(min(ext.x,ext.y),min(ext.z,clipped));
          float path=max(0.,b-a);
          float diffusion=0.;
          if(path>.01){
            float jitter=fract(52.982*fract(dot(floor(st*res*crop.zw),vec2(.06711056,.00583715))));
            for(int i=0;i<18;i++){
              float t=a+(float(i)+jitter)*path/18.;
              vec3 here=start+t*stepRay;
              float floorDepth=unpackRGBAToDepth(texture2D(shadowAtlas,here.xy));
              float lit=step(here.z-.00052,floorDepth);
              diffusion+=lit*exp(-max(0.,eye.y+t*ray.y-4.)*.071);
            }
            diffusion*=path*.000091;
          }
          float lobe=pow(glare,21.);
          float halo=.024*pow(glare,9.)+.093*pow(glare,470.)+.219*pow(glare,2651.);
          glow+=sunTint*(diffusion*(.12*glare+1.19*lobe)+halo*smoothstep(3.,320.,clipped))*(1.-smoothstep(.19,.94,dusk));
        }
        #endif
        #ifdef LIGHTING
          gl_FragColor=vec4(glow,visibility);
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
        hdr+=glow;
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
  const aa=temporal(renderer,camera,post,quadCamera,screen);
  const superRes=reconstruction(renderer,camera,post,quadCamera,screen);
  const display=new T.Vector2();
  return (playing=false,fast=false,raw=null,output8k=false,ship=null)=>{
    u.nearFar.value.set(camera.near,camera.far);u.edgeFilter.value=fast;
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
    renderer.setRenderTarget(rt);renderer.render(scene,camera);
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
        screen.material=graded;
        superRes.resolve();
        return
      }
      if(reconstruct){
        u.image.value=aa.resolve();
        resolution.copy(display)
      }
      screen.material=combine
    }else screen.material=single;
    renderer.setRenderTarget(null);renderer.render(post,quadCamera)
  }
}

