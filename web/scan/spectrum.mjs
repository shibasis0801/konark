// A periodic, wind-aligned sea spectrum. Store slopes and elevation together.
// The vertex waves supply the lowest frequencies. These two drifting patches
// add wind waves down to a few centimetres without a per-frame transform.
import {execFileSync} from 'node:child_process';
let seed=893130;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const n=1024,N=n*n;
const re=new Float64Array(N),im=new Float64Array(N),h=new Float64Array(N);
function fft(start,stride){
 for(let i=1,j=0;i<n;i++){
   let bit=n>>1;
   while(j&bit){j^=bit;bit>>=1}
   j^=bit;
   if(i<j){
     const a=start+i*stride,b=start+j*stride;
     [re[a],re[b]]=[re[b],re[a]];[im[a],im[b]]=[im[b],im[a]]
   }
 }
 for(let k=2;k<=n;k*=2){
   for(let i=0;i<k/2;i++){
     const a=i*2*Math.PI/k,c=Math.cos(a),s=Math.sin(a);
     for(let j=i;j<n;j+=k){
        let id=start+j*stride,other=id+stride*k/2;
        const x=c*re[other]-s*im[other],y=c*im[other]+s*re[other];
        re[other]=re[id]-x;im[other]=im[id]-y;
        re[id]+=x;im[id]+=y
     }
   }
 }
}
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const x=i>=n/2?i-n:i,z=j>=n/2?j-n:j,k=Math.hypot(x,z);
 if(k<1)continue;
 const align=(.28*x+.96*z)/k;
 const amp=Math.sqrt(-2*Math.log(Math.max(.00001,random())))*(.16+.84*align**4)*Math.exp(-.5*(7.5/k)**2-.5*(k/217)**2)/k**2.12;
 const phase=random()*Math.PI*2;
 re[i+j*n]=amp*Math.cos(phase);im[i+j*n]=amp*Math.sin(phase)
}
for(let i=0;i<n;i++)fft(i*n,1);
for(let i=0;i<n;i++)fft(i,n);
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const k=i+j*n;
 h[k]=re[k]+.8*re[k]*re[k]
}
const samples=(i,j)=>h[((i+n)%n)+((j+n)%n)*n];
const buf=Buffer.alloc(3*N);
for(let k=0;k<3;k++){
 let sum=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const v=k===0?samples(i-1,j)-samples(i+1,j):k===1?samples(i,j+1)-samples(i,j-1):samples(i,j);
   im[i+j*n]=v;sum+=v*v
 }
 const f=37.5/Math.sqrt(sum/N);
 for(let i=0;i<N;i++)buf[i*3+k]=Math.min(255,Math.max(0,Math.round(128+im[i]*f)))
}
execFileSync('cjpeg',['-quality','96','-sample','1x1','-outfile','assets/spectrum.jpg'],{input:Buffer.concat([Buffer.from('P6\n'+n+' '+n+'\n255\n'),buf])});

