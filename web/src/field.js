// Relative relief only. See scan/mesh.py for the offline inference pass.
// UV is in the original plate's frame. Heights are set by each stone's section.
import raw from './field.bin';
import fields from './field.json';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {predict} from './height-codec.js';
// Offline mesh tools consume the source grids directly.
const samples=typeof PACKED_RELIEF!=='undefined'&&PACKED_RELIEF?predict(gunzipSync(raw),fields,true):raw;
const {min,max,floor}=Math;
export const field=key=>{
 const [start,w,h]=fields[key];
 return (u,v)=>{
   const x=min(w-1.001,max(0,u*(w-1))),y=min(h-1.001,max(0,(1-v)*(h-1)));
   const i=floor(x),j=floor(y),a=x-i,b=y-j,n=start+i+j*w;
   return ((samples[n]*(1-a)+samples[n+1]*a)*(1-b)+(samples[n+w]*(1-a)+samples[n+w+1]*a)*b)/255
 }
};

