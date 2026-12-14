import * as T from 'three';

// The reflection lookup is a projection of a *world point*. As long as
// its matrix stays paired with the texture, each new wave can sample a
// previous reflection. Keep the surface shading and eye vector current.
export function reflections(water,state){
 const eye=new T.Vector3(),orientation=new T.Quaternion(),render=water.onBeforeRender;
 const u=water.material.uniforms,image=u.mirrorSampler.value,mirror=image.renderTarget;
 // Wet sand samples the mirror too. A surface may not read the image it is
 // being drawn into: the browser drops that draw, and the whole beach went
 // missing from the reflection. Lend it a plain damp tone for that pass.
 const damp=new T.DataTexture(new Uint8Array([96,90,80,255]),1,1);damp.needsUpdate=true;
 let last=-1,fov=-1,aspect=-1,phase=-1,ahead=null;
 water.onBeforeRender=function(r,scene,c,...args){
   // Drawn ahead of this pass already (see before, below).
   if(ahead===c){ahead=null;return}
   const now=u.time.value,s=state();
   const fast=s.game&&!s.busy&&(s.quality==='auto'||s.quality==='smooth'||s.quality==='fluid');
   // Broad, rippled highlights need less resolution than the eye buffer.
   // Stills and fixed High/4K/8K reuse the full-resolution reflection.
   const play=s.game&&!s.busy&&s.playing;
   const width=fast?(r.domElement.width*r.domElement.height<1150000?960:1280):play&&s.quality==='8k'?1408:2048;
   if(width!==mirror.width){mirror.setSize(width,width*9/16);last=-1}
   if(s.game&&!s.busy&&s.playing&&now>=last&&now-last<.0501&&Math.abs(fov-c.fov)<.21&&aspect===c.aspect&&
      Math.abs(phase-u.lightLevel.value)<.018&&Math.abs(orientation.dot(c.quaternion))>.99996&&
      eye.distanceToSquared(c.position)<.59){
      u.eye.value.copy(c.position);
      return
   }
   // The near shadows are redrawn on odd frames. Keep to even ones, so
   // that no frame pays for both. A device that is thinning what it draws
   // (see detail.js) redraws the mirror half as often again.
   const every=s.thin>=2?4:2;
   if(play&&last>=0&&now-last<.055*every&&(s.frame%every)){u.eye.value.copy(c.position);return}
   if(play)s.mirrorDetail?.(true);
   u.mirrorSampler.value=damp;
   try{render.call(this,r,scene,c,...args)}
   finally{u.mirrorSampler.value=image;if(play)s.mirrorDetail?.(false)}
   eye.copy(c.position);orientation.copy(c.quaternion);
   fov=c.fov;aspect=c.aspect;phase=u.lightLevel.value;last=now
 };
 // The mirror drawn ahead of the picture, and not from inside it. The
 // renderer keeps one record of the lights for each depth of drawing, and
 // looks up afresh the program of every material that is drawn at one depth
 // and then at another: twice a frame, for every surface in both. Drawn
 // ahead, the mirror and the picture share the one record.
 const before=(r,scene,c)=>{
   ahead=null;
   for(let o=water;o;o=o.parent)if(!o.visible)return;
   if(c.parent===null&&c.matrixWorldAutoUpdate)c.updateMatrixWorld();
   // The shadows are drawn by the picture's own pass, with its own detail.
   const due=r.shadowMap.needsUpdate;
   r.shadowMap.needsUpdate=false;
   try{water.onBeforeRender(r,scene,c)}
   finally{r.shadowMap.needsUpdate=due}
   ahead=c
 };
 return Object.assign((camera,target)=>{
   const p=camera.position;
   if(p.z>=83.1)return true;
   // The sanctuary has one opening, into a long enclosed passage due east.
   // Even the most oblique sightline through it terminates on temple land.
   if(p.x> -23&&p.x< -12.93&&Math.abs(p.z)<5&&p.y<14){last=-1;return false}
   // The complete coast is seaward of z=83. Test the extremal corner of
   // the camera cone in that direction before scheduling either sea pass.
   camera.updateMatrixWorld();
   const m=camera.matrixWorld.elements,q=camera.projectionMatrix.elements;
   const dz=Math.abs(m[2]/q[0])+Math.abs(m[6]/q[5])-m[10];
   const visible=dz>0&&!(Math.abs(p.x-10)<82&&Math.abs(p.z)<50&&p.y<19&&target.z<p.z&&p.distanceToSquared(target)<1225);
   if(!visible)last=-1;
   return visible
 },{before})
}
