import * as T from 'three';
import {course} from './rig.js';

// Each group covers all four quadrants. The full cycle visits every cell
// of a 4x4 grid and sums to zero. A camera cut invalidates the history.
const pattern=[[1,-3],[-1,3],[-3,-1],[3,1],[-3,3],[3,-3],[1,1],[-1,-1],
               [3,-1],[-3,1],[1,3],[-1,-3],[-3,-3],[3,3],[-1,1],[1,-1]];
export function reconstruction(renderer,camera,post,quad,screen,trail){
 // The game's opaque WebGL surface has no destination alpha channel.
 // Avoid a second 33-million-pixel write after presenting an 8K frame.
 const opaque=renderer.getContext().getContextAttributes()?.alpha===false;
 const make=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const history=[make(),make()],surface=make();
 const last=new T.Matrix4(),prevModel=new T.Matrix4(),eye=new T.Vector3(),look=new T.Quaternion();
 const u={frame:{value:surface.texture},depth:{value:null},lastFrame:{value:null},trail:{value:trail},
   previous:{value:new T.Matrix4()},prevOrigin:{value:new T.Vector3()},localFromEye:{value:new T.Matrix4()},deckToClip:{value:new T.Matrix4()},
   waterPlane:{value:new T.Vector4()},travel:{value:false},valid:{value:false},hasMovers:{value:false},stillCam:{value:false},size:{value:new T.Vector2()},offset:{value:new T.Vector2()},
   frustum:{value:new T.Vector4()}};
 const settings={toneMapped:false,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'};
 // A contour has one orientation and two end points per source cell.
 // Trace once there. All the 8K pixels inside that cell keep their own
 // subpixel position, motion, depth rejection and final coverage.
 const contours=make();
 contours.texture.minFilter=contours.texture.magFilter=T.NearestFilter;
 const trace=new T.ShaderMaterial({...settings,uniforms:{frame:u.frame,size:u.size},fragmentShader:`
    uniform sampler2D frame;
    uniform vec2 size;
    float tone(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){
      ivec2 cell=ivec2(gl_FragCoord.xy),end=ivec2(size)-1;
      vec2 px=1./size,mid=gl_FragCoord.xy*px;
      vec3 m=texelFetch(frame,cell,0).rgb;
      vec3 w=texelFetch(frame,max(cell-ivec2(1,0),ivec2(0)),0).rgb;
      vec3 e=texelFetch(frame,min(cell+ivec2(1,0),end),0).rgb;
      vec3 s=texelFetch(frame,max(cell-ivec2(0,1),ivec2(0)),0).rgb;
      vec3 n=texelFetch(frame,min(cell+ivec2(0,1),end),0).rgb;
      float lm=tone(m),lw=tone(w),le=tone(e),ls=tone(s),ln=tone(n);
      float lo=min(lm,min(min(lw,le),min(ls,ln))),hi=max(lm,max(max(lw,le),max(ls,ln)));
      float range=hi-lo;
      if(range<max(.02,hi*.11)){gl_FragColor=vec4(0.);return;}
      float lnw=tone(texture2D(frame,mid+vec2(-px.x,px.y)).rgb),lne=tone(texture2D(frame,mid+px).rgb);
      float lsw=tone(texture2D(frame,mid-px).rgb),lse=tone(texture2D(frame,mid+vec2(px.x,-px.y)).rgb);
      bool level=abs(lnw+lsw-2.*lw)+2.*abs(ln+ls-2.*lm)+abs(lne+lse-2.*le)>=
                 abs(lnw+lne-2.*ln)+2.*abs(lw+le-2.*lm)+abs(lsw+lse-2.*ls);
      float l1=level?ls:lw,l2=level?ln:le;
      bool first=abs(l1-lm)>=abs(l2-lm);
      float limit=.25*max(abs(l1-lm),abs(l2-lm));
      float mean=.5*((first?l1:l2)+lm),side=first?-1.:1.;
      vec2 across=level?vec2(0.,px.y*side):vec2(px.x*side,0.),along=level?vec2(px.x,0.):vec2(0.,px.y);
      vec2 start=mid+across*.5;
      float back=1.,ahead=1.;
      float e1=tone(texture2D(frame,start-along).rgb)-mean,e2=tone(texture2D(frame,start+along).rgb)-mean;
      bool end1=abs(e1)>=limit,end2=abs(e2)>=limit;
      for(int i=0;i<4;i++){
        if(end1&&end2)break;
        if(!end1){back+=2.0;e1=tone(texture2D(frame,start-along*back).rgb)-mean;end1=abs(e1)>=limit;}
        if(!end2){ahead+=2.0;e2=tone(texture2D(frame,start+along*ahead).rgb)-mean;end2=abs(e2)>=limit;}
      }
      // Where the step ends by this cell's row changing, the outline has
      // come half way into the cell. Where the row beyond changes, it has
      // gone half way out. Between the two it crosses in a straight line.
      // The two signed extents are integers in [1,9]. Store both
      // endpoints and the two orientation bits exactly in RGBA8.
      float left=((e1<0.)==(lm<mean))?-back:back;
      float right=((e2<0.)==(lm<mean))?-ahead:ahead;
      gl_FragColor=vec4((vec2(left,right)+10.)/255.,(float(level)+2.*float(first))/255.,smoothstep(.11,.3,range/hi));
    }`});
 u.contours={value:contours.texture};
 const accumulate=new T.ShaderMaterial({...settings,uniforms:u,
   vertexShader:`
    uniform mat4 previous,localFromEye;
    uniform vec4 frustum,waterPlane;
    varying vec2 st;
    varying vec3 vDeckRay,vRayClip;
    varying float vWaterRay;
    void main(){
      st=uv;
      vec3 vRayEye=vec3((uv*2.-1.)*frustum.xy,-1.);
      vDeckRay=mat3(localFromEye)*vRayEye;
      vRayClip=(previous*vec4(vRayEye,0.)).xyw;
      vWaterRay=dot(waterPlane.xyz,vRayEye);
      gl_Position=vec4(position.xy,0.,1.);
    }`,
   fragmentShader:`
    varying vec2 st;
    varying vec3 vDeckRay,vRayClip;
    varying float vWaterRay;
    uniform sampler2D frame,depth,lastFrame,trail;
    uniform mat4 localFromEye,deckToClip;
    uniform vec3 prevOrigin;
    uniform bool travel,valid,hasMovers,stillCam;
    uniform vec4 frustum,waterPlane;
    uniform vec2 size,offset;
    // Alpha preserves the distance of the visible surface in logarithmic
    // metres (matches rig.js trail depth encoding identically).
    float encode(float z){return log2(max(.05,z))*.058+.262;}
    uniform sampler2D contours;
    vec3 mend(ivec2 cell,vec2 rel,float fine,vec3 soft,vec3 m,vec3 w,vec3 e,vec3 s,vec3 n){
      vec4 shape=texelFetch(contours,cell,0);
      if(shape.a==0.)return soft;
      vec2 reach=round(shape.xy*255.)-10.;
      int flags=int(round(shape.z*255.));
      bool level=(flags&1)!=0,first=flags>=2;
      float side=first?-1.:1.;
      vec3 beyond=level?(first?s:n):(first?w:e);
      float run=level?rel.x:rel.y,rise=(level?rel.y:rel.x)*side;
      float d1=abs(reach.x)+run,d2=abs(reach.y)-run;
      float lean=(.5-min(d1,d2)/(d1+d2))*sign(d1<d2?reach.x:reach.y);
      vec3 drawn=mix(m,beyond,smoothstep(-fine,fine,rise-.5+lean));
      return mix(soft,drawn,shape.a);
    }
    void main(){
      vec2 samplePos=st*size+offset,base=clamp(floor(samplePos)+.5,vec2(.5),size-.5),px=1./size;
      vec2 err=samplePos-base;
      float fine=.62*fwidth(samplePos.x);
      ivec2 cell=ivec2(base);
      float value=texelFetch(depth,cell,0).r;
      float z=1./(frustum.z+frustum.w*value);
      vec3 now=texture2D(frame,samplePos*px).rgb;
      float zCode=encode(z);
      if(!valid){gl_FragColor=vec4(now,zCode);return;}
      // Fast-path sky pixels using vertex-interpolated rayClip (zero mat4*vec4 at 33.2M px)
      if(value>=1.){
        vec4 oldSky;
        bool lostSky=false;
        if(stillCam){
          oldSky=texelFetch(lastFrame,ivec2(gl_FragCoord.xy),0);
        }else{
          vec2 uvSky=vRayClip.xy/vRayClip.z*.5+.5;
          lostSky=vRayClip.z<=0.||min(uvSky.x,uvSky.y)<0.||max(uvSky.x,uvSky.y)>1.;
          oldSky=texture2D(lastFrame,clamp(uvSky,vec2(0.),vec2(1.)));
        }
        float skyGap=abs(zCode-oldSky.a);
        float keepSky=lostSky?0.:.86*(1.-smoothstep(.0031,.0104,skyGap));
        vec3 deltaSky=oldSky.rgb-now;
        keepSky*=1.-.84*smoothstep(.029,.172,abs(dot(deltaSky,vec3(.21,.69,.10))));
        gl_FragColor=vec4(now+keepSky*clamp(deltaSky,-.069,.069),zCode);
        return;
      }
      // Vertex-interpolated waterPlane distance (1 FMA instead of 4-term dot at 8K)
      float surf=1.-smoothstep(.68,1.28,abs(vWaterRay*z+waterPlane.w));
      vec2 uv=st;
      float wasCode=zCode;
      bool lost=false;
      bool exactFetch=stillCam;
      if(!stillCam){
        vec3 prevXYW=vRayClip*z+prevOrigin;
        uv=prevXYW.xy/prevXYW.z*.5+.5;
        wasCode=encode(prevXYW.z);
        lost=prevXYW.z<=0.;
        if(travel && z<138.){
          // Hull, mast and sail translate and roll independently of land.
          // Interpolate the ray in the ship's frame and apply the eye
          // translation once at the sampled distance.
          vec4 deck=vec4(vDeckRay*z+localFromEye[3].xyz,1.);
          if(deck.y>.27 && deck.y<29. && abs(deck.x)<(deck.y>5.2?10.8:4.2) && abs(deck.z)<15.6){
            vec4 dPrev=deckToClip*deck;
            uv=dPrev.xy/dPrev.w*.5+.5;wasCode=encode(dPrev.w);lost=dPrev.w<=0.;surf=0.;
          }
        }
      }
      // A person brings their own path across the screen. Skip the 8K lookup
      // completely when no moving actors are in view (sailing, sanctuaries, stills).
      if(hasMovers){
        vec4 mover=texelFetch(trail,cell,0);
        if(mover.a>0.&&abs(mover.b-zCode)<.0012){uv=st+mover.rg;wasCode=mover.a;lost=false;surf=0.;exactFetch=false;}
      }
      vec4 old=exactFetch?texelFetch(lastFrame,ivec2(gl_FragCoord.xy),0):texture2D(lastFrame,uv);
      float gap=abs(wasCode-old.a);
      float reject=smoothstep(.0031,.0104,gap);
      if(lost||min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)reject=1.;
      // Open water has no sharp stationary detail. Retire changing glints early
      // and skip the five-tap neighbourhood here.
      if(surf>.995){
        vec3 delta=old.rgb-now;
        float change=smoothstep(.029,.172,abs(dot(delta,vec3(.21,.69,.10))));
        float keep=.61*(1.-reject)*(1.-change*.84);
        gl_FragColor=vec4(now+keep*clamp(delta,-.069,.069),zCode);
        return;
      }
      // Fast-path converged static/smooth pixels: skip 5 neighbor fetches and
      // edge-mending completely across ~85% of the 33.2M 8K output grid.
      float hit=1.-smoothstep(.007,.26,dot(err,err));
      vec3 dFast=abs(old.rgb-now);
      float maxFast=max(dFast.r,max(dFast.g,dFast.b));
      if(reject<.05&&maxFast<.036&&surf<.15){
        float wFast=mix(.022,.42,hit);
        // If the jittered centre landed on this output pixel, retain the
        // actual texture sample. Bilinear filtering twice blurs fine relief.
        vec3 centreRGB=texelFetch(frame,cell,0).rgb;
        vec3 detail=clamp(centreRGB-now,vec3(-.037),vec3(.037));
        gl_FragColor=vec4(mix(old.rgb,now+.78*hit*detail,wFast),zCode);
        return;
      }
      // Current centre and its nearest neighbours bound the colour of a
      // moving edge via fast integer texelFetch (zero bilinear filter cost at 8K).
      ivec2 hiCell=ivec2(size)-1;
      vec3 c=texelFetch(frame,cell,0).rgb;
      vec3 a=texelFetch(frame,max(cell-ivec2(1,0),ivec2(0)),0).rgb;
      vec3 b=texelFetch(frame,min(cell+ivec2(1,0),hiCell),0).rgb;
      vec3 d=texelFetch(frame,max(cell-ivec2(0,1),ivec2(0)),0).rgb;
      vec3 e=texelFetch(frame,min(cell+ivec2(0,1),hiCell),0).rgb;
      vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
      vec3 margin=(hi-lo)*.043+.004;
      vec3 prior=clamp(old.rgb,lo-margin,hi+margin);
      vec3 loss=abs(old.rgb-prior);
      reject=max(reject,smoothstep(.024,.168,max(loss.r,max(loss.g,loss.b))));
      float moving=min(1.,length((uv-st)*size)*.14);
      float diff=abs(dot(c-prior,vec3(.21,.69,.10)));
      float react=smoothstep(.076,.34,diff);
      float w=mix(.017,.423,hit)+(.036+.098*react)*moving;
      if(reject>.52||(reject>.3&&moving>.08))now=mend(cell,err,fine,now,c,a,b,d,e);
      vec3 sampleRGB=mix(c,now,clamp(.075+.25*moving+.23*react+reject,.0,1.));
      sampleRGB=mix(sampleRGB,now,surf*.94);
      w=mix(w,.39+.27*react,surf);
      gl_FragColor=vec4(mix(prior,sampleRGB,mix(w,1.,reject)),zCode);
    }`});
 const tex={value:null};
 const present=new T.ShaderMaterial({...settings,uniforms:{image:tex},fragmentShader:`
   uniform sampler2D image;
   // Restore subpixel contrast only on the display pass. The next frame
   // never accumulates sharpened light, preventing ringing over time.
   void main(){
     ivec2 at=ivec2(gl_FragCoord.xy),hiPixel=textureSize(image,0)-1;
     vec3 c=texelFetch(image,at,0).rgb;
     vec3 a=texelFetch(image,max(at-ivec2(1,0),ivec2(0)),0).rgb;
     vec3 b=texelFetch(image,min(at+ivec2(1,0),hiPixel),0).rgb;
     vec3 d=texelFetch(image,max(at-ivec2(0,1),ivec2(0)),0).rgb;
     vec3 e=texelFetch(image,min(at+ivec2(0,1),hiPixel),0).rgb;
     vec3 lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));
     vec3 change=c-(a+b+d+e)*.25;
     vec3 bound=.5*min(c,1.-c)+.006;
     float strength=.99-.68*smoothstep(.12,.52,dot(hi-lo,vec3(.21,.69,.1)));
     vec3 sharpen=clamp(change*strength,-bound,bound);
     // Dither once at the final pixel pitch to avoid a magnified pattern.
     vec3 hash=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
     hash+=dot(hash,hash.yzx+33.33);
     float grain=fract((hash.x+hash.y)*hash.z)-.5;
     gl_FragColor=vec4(clamp(c+sharpen,min(c,lo)-.019,max(c,hi)+.019)+grain*.0059,1.);
   }`});
 let index=0,sequence=0,active=false,fov=0,shipId=-1;
 function reset(){
   if(active)for(const target of [surface,contours,...history])target.setSize(1,1);
   active=false;sequence=0
 }
 function begin(scene,display,raw,ship){
   camera.updateMatrixWorld();
   const id=ship?.id??-1;
   if(!active||id!==shipId||Math.abs(fov-camera.fov)>2.2||eye.distanceToSquared(camera.position)>9||
      Math.abs(look.dot(camera.quaternion))<.992||history[0].width!==display.x||history[0].height!==display.y)sequence=0;
   const camStill=sequence>0&&!ship&&Math.abs(fov-camera.fov)<1e-4&&eye.distanceToSquared(camera.position)<1e-8&&Math.abs(look.dot(camera.quaternion))>.9999998;
   active=true;fov=camera.fov;shipId=id;
   for(const target of history)target.setSize(display.x,display.y);
   surface.setSize(raw.x,raw.y);contours.setSize(raw.x,raw.y);
   eye.copy(camera.position);look.copy(camera.quaternion);
   u.size.value.copy(raw);u.depth.value=scene.depthTexture;
   u.previous.value.multiplyMatrices(last,camera.matrixWorld);
   const pe=u.previous.value.elements;
   u.prevOrigin.value.set(pe[12],pe[13],pe[15]);
   u.stillCam.value=camStill;
   course.clip.value.copy(last);course.plain.value.copy(camera.projectionMatrix);
   u.travel.value=!!ship;
   const elements=camera.matrixWorld.elements;
   u.waterPlane.value.set(elements[1],elements[5],elements[9],elements[13]);
   if(ship){
     ship.updateWorldMatrix(true,false);
     u.localFromEye.value.copy(ship.matrixWorld).invert().multiply(camera.matrixWorld);
     u.deckToClip.value.multiplyMatrices(last,prevModel);
     prevModel.copy(ship.matrixWorld)
   }
   u.valid.value=sequence>0;
   const projection=camera.projectionMatrix;
   last.multiplyMatrices(projection,camera.matrixWorldInverse);
   u.frustum.value.set(1/projection.elements[0],1/projection.elements[5],1/camera.near,1/camera.far-1/camera.near);
   const tap=pattern[sequence++%pattern.length];
   u.offset.value.set(tap[0]/8,tap[1]/8);
   projection.elements[8]-=2*u.offset.value.x/raw.x;
   projection.elements[9]-=2*u.offset.value.y/raw.y;
   camera.projectionMatrixInverse.copy(projection).invert()
 }
 function resolve(hasMovers=true){
   const gl=renderer.getContext();
   u.hasMovers.value=hasMovers;
   renderer.setRenderTarget(surface);renderer.render(post,quad);
   screen.material=trace;renderer.setRenderTarget(contours);renderer.render(post,quad);
   camera.updateProjectionMatrix();
   u.lastFrame.value=history[1-index].texture;
   const target=history[index];index=1-index;
   screen.material=accumulate;renderer.setRenderTarget(target);renderer.render(post,quad);
   // History alpha is a logarithmic depth code. Only a transparent output
   // surface needs a separate clear to avoid compositing that code.
   const fbo=renderer.properties.get(target)?.__webglFramebuffer;
   if(fbo&&gl.blitFramebuffer){
     const w=target.width,h=target.height;
     renderer.setRenderTarget(null);
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);
     gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
     gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
     if(opaque)return;
     gl.colorMask(false,false,false,true);
     gl.clearColor(0,0,0,1);
     gl.clear(gl.COLOR_BUFFER_BIT);
     gl.colorMask(true,true,true,true);
     renderer.state.buffers.color.reset();
     return
   }
   tex.value=target.texture;screen.material=present;
   renderer.setRenderTarget(null);renderer.render(post,quad)
 }
 return {begin,resolve,reset}
}
