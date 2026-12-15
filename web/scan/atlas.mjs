// Rasterize three skin charts from the visible UV islands only.
// The clothing has its own woven texture and is independent of this file.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root='review/model/',w=2048,n=w*w;
const mask=Buffer.alloc(n),pixels=Buffer.alloc(n*9);
const buffer=fs.readFileSync(root+'islands.bin');
const triangles=new Uint16Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/2);
for(let k=0;k<triangles.length;k+=6){
 let x=w,y=w,u=0,v=0;
 for(let j=0;j<6;j+=2){
  const a=triangles[k+j]*w/65535,b=w-triangles[k+j+1]*w/65535;
  x=Math.min(x,a);u=Math.max(u,a);y=Math.min(y,b);v=Math.max(v,b);
 }
 for(let i=Math.max(0,Math.floor(y)-8);i<Math.min(w,v+9);i++)mask.fill(1,i*w+Math.max(0,Math.floor(x)-8),i*w+Math.min(w,Math.ceil(u)+8))
}
function map(name){
 return execFileSync('ffmpeg',['-loglevel','error','-threads','1','-i',root+name+'.png','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:3*n+1024})
}
const a=map('young_african_male'),b=map('middleage_asian_male'),c=map('old_asian_male');
const d=map('young_african_female'),e=map('young_asian_female');
for(let i=0;i<n;i++){
 const j=(Math.floor(i/w)*3*w+i%w)*3;
 for(let k=0;k<3;k++){
  const ix=3*i+k;
  const background=[136,82,57][k];
  pixels[j+k]=mask[i]?(.53*a[ix]+.47*b[ix])*[.98,.924,.86][k]:background;
  pixels[j+w*3+k]=mask[i]?(.366*a[ix]+.634*c[ix])*[.96,.876,.83][k]:background;
  pixels[j+w*6+k]=mask[i]?(.57*d[ix]+.43*e[ix])*[.99,.949,.912][k]:background
 }
}
execFileSync('cjpeg',['-quality','94','-sample','1x1','-outfile','assets/faces.jpg'],{input:Buffer.concat([Buffer.from('P6\n6144 2048\n255\n'),pixels])});
