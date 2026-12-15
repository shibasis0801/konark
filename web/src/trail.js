import * as T from 'three';
import {followed,shown,course} from './rig.js';

// Draws the people the main view has just drawn once more, into a picture
// the size of the scene, as the distance each has come across the screen.
// It keeps its own depth, so the nearest of them wins. Where the scene has
// something nearer still, the distances disagree and the reader ignores it.
export function trails(renderer,camera){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const stage=new T.Scene(),colour=new T.Color();
 stage.matrixWorldAutoUpdate=false;course.eye=camera;
 let listed=0,active=false;
 return {texture:target.texture,
  get active(){return active},
  draw(size){
   for(;listed<followed.length;listed++)stage.add(followed[listed].ghost);
   let visible=0;
   for(const {mesh,ghost,proxy} of followed){
     const count=mesh.eyeCount??mesh.count;
     ghost.visible=shown.has(mesh)&&count!==0;
     if(!ghost.visible)continue;
     visible++;
     ghost.geometry=proxy||mesh.geometry;ghost.matrixWorld.copy(mesh.matrixWorld);
     if(mesh.isInstancedMesh)ghost.count=count
   }
   shown.clear();
   active=visible>0;
   if(!active){
     for(const f of followed)f.before.copy(f.mesh.matrixWorld);
     return
   }
   target.setSize(size.x,size.y);
   const alpha=renderer.getClearAlpha();renderer.getClearColor(colour);
   renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.clear();
   renderer.render(stage,camera);
   renderer.setClearColor(colour,alpha);
   for(const f of followed)f.before.copy(f.mesh.matrixWorld)
  },
  reset(){shown.clear();active=false;target.setSize(1,1)}
 }
}
