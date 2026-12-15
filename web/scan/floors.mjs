// Strip out contemporary grout and join lines. Each instanced stone in
// the temple selects a single area of rock and keeps its own chipped edge.
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
sharp.cache(false);sharp.concurrency(1);
const dir=process.argv[2]||'review/trade/floors';
const inventory=JSON.parse(readFileSync('../asset-research/atlas/data/polyhaven.json'));
const w=2048,h=2048;
const granite=[[20,3,54,35],[59,4,93,35],[98,3,132,35],[137,3,170,35],
 [20,42,54,73],[59,81,92,112],[98,120,132,151],[137,158,171,190]];
const sandstone=[[3,3,105,30],[114,3,188,30],[79,40,159,82],[5,42,68,80],
 [7,92,55,142],[69,93,139,139],[7,158,69,186],[84,159,174,186]];
for(const [key,id,chips] of [['granite','granite_tile_04',granite],['redstone','red_sandstone_pavement',sandstone]]){
 const record=inventory.find(a=>a.id===id).production['4k'];
 async function map(k){
   const info=record[k],source=readFileSync(dir+'/'+info.url.split('/').at(-1));
   if(createHash('md5').update(source).digest('hex')!==info.md5)throw Error('Unexpected '+id+' '+k);
   const squares=[];
   for(const [i,box] of chips.entries()){
     const [x,y,X,Y]=box.map(a=>Math.round(a*4096/193));
     const input=await sharp(source).extract({left:x,top:y,width:X-x,height:Y-y})
       .resize(w/2,h/4,{fit:'fill'}).png().toBuffer();
     squares.push({input,left:(i%2)*w/2,top:Math.floor(i/2)*h/4})
   }
   return sharp({create:{width:w,height:h,channels:3,background:'black'}}).composite(squares).removeAlpha().raw().toBuffer()
 }
 const raw={width:w,height:h,channels:3};
 const color=await map('Diffuse'),normal=await map('nor_gl'),rough=await map('Rough');
 if(color.length!==w*h*3||normal.length!==color.length||rough.length!==color.length)throw Error('Channel count');
 for(let i=2;i<normal.length;i+=3)normal[i]=rough[i];
 for(const [name,bytes] of [[key,color],[key+'form',normal]])
   await sharp(bytes,{raw}).jpeg({quality:88,chromaSubsampling:'4:4:4'}).toFile('assets/'+name+'.jpg')
}
