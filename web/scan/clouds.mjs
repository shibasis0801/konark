// Three luminance variations from CC0 RGBE skies, one per channel.
// Remove the latitude-average brightness and clip the solar disk so these
// can move independently of the game's directional sun and its reflection.
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType} from 'three';
import fs from 'node:fs';
import sharp from 'sharp';
const root=process.argv[2]||'../asset-research/atlas';
const inputs=JSON.parse(fs.readFileSync(root+'/data/polyhaven.json')).filter(a=>a.kind==='hdris');
const w=1024,h=256,rgb=Buffer.alloc(w*h*3);
for(const [channel,source] of inputs.entries()){
 const b=fs.readFileSync(root+'/'+source.files[0].file);
 const raw=new HDRLoader().setDataType(FloatType).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 if(raw.width!==w||raw.height!==2*h)throw Error('Scale changed');
 for(let y=0;y<h;y++){
   const row=Array.from({length:w},(_,x)=>{
     const j=4*(y*w+x);
     return Math.log(.00001+raw.data[j]*.213+raw.data[j+1]*.715+raw.data[j+2]*.072)
   });
   const med=[...row].sort((a,b)=>a-b)[w>>1];
   for(let x=0;x<w;x++)rgb[3*(y*w+x)+channel]=Math.round(127.5+127*Math.tanh((row[x]-med)*1.68))
 }
}
await sharp(rgb,{raw:{width:w,height:h,channels:3}}).jpeg({quality:91,chromaSubsampling:'4:4:4'}).toFile('assets/skyveil.jpg');
