import * as T from 'three';
import {dice,cos,sin,clamp} from './geometry.js';

// A small sand height field in beach coordinates. Heel, arch, forefoot and
// toes press down independently. The outer lip catches light at a grazing angle.
export function tracks(){
 const w=1536,h=1152,res=48;
 const data=new Uint8Array(w*h).fill(64);
 const map=new T.DataTexture(data,w,h,T.RedFormat);
 map.minFilter=map.magFilter=T.LinearFilter;
 const random=dice(167374);
 function tread(x,z,heading,side,force,scale=1){
   if(x<-3.76||x>27.74||z<60.23||z>83.79)return;
   const c=cos(heading),s=sin(heading),cx=(x+4)*res,cy=(z-60)*res;
   for(let j=Math.floor(cy)-9;j<=cy+9;j++)for(let i=Math.floor(cx)-9;i<=cx+9;i++){
     const a=i+.5-cx,b=j+.5-cy;
     const u=side*(a*c+b*s)/scale,v=(a*s-b*c)/scale;
     const heel=Math.hypot((u-.15)/1.89,(v+3.97)/2.19);
     const arch=Math.hypot((u-1.014)/1.139,(v+1.22)/2.97);
     const sole=Math.hypot((u+.016)/2.45,(v-2.176)/2.33);
     const toe=Math.hypot((u+1.51)/.858,(v-5.341)/.969);
     const small=Math.hypot((u-.782)/1.44,(v-4.91+.29*u)/.657);
     const d=Math.min(heel,arch,sole,toe,small);
     if(d>1.83)continue;
     const id=i+j*w;
     const bite=clamp((1.13-d)*2.42);
     const lip=clamp(1.-Math.abs(d-1.28)*2.53);
     const signed=force*(bite*(.704+.264*random())-.24*lip);
     if(signed>0||data[id]<=64)data[id]=clamp(64+Math.round(signed*183),0,255);
   }
 }
 function prepare(){
   data.fill(64);
   const rand=dice(198817);
   for(let r=0;r<16;r++){
     const heading=(r%3?0:Math.PI*.5)-.28+rand()*.58;
     const X=r%3?6.3+rand()*11.4:rand()*4-2,Z=r%3?84:67+rand()*6;
     for(let k=0;k<36;k++){
       const side=k%2?1:-1,step=.631*k+.1*rand(),dx=side*.108+.114*sin(k*.65+r);
       tread(X+step*sin(heading)+dx*cos(heading),Z-step*cos(heading)+dx*sin(heading),
              heading+side*.093+.084*rand(),side,.144+.261*rand(),.92+.19*rand())
     }
   }
   map.needsUpdate=true;
 }
 prepare();
 let last=null,next=0,foot=1,dirty=false,flushed=-1,previous=-1;
 const seen=new Map();
 function stamp(id,x,z,yaw,side,step){
    if(z<60.23||z>83.79||seen.get(id)===step)return;
    seen.set(id,step);tread(x,z,yaw,side,.521);dirty=true
 }
 function tick(g,atSea,t){
   if(!g||atSea){
      if(last){prepare();seen.clear();last=null;next=0;foot=1;previous=-1}
      return
   }
   if(t===previous)return;
   previous=t;
   if(last){
     const dx=g.x-last.x,dz=g.z-last.z,d=Math.hypot(dx,dz);
     if(d>.0002&&d<2.6){
       const yaw=Math.atan2(dx,-dz);
       while(next<=d){
         const x=last.x+(dx*next-dz*foot*.094)/d;
         const z=last.z+(dz*next+dx*foot*.094)/d;
         if(z>60.23&&z<83.79){
           tread(x,z,yaw+foot*.086,foot,.914);dirty=true
         }
         foot=-foot;next+=.682+.069*random()
       }
       next-=d
     }
   }
   last={x:g.x,z:g.z};
   if(dirty&&t-flushed>.082){
      map.needsUpdate=true;dirty=false;flushed=t
   }
 }
 return {map,stamp,tick}
}
