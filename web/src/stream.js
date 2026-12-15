import * as T from 'three';
import {pixelQueue} from './map-pixels.js';

// Give the first interactive frame priority. Upgrade maps in place so materials
// keep their existing wrapping, UV transforms, colour space and normal scales.
export function stream(textures,onChange,renderer){
 const pixels=pixelQueue();
 const info=document.getElementById('textureInfo');
 // Every device is given the originals, a phone too.
 const pending=Object.entries(window.ORIGINAL_TEXTURES);
 const count=pending.length;
 // Queue in travel order. Auto only requests the regions reached so far.
 // The temporal 8K path spreads uploads of the full set across frames.
 const sea=['amber','spectrum','faces','linenform','timber','grooves','linen','skinform','sky'];
 const beach=['beach','sandfine','sanddamp','bark','palmbark','thatch','blocks','patina','grain','door','gallery','palmbarkform','thatchform','props','propsform','propsarm'];
 const temple=['stone','relief','carved','wall','elephants','procession','shrine','surya','court'];
 sea.push('teak','teakform','sack','sackform','coir','coirform','trade','tradeform','tradearm','skyveil');
 beach.push('bamboo','bambooform','saltwood','saltwoodform','laterite','lateriteform','seawall','seawallform');
 temple.push('granite','graniteform','redstone','redstoneform');
 const order=[...sea,...beach,...temple];
 const rank=name=>order.includes(name)?order.indexOf(name):100;
 const stages=[sea.length,sea.length+beach.length,order.length,Infinity];
 pending.sort(([a],[b])=>rank(a)-rank(b));
 let stage=-1,remaining=count,failed=0,running=0,spread=false;
 let resolve;
 const complete=new Promise(done=>{resolve=done});
 function report(){
    info.textContent=remaining?'Loading original textures · '+Math.floor((count-remaining)*100/count)+'%':failed?'Some textures are using the smaller version.':'Original textures ready';
    if(!remaining){
      pixels.stop();document.body.dataset.textures=failed?'partial':'original';resolve()
    }
 }
 if(!count)report();
 // Decode concurrently, but never make two large originals compete for
 // the same gameplay frame. A hidden page may not get animation callbacks.
 let uploads=Promise.resolve();
 const nextFrame=()=>new Promise(resolve=>{
   const timer=setTimeout(()=>{cancelAnimationFrame(frame);resolve()},150);
   const frame=requestAnimationFrame(()=>{clearTimeout(timer);resolve()})
 });
 // Upload only a strip at a time. Keep the preview bound until the last
 // strip is in place, then share the finished Source with the live texture.
 async function upload(texture,img,pixels){
    const {width,height}=pixels;
    const target=texture.clone(),at=new T.Vector2();
    target.source=new T.Source(img);
    target.source.dataReady=false;
    const bytes=new Uint8Array(pixels.data.buffer);
    const rows=Math.max(1,Math.floor(15*1024*1024/(width*4)));
    try{
       await nextFrame();
       renderer.initTexture(target);
       target.flipY=false;
       for(let y=0;y<height;y+=rows){
          if(y&&spread)await nextFrame();
          const end=Math.min(height,y+rows);
          const strip=new T.DataTexture(bytes.subarray(4*width*y,4*width*end),width,end-y);
          target.generateMipmaps=end===height&&texture.generateMipmaps;
          renderer.copyTextureToTexture(strip,target,null,at.set(0,y))
       }
       target.flipY=texture.flipY;
       target.source.dataReady=true;
       texture.dispose();
       texture.source=target.source;
       renderer.initTexture(texture)
    }finally{target.dispose()}
 }
 async function install(texture,img,url){
    let data,file;
    if(spread&&renderer){
       try{
          const response=await fetch(url);
          if(response.ok){
             file=await response.blob();
             data=await pixels.read(file,texture.flipY)
          }
       }catch{}
    }
    if(file){
       // Keep a reloadable image for WebGL context restoration. Reuse the
       // encoded bytes instead of downloading each original a second time.
       const local=URL.createObjectURL(file);
       try{
          await new Promise((resolve,reject)=>{
             img.onload=resolve;img.onerror=reject;img.src=local
          });
          texture.userData.originalURL=url
       }finally{URL.revokeObjectURL(local);img.onload=img.onerror=null}
    }else{
       img.src=url;await img.decode()
    }
    if(data&&Math.max(data.width,data.height)>renderer.capabilities.maxTextureSize)data=null;
    const task=uploads.then(async()=>{
       if(data&&spread){
          try{await upload(texture,img,data);return}catch{}
       }
       if(spread)await nextFrame();
       texture.dispose();
       texture.image=img;texture.needsUpdate=true
    });
    uploads=task.catch(()=>{});
    return task
 }
 async function worker(){
    running++;
    try{
      while(pending.length&&rank(pending[0][0])<stages[stage]){
         const [name,url]=pending.shift();
         try{
            const img=new Image();img.decoding='async';
            if(stage<3)img.fetchPriority='low';
            await install(textures[name],img,url);
         }catch(e){failed++}
         remaining--;report();onChange();
         // The 8K path already schedules a frame for each strip.
         if(stage<3)await new Promise(done=>setTimeout(done,105))
      }
    }finally{running--}
 }
 function advance(to){
   if(stage>=to)return;
   stage=to;report();
   const slots=(stage===3?2:1)-running;
   for(let i=0;i<slots;i++)worker()
 }
 return {
   approach(g){
     if(!remaining||stage===3||navigator.connection?.saveData)return;
     const atSea=g.phase==='ready'||g.phase==='sail';
     const next=atSea?(g.z>242?0:1):g.z<47?3:2;
     advance(next)
   },
   upgrade(g){
     if(!remaining||stage===3)return;
     // Start in the right room. Give the maps currently on screen priority
     // while the other originals decode behind gameplay.
     if(g.exploring){
       const important=Math.abs(g.x)>110||g.z>60?
         ['timber','grooves','linen','grain','patina','bark']:
         ['surya','stone','relief','grain','patina','gallery','procession','door'];
       pending.sort(([a],[b])=>Number(important.includes(b))-Number(important.includes(a)))
     }
     spread=true;advance(3)
   },
   load(){spread=false;advance(3);return complete},
   get complete(){return remaining===0}
 }
}
