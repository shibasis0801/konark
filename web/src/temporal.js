import * as T from 'three';
import {course} from './rig.js';

// A rotated eight-sample pattern. Pairs lie on opposite sides of the
// pixel centre, so short sequences are balanced even after a camera cut.
const taps=[[-3,1],[3,-1],[1,3],[-1,-3],[1,-3],[-1,3],[3,1],[-3,-1]];
export function temporal(renderer,camera,post,quad,screen,trail){
 const targets=Array.from({length:2},()=>new T.WebGLRenderTarget(1,1,{
   type:T.UnsignedInt101111Type,format:T.RGBFormat,depthBuffer:false
 }));
 const last=new T.Matrix4(),current=new T.Matrix4();
 const eye=new T.Vector3(),turn=new T.Quaternion();
 const previous=new T.Matrix4();
 const u={source:{value:null},depth:{value:null},history:{value:null},trail:{value:trail},range:{value:new T.Vector2()},
   previous:{value:previous},sourceSize:{value:new T.Vector2()},
   offset:{value:new T.Vector2()},valid:{value:false},motion:{value:0}};
 const mat=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,toneMapped:false,uniforms:u,
  vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
    uniform sampler2D source,history,depth,trail;
    uniform vec2 sourceSize,offset,range;
    uniform mat4 previous;
    uniform bool valid;
    uniform float motion;
    varying vec2 st;
    vec3 readAt(vec2 p){return sqrt(max(vec3(0.),texture2D(source,p).rgb));}
    void main(){
      // The output always has a stationary grid. Only the sample
      // locations used to rasterise the scene move within that grid.
      vec2 p=st*sourceSize+offset,centre=floor(p)+.5;
      vec2 pixel=1./sourceSize;
      vec2 here=centre*pixel;
      vec3 c=readAt(here);
      if(!valid){gl_FragColor=vec4(c*c,1.);return;}
      float z=texture2D(depth,here).r;
      vec4 past=previous*vec4(st*2.-1.,z*2.-1.,1.);
      vec2 uv=past.xy/past.w*.5+.5;
      bool lost=past.w<=0.;
      // A person brings their own path across the screen, where the person
      // is what this cell shows. The distances are kept as in reconstruct.js.
      vec4 mover=texelFetch(trail,ivec2(centre),0);
      if(mover.a>0.&&abs(mover.b-log2(max(.05,1./mix(range.x,range.y,z)))*.058-.262)<.0012){uv=st+mover.rg;lost=false;}
      if(lost || min(uv.x,uv.y)<0. || max(uv.x,uv.y)>1.){
        gl_FragColor=vec4(c*c,1.);return;
      }
      // Clip reprojected light in a perceptual colour space. Occluded
      // surfaces, moving figures and foam cannot leave long trails.
      vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
      vec3 a=readAt(here-x),b=readAt(here+x),d=readAt(here-y),e=readAt(here+y);
      vec3 low=min(c,min(min(a,b),min(d,e)));
      vec3 high=max(c,max(max(a,b),max(d,e)));
      vec3 old=sqrt(max(vec3(0.),texture2D(history,uv).rgb));
      vec3 pad=vec3(.0015)+.025*(high-low);
      vec3 bounded=clamp(old,low-pad,high+pad);
      vec3 diff=abs(bounded-c);
      float delta=max(diff.r,max(diff.g,diff.b));
      float disocclusion=length(bounded-old);
      float instability=smoothstep(.035,.39,disocclusion);
      float velocity=min(1.,length((uv-st)*sourceSize)*.056);
      float react=(.16+.34*motion)*smoothstep(.12,.65,delta);
      float weight=.164+.097*velocity+react;
      vec2 dist=p-centre;
      weight*=1.36-1.46*dot(dist,dist);
      weight=mix(clamp(weight,.075,.82),.97,instability);
      // A newly visible foreground contour has no useful old surface.
      // Bilinear coverage there stops the nearest sample forming blocks.
      float edge=smoothstep(.055,.31,length(high-low));
      float coverage=max(react,instability)+.36*edge;
      vec3 current=mix(c,readAt(p*pixel),min(.86,.74*coverage+.09*velocity));
      vec3 outC=mix(bounded,current,weight);
      gl_FragColor=vec4(outC*outC,1.);
    }`
 });
 let index=0,frame=0,lastFov=0,active=false;
 function reset(){
   if(active)for(const target of targets)target.setSize(1,1);
   active=false;frame=0
 }
 function begin(input,size,raw){
   camera.updateMatrixWorld();
   const distance=eye.distanceTo(camera.position);
   const dot=Math.abs(turn.dot(camera.quaternion));
   const cut=distance>2.8||dot<.994||Math.abs(lastFov-camera.fov)>.8;
   const resize=targets[0].width!==size.x||targets[0].height!==size.y;
   if(resize)for(const target of targets)target.setSize(size.x,size.y);
   if(!active||cut||resize)frame=0;
   active=true;
   u.source.value=input.texture;u.depth.value=input.depthTexture;
   u.sourceSize.value.copy(raw);
   u.valid.value=frame>0;
   u.motion.value=Math.min(1,distance*2.5+Math.sqrt(Math.max(0,1-dot))*55);
   eye.copy(camera.position);turn.copy(camera.quaternion);lastFov=camera.fov;
   previous.multiplyMatrices(last,camera.matrixWorld).multiply(camera.projectionMatrixInverse);
   course.clip.value.copy(last);course.plain.value.copy(camera.projectionMatrix);
   u.range.value.set(1/camera.near,1/camera.far);
   current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   last.copy(current);
   const v=taps[frame++%taps.length];
   const jitter=u.offset.value.set(v[0]/8,v[1]/8);
   const projection=camera.projectionMatrix;
   projection.elements[8]-=2*jitter.x/raw.x;
   projection.elements[9]-=2*jitter.y/raw.y;
   camera.projectionMatrixInverse.copy(projection).invert()
 }
 function restore(){camera.updateProjectionMatrix()}
 function resolve(){
   u.history.value=targets[1-index].texture;
   const target=targets[index];index=1-index;
   screen.material=mat;
   renderer.setRenderTarget(target);renderer.render(post,quad);
   return target.texture
 }
 return {begin,restore,resolve,reset}
}
