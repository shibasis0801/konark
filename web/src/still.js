// Each time the scene is drawn, three walks every object in it and works out
// afresh where it stands: its own placement, and then its place in the world.
// Nearly all of this scene stands still. Here the walk composes a placement
// only when its position, turn or size has changed, and passes by any branch
// in which nothing is free to move, until something in it is touched.
import {Object3D} from 'three';
const place=Object3D.prototype.updateMatrix,add=Object3D.prototype.add;
// A branch is `settled` once a walk has found nothing in it that moves by
// itself. Composing a placement by hand, or adding to the branch, unsettles
// it and everything above it.
const stir=o=>{for(;o&&o.settled;o=o.parent)o.settled=false};
Object3D.prototype.updateMatrix=function(){place.call(this);stir(this)};
Object3D.prototype.add=function(...objects){stir(this);return add.apply(this,objects)};
Object3D.prototype.updateMatrixWorld=function(force){
 if(this.matrixAutoUpdate){
   const p=this.position,q=this.quaternion,s=this.scale;
   let k=this.placed;
   if(k===undefined)k=this.placed=new Float64Array(10).fill(NaN);
   if(k[0]!==p.x||k[1]!==p.y||k[2]!==p.z||k[3]!==q.x||k[4]!==q.y||k[5]!==q.z||k[6]!==q.w||k[7]!==s.x||k[8]!==s.y||k[9]!==s.z){
     k[0]=p.x;k[1]=p.y;k[2]=p.z;k[3]=q.x;k[4]=q.y;k[5]=q.z;k[6]=q.w;k[7]=s.x;k[8]=s.y;k[9]=s.z;
     this.matrix.compose(p,q,s);
     this.matrixWorldNeedsUpdate=true
   }
 }
 if(this.matrixWorldNeedsUpdate||force){
   if(this.matrixWorldAutoUpdate===true){
     if(this.parent===null)this.matrixWorld.copy(this.matrix);
     else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)
   }
   this.matrixWorldNeedsUpdate=false;
   force=true
 }else if(this.settled===true)return;
 const children=this.children;
 let quiet=!this.matrixAutoUpdate;
 for(let i=0,n=children.length;i<n;i++){
   const child=children[i];
   child.updateMatrixWorld(force);
   if(child.settled!==true)quiet=false
 }
 this.settled=quiet
};
