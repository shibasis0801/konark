// Relative relief only. See scan/mesh.py for the offline inference pass.
// UV is in the original plate's frame. Heights are set by each stone's section.
import raw from './field.bin';
import fields from './field.json';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {predict} from './height-codec.js';
// Offline mesh tools consume the source grids directly.
let samples=raw;

// Decompress and restore all seven million heights alongside the opening
// textures. The worker returns a transferred buffer, then exits. Offline builds
// and browsers with restricted workers can use the same predictor in place.
async function restore(predict){
 self.onmessage=async({data:{blob,fields}})=>{
   try{
     const stream=blob.stream().pipeThrough(new DecompressionStream('gzip'));
     const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
     const values=predict(bytes,fields,true);
     self.postMessage(values,[values.buffer])
   }catch{self.postMessage(null)}
 }
}
export async function relief(){
 if(typeof PACKED_RELIEF==='undefined'||!PACKED_RELIEF)return;
 let worker,timer;
 try{
   if(typeof Worker==='function'&&typeof DecompressionStream==='function'){
     const source='('+restore.toString()+')('+predict.toString()+')';
     const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
     try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
     const heights=await new Promise(resolve=>{
       worker.onmessage=e=>resolve(e.data);
       worker.onerror=worker.onmessageerror=()=>resolve(null);
       timer=setTimeout(()=>resolve(null),5000);
       worker.postMessage({blob:new Blob([raw]),fields})
     });
     const expected=Object.values(fields).reduce((n,[start,w,h])=>Math.max(n,start+w*h),0);
     if(heights?.length===expected){
       samples=heights;
       performance.mark('konark-relief-worker');
       return
     }
   }
 }catch{}finally{clearTimeout(timer);worker?.terminate()}
 samples=predict(gunzipSync(raw),fields,true)
}
const {min,max,floor}=Math;
export const field=key=>{
 const [start,w,h]=fields[key];
 return (u,v)=>{
   const x=min(w-1.001,max(0,u*(w-1))),y=min(h-1.001,max(0,(1-v)*(h-1)));
   const i=floor(x),j=floor(y),a=x-i,b=y-j,n=start+i+j*w;
   return ((samples[n]*(1-a)+samples[n+1]*a)*(1-b)+(samples[n+w]*(1-a)+samples[n+w+1]*a)*b)/255
 }
};
