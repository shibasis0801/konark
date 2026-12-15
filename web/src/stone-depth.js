// Geometry adaptations of the two camera studies under CC BY-SA 4.0.
// See Credits → Konark for the eight photographs and scan/stone-depth.mjs.
import front from './frontdepth.bin';
import relief from './reliefdepth.bin';
import {clamp,mix,grid,col,mesh,PI,smooth} from './geometry.js';
import {levels} from './detail.js';

function sample(bytes,w,h,wrap){
 return (u,v,channel=0)=>{
   const x=u*(wrap?w:w-1),y=clamp(v)*(h-1),a=Math.floor(x),b=Math.floor(y);
   const left=a%w,right=wrap?(a+1)%w:Math.min(a+1,w-1),k=y-b;
   const row=j=>mix(bytes[(j*w+left)*2+channel],bytes[(j*w+right)*2+channel],x-a);
   return mix(row(b),row(Math.min(h-1,b+1)),k)/255
 }
}
export const arcSample=sample(front,768,32,true);
const wall=sample(relief,176,128,false);
export function stonePanels(room){
 const section=(nx,ny)=>grid(nx,ny,(u,v)=>{
   const h=wall(u,1-v),value=wall(u,1-v,1);
   const lip=smooth(0,.045,Math.min(u,v,1-u,1-v));
   const cut=.012+lip*(.014+.144*h);
   return [(u-.5)*1.588,(v-.5)*1.073,cut,col(0xe4c09a,.52+.42*value+.32*h),u*1.34,v*.91]
 });
 const high=section(175,127),mid=section(65,48),low=section(19,14);
 high.computeBoundingBox();
 for(const side of [-1,1])for(const end of [-1,1]){
   const x=side*3.19,z=end*9.145;
   const o=mesh(room.parent,high,room.paint.stone,false);
   o.position.set(x,.871,z);o.rotation.y=end>0?PI:0;
   levels(o,high.boundingBox,[[4.2,mid],[11,low]]);
   for(const s of [-1,1]){
     room.stone.box(x+.814*s,.871,z-end*.042,.055,1.12,.119,0xd4b08a);
     room.stone.box(x,.871+.535*s,z-end*.058,1.647,.049,.14,0xcba479)
   }
 }
}
