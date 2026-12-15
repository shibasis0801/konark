// Unpack full-size opaque colour and normal maps off the render thread.
// A bitmap uploaded directly from the DOM can block the helm for 100+ ms.
function unpack(){
 let canvas,ctx;
 self.onmessage=async({data:{file,flip,id}})=>{
   let image;
   try{
     image=await createImageBitmap(file,{colorSpaceConversion:'none'});
     const {width,height}=image;
     if(!canvas){
       canvas=new OffscreenCanvas(width,height);
       ctx=canvas.getContext('2d',{willReadFrequently:true})
     }
     if(canvas.width!==width)canvas.width=width;
     if(canvas.height!==height)canvas.height=height;
     ctx.globalCompositeOperation='copy';
     ctx.setTransform(1,0,0,flip?-1:1,0,flip?height:0);
     ctx.drawImage(image,0,0);
     const pixels=ctx.getImageData(0,0,width,height);
     self.postMessage({id,pixels},[pixels.data.buffer])
   }catch{self.postMessage({id,pixels:null})}
   finally{image?.close()}
 }
}
export function pixelQueue(){
 let worker,disabled=false,serial=0;
 const pending=new Map();
 const stop=()=>{
   worker?.terminate();worker=null;
   for(const resolve of pending.values())resolve(null);
   pending.clear()
 };
 const fail=()=>{disabled=true;stop()};
 function read(file,flip){
   if(disabled||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return null;
   return new Promise(resolve=>{
     const id=serial++;
     pending.set(id,resolve);
     try{
       if(!worker){
         const url=URL.createObjectURL(new Blob(['('+unpack.toString()+')()'],{type:'text/javascript'}));
         try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
         worker.onmessage=({data:{id,pixels}})=>{
           pending.get(id)?.(pixels);
           pending.delete(id)
         };
         worker.onerror=worker.onmessageerror=fail
       }
       worker.postMessage({file,flip,id})
     }catch{fail()}
   })
 }
 return {read,stop}
}
