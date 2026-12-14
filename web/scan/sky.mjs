// Convert a Radiance panorama to a logarithmic radiance texture for WebGL.
// The disc is handled analytically at runtime. Encode only the upper hemisphere.
import {FloatType} from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
let [input,output,range]=process.argv.slice(2);
const bytes=fs.readFileSync(input);
const {width:w,height:h,data}=new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
const half=h/2,N=w*half,raw=Buffer.alloc(N*3);
let high=0,total=0,id=-1;
const quant=[];
for(let j=0;j<N;j++){
 const a=.21*data[4*j]+.72*data[4*j+1]+.07*data[4*j+2];
 if(a>high){high=a;id=j}
 total+=a;
 if(j%271===0)quant.push(a);
}
quant.sort((a,b)=>a-b);
const percentile=p=>quant[Math.floor(p*quant.length)];
console.log(input,w,h,'median',percentile(.50),'90%',percentile(.9),'99%',percentile(.99),'max',high,'sun u',id%w/w,'altitude',90-180*Math.floor(id/w)/h);
for(let j=0;j<N;j++)for(let k=0;k<3;k++){
 const radiance=Math.max(0,data[4*j+k]/(Number(range)||percentile(.50)));
 const s=range?Math.log2(1+8*radiance)/8:(radiance/(.96+radiance))**.4545;
 raw[j*3+k]=Math.max(0,Math.min(255,Math.round(s*255)))
}
execFileSync('cjpeg',['-quality',range?'96':'92','-sample','1x1','-outfile',output],{input:Buffer.concat([Buffer.from('P6\n'+w+' '+half+'\n255\n'),raw])});

