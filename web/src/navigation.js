// Home waters. All positions in the scene use metres. Physics is advanced
// independently of camera interpolation, GPU timings and the photo timeline.
import {sin,cos,mix,clamp,smooth} from './geometry.js';
import {allowed as open,floorRise} from './plan.js';
import {courses} from './courses.js';
export const dock=[12,126],hearth=[13.66,59.99],shrine=[12,17.19];
export const parcels=courses[0].parcels;
export function navigation(emit){
 const g={};
 const distance=([x,z])=>Math.hypot(g.x-x,g.z-z);
 function reset(ship=0){
   const course=courses[ship],{x,z,parcels}=course;
   Object.assign(g,{phase:'ready',exploring:false,ring:null,ship,course,parcels,x,z,yaw:Math.atan2(x-dock[0],z-dock[1]),speed:0,rudder:0,power:0,throttle:0,
     wind:0,run:0,ashore:0,release:null,stride:0,helm:0,cargo:0,celebrate:0,found:[false,false,false],
     time:0,gift:-30,lastCall:-30,signal:-30,brake:false,notice:0,lastImpact:-6,chain:0});
 }
 reset();
 const sailing=()=>g.phase==='sail'||g.phase==='ready';
 const target=()=>sailing()?dock:g.phase==='foot'?hearth:g.phase==='lit'?[12,105]:shrine;
 const canDock=()=>distance(dock)<18.2&&g.speed<4.9;
 function action(){
   switch(g.phase){
     case 'ready': g.phase='sail';g.throttle=1;emit('hoist');return;
     case 'sail': {
       if(canDock()){
         g.phase='foot';g.speed=g.throttle=g.power=g.rudder=0;
         g.x=12;g.z=108;g.yaw=0;g.ashore=g.run;emit('moor');return
       }
       if(distance(dock)<27){g.throttle=0;emit('reef');return}
       if(g.run-g.lastCall>7){g.lastCall=g.run;emit('conch')}
       return
     }
     case 'foot':
       if(distance(hearth)<3.67){g.phase='flame';g.gift=g.run;emit('take')}
       else emit('guide');return;
     case 'flame':
       if(distance(shrine)<2.49){g.phase='lit';g.time=g.run;emit('light')}
       else emit('guide');return;
     case 'lit':
       if(g.release===null&&distance(target())<5.1){g.release=g.run;emit('wish')}
       else emit('home')
   }
 }
 function sailingStep(dt,turn,forward,brake,peers){
   if(forward>.15)g.throttle=forward;
   if(forward<-.15||brake)g.throttle=0;
   g.brake=brake||forward<-.15;
   g.rudder=mix(g.rudder,turn,1-Math.exp(-dt*6.86));
   g.yaw+=g.course.helm*g.rudder*dt*mix(.947,.585,clamp(g.speed/11));
   g.wind=g.course.wind+.44*sin(.149*g.run+.022*g.x)+.184*cos(g.z*.043+g.run*.085);
   const drive=.295+.705*Math.sqrt(Math.max(0.,.52+.48*cos(g.wind-g.yaw)));
   const gust=1+.118*sin(.51*g.run+g.z*.03)+.056*sin(g.run*1.33);
   g.power=mix(g.power,g.throttle,1-Math.exp(-dt*(g.brake?5:1.75)));
   const desired=(g.course.pace*9.02*drive*gust+1.2*Math.exp(-Math.abs(g.run-g.signal)*.25))*g.power;
   g.speed=mix(g.speed,desired,1-Math.exp(-dt*(g.brake?2.11:.641)));
   const drift=g.speed*.079*sin(g.wind-g.yaw);
   let x=g.x-dt*(sin(g.yaw)*g.speed+cos(g.yaw)*drift);
   let z=g.z-dt*(cos(g.yaw)*g.speed-sin(g.yaw)*drift);
   let bump='';
   const limit=110.6+4.1*sin(.031*x)+2.1*cos(.073*x)+1.26*sin(.14*x);
   if(z<limit){z=limit;bump='Shallows · turn along the beach'}
   if(z<125.9&&Math.abs(x-12)<7.4){
      if(g.z>=125.89)z=125.9;
      else x=12+Math.sign(g.x-12)*7.41;
      bump='Jetty · lower sail to tie up'
   }
   if(x<-259||x>294||z>568){
     x=clamp(x,-259,294);z=Math.min(z,568);bump='Open sea · turn back toward the temple'
   }
   // Use pairs of rounded hull segments instead of bounding boxes that clip the yards.
   for(const b of peers){
     if(Math.hypot(x-b.x,z-b.z)>31)continue;
     for(const a of [-8,0,8])for(const d of [-8,0,8]){
       const dx=x+a*sin(g.yaw)-b.x-d*sin(b.yaw),dz=z+a*cos(g.yaw)-b.z-d*cos(b.yaw);
       const gap=Math.hypot(dx,dz);
       if(gap<7.31){
          x+=dx*(7.32-gap)/Math.max(.001,gap);z+=dz*(7.32-gap)/Math.max(.001,gap);
          bump='Close quarters · steer clear of the fleet'
       }
     }
   }
   if(bump){
      g.speed=Math.min(g.speed,.95);
      if(g.run-g.lastImpact>3){g.lastImpact=g.run;emit('bump',bump)}
   }
   g.x=x;g.z=z;
   const parcels=g.parcels;
   for(let i=0;i<parcels.length;i++){
     if(g.found[i])continue;
     const [px,pz,title]=parcels[i],dx=x-px,dz=z-pz;
     if(Math.abs(dx*cos(g.yaw)-dz*sin(g.yaw))<8.7&&Math.abs(dx*sin(g.yaw)+dz*cos(g.yaw))<14.82){
       g.cargo++;g.found[i]=true;g.signal=g.run;emit('salvage',title)
     }
   }
 }
 function step(dt,{turn=0,forward=0,strafe=0,fast=false,brake=false},peers=[]){
    if(g.phase==='ready')return;
    // Keep contact tests stable on slower devices.
    let left=dt;
    while(left>0){
      const h=Math.min(left,1/60);left-=h;
      g.run+=h;
      if(g.phase==='sail'){sailingStep(h,turn,forward,brake,peers);continue}
      if(g.phase==='lit')g.celebrate+=h;
      g.yaw+=turn*h*1.82;
      const len=Math.max(1,Math.hypot(forward,strafe));
      const v=h*(fast?6.73:3.71)/len;
      const dx=v*(sin(g.yaw)*forward+cos(g.yaw)*strafe),dz=v*(-cos(g.yaw)*forward+sin(g.yaw)*strafe);
      const ox=g.x,oz=g.z;
      if(open(g.x+dx,g.z)&&Math.abs(floorRise(g.x+dx,g.z)-floorRise(g.x,g.z))<.21)g.x+=dx;
      if(open(g.x,g.z+dz)&&Math.abs(floorRise(g.x,g.z+dz)-floorRise(g.x,g.z))<.21)g.z+=dz;
      g.stride+=Math.hypot(g.x-ox,g.z-oz)
    }
 }
 function level(){
   if(g.exploring)return 1.22;
   return 1+.42*smooth(10,104,g.run)+.37*smooth(0,46,g.run-g.ashore)*(sailing()?0:1)+.21*smooth(0,12,g.celebrate)
 }
 return {g,sailing,step,action,reset,target,distance,canDock,level,open}
}

