import * as T from 'three';
import {Batch} from './geometry.js';

// Quadratic edge points from the endpoint tangent planes. The UV charts stay
// split, but both copies of the same edge use the same geometric normals.
// Keeping the three expression deltas on the new vertices preserves blinks.
export function closeup(source,count){
 const a=source.attributes,xyz=a.position.data.array,ids=source.index.array;
 const total=xyz.length/11,names=['lids','cheeks','lips'];
 const b=new Batch(),mid=new Map(),pairs=[];
 b.grow(total+count*4);b.buf.set(xyz);b.size=total;
 const p=b.buf;
 function split(i,j){
   if(i>j){const k=j;j=i;i=k}
   const key=i*count+j;
   let id=mid.get(key);
   if(id!==undefined)return id;
   id=b.size++;mid.set(key,id);pairs.push(i,j);
   const u=i*11,w=j*11,m=id*11;
   for(let k=0;k<11;k++)p[m+k]=.5*(p[u+k]+p[w+k]);
   let h=0,l=0,dot=0,norm=0;
   for(let k=0;k<3;k++){
     const delta=p[w+k]-p[u+k];
     h+=delta*p[u+3+k];l+=delta*p[w+3+k];
     dot+=p[u+3+k]*p[w+3+k];norm+=p[m+3+k]**2
   }
   // Preserve sharp boundaries at lips, cuffs and finger creases.
   const curve=.125*Math.max(0,Math.min(1,2*dot));
   for(let k=0;k<3;k++){
     p[m+k]+=curve*(p[w+k+3]*l-p[u+k+3]*h);
     p[m+3+k]/=Math.sqrt(norm)||1
   }
   return id
 }
 for(let i=0;i<ids.length;i+=3){
   const x=ids[i],y=ids[i+1],z=ids[i+2];
   if(x>=count){b.index.push(x,y,z);continue}
   const l=split(x,y),r=split(y,z),s=split(z,x);
   b.index.push(x,l,s,l,y,r,s,r,z,l,r,s)
 }
 const g=b.build();
 for(const name of names){
   const input=a[name].array,out=new Int8Array(3*g.attributes.position.count);
   out.set(input);
   for(let i=0,m=3*total;i<pairs.length;i+=2){
     for(let j=0;j<3;j++)out[m++]=Math.round((input[3*pairs[i]+j]+input[3*pairs[i+1]+j])*.5)
   }
   g.setAttribute(name,new T.BufferAttribute(out,3))
 }
 return g
}
