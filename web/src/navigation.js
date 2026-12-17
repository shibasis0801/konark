// Home waters. All positions in the scene use metres. Physics is advanced
// independently of camera interpolation, GPU timings and the photo timeline.
import {sin,cos,mix,clamp,smooth} from './geometry.js';
import {allowed as open,floorRise,headroom} from './plan.js';
import {story,begin} from './home.js';
import {courses} from './courses.js';
export const dock=[12,126],hearth=[13.66,59.99],shrine=[12,17.19];
export const parcels=courses[0].parcels;
// Gusts are patches of stronger wind that travel downwind across the bay. The
// sea darkens and roughens over the same patches, so they can be read ahead.
export const gustPace=6.2;
export function gustAt(x,z,run,wind){
 const u=x+sin(wind)*gustPace*run,w=z+cos(wind)*gustPace*run;
 return smooth(.2,.78,sin(.0171*u+1.9*sin(.0093*w+.7))*sin(.0127*w-.0061*u+2.4)+.3*sin(.031*u+.027*w))
}
// Inshore limit of deep water. The same line stops the ship and a spilt parcel.
const shoal=x=>110.6+4.1*sin(.031*x)+2.1*cos(.073*x)+1.26*sin(.14*x);
const saved=['phase','ship','x','z','yaw','run','ashore','cargo','rescued','landing','spills','gift','time','stride','lastCall'];
// The sail luffs in a headwind. The crew can still scull, even when the
// player points straight into it. Clear that sector and the sail draws again.
export function way(angle){
 const dot=cos(angle);
 return smooth(-.845,-.36,dot)*Math.sqrt(.69+.31*dot)
}
export function navigation(emit){
 const g={};
 const distance=([x,z])=>Math.hypot(g.x-x,g.z-z);
 function reset(ship=0){
   const course=courses[ship],{x,z}=course,[sx,sz,turn]=course.skiff;
   Object.assign(g,{phase:'ready',part:-1,poured:null,crossed:false,garland:false,exploring:false,ring:null,ship,course,parcels:course.parcels.map(p=>[...p]),x,z,yaw:Math.atan2(x-dock[0],z-dock[1]),speed:0,rudder:0,power:0,throttle:0,
     wind:0,gust:0,rowing:false,run:0,ashore:0,release:null,stride:0,helm:0,cargo:0,celebrate:0,found:[false,false,false],order:[],
     skiff:{x:sx,z:sz,yaw:turn,state:'adrift'},rescued:false,landing:0,spills:0,impact:0,
     time:0,gift:-30,lastCall:-30,replies:[],signal:-30,brake:false,notice:0,lastImpact:-6,chain:0,
     air:0,lift:0,vx:0,vz:0,landed:-9,thud:0,carrying:false,offered:null});
 }
 reset();
 const sailing=()=>g.phase==='sail'||g.phase==='ready';
 const target=()=>sailing()?dock:g.phase==='foot'?hearth:g.phase==='lit'?[12,105]:shrine;
 const canDock=()=>distance(dock)<18.2&&g.speed<4.9;
 // A line reaches the fisher's skiff from a ship passing close and not too fast.
 const canTow=()=>g.phase==='sail'&&g.skiff.state==='adrift'&&Math.hypot(g.x-g.skiff.x,g.z-g.skiff.z)<24&&g.speed<7.6;
 function action(){
   switch(g.phase){
     case 'ready': g.phase='sail';g.throttle=1;emit('hoist');return;
     case 'sail': {
       // A skiff within reach comes first, or tying up would abandon it.
       if(canTow()){g.skiff.state='tow';emit('tow');return}
       if(canDock()){
         // The slower the ship comes alongside, the better the landing.
         g.landing=g.speed<1.5?2:g.speed<3.2?1:0;
         if(g.skiff.state==='tow'){g.skiff.state='home';g.rescued=true}
         g.phase='foot';g.speed=g.throttle=g.power=g.rudder=0;g.air=g.lift=g.vx=g.vz=0;
         g.x=12;g.z=108;g.yaw=0;g.ashore=g.run;begin(g);emit('moor');return
       }
       if(distance(dock)<27){g.throttle=0;emit('reef');return}
       if(g.run-g.lastCall>7){g.lastCall=g.run;emit('conch')}
       return
     }
     case 'foot':
       if(distance(hearth)<3.67){g.part=-1;g.phase='flame';g.gift=g.run;emit('take')}
       else emit('guide');return;
     case 'flame':
       if(distance(shrine)<2.49){g.phase='lit';g.time=g.run;begin(g,10);emit('light')}
       else emit('guide');return;
     case 'lit':
       if(g.release===null&&distance(target())<5.1){g.part=-1;g.release=g.run;emit('wish')}
       else emit('home')
   }
 }
 // A standing jump of half a metre. It is refused under a low roof.
 function jump(){
   if(sailing()||g.air>0||g.lift>0||headroom(g.x,g.z)<.2)return false;
   g.lift=3.62;emit('jump');return true
 }
 function sailingStep(dt,turn,forward,brake,peers,set){
   // The sail is set by hand and stays where it is left. Held up it climbs
   // the mast, held down it comes in, a lever places it directly, and
   // letting fly drops it at once. Speed follows how much sail is drawing.
   const was=g.throttle;
   if(set!==null)g.throttle=clamp(set);
   else if(brake)g.throttle=Math.max(0,was-dt*2.6);
   else if(Math.abs(forward)>.15)g.throttle=clamp(was+dt*forward*(forward>0?.52:.86));
   // Held down with nothing left to lower, the crew go on checking her way.
   g.brake=brake||forward<-.15||g.throttle<was||(set!==null&&set<=0);
   g.rudder=mix(g.rudder,turn,1-Math.exp(-dt*6.86));
   const skiff=g.skiff,towing=skiff.state==='tow';
   // A skiff on the line makes the helm heavier and takes a fifth off the pace.
   g.yaw+=g.course.helm*g.rudder*dt*mix(.947,.585,clamp(g.speed/11))*(towing?.87:1);
   g.wind=g.course.wind+.44*sin(.149*g.run+.022*g.x)+.184*cos(g.z*.043+g.run*.085);
   const drive=way(g.wind-g.yaw);
   g.rowing=drive<.27&&g.throttle>.05;
   g.gust=gustAt(g.x,g.z,g.run,g.course.wind);
   const gust=.93+.27*g.gust+.03*sin(g.run*1.33);
   g.power=mix(g.power,g.throttle,1-Math.exp(-dt*(g.brake?5:1.75)));
   const pull=g.course.pace*9.18*drive*gust+1.2*drive*Math.exp(-Math.abs(g.run-g.signal)*.25);
   const desired=(pull+2.32*(1-smooth(0,.54,drive)))*(towing?.8:1)*g.power;
   g.speed=mix(g.speed,desired,1-Math.exp(-dt*(g.brake?2.11:.641)));
   const drift=g.speed*.079*sin(g.wind-g.yaw);
   let x=g.x-dt*(sin(g.yaw)*g.speed+cos(g.yaw)*drift);
   let z=g.z-dt*(cos(g.yaw)*g.speed-sin(g.yaw)*drift);
   // closing: how fast the hull was moving into whatever it struck.
   let bump='',closing=0;
   const vx=-sin(g.yaw)*g.speed,vz=-cos(g.yaw)*g.speed;
   const limit=shoal(x);
   if(z<limit){z=limit;bump='Shallows · turn along the beach';closing=-vz}
   if(z<125.9&&Math.abs(x-12)<7.4){
      if(g.z>=125.89){z=125.9;closing=-vz}
      else{x=12+Math.sign(g.x-12)*7.41;closing=-vx*Math.sign(g.x-12)}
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
          bump='Close quarters · steer clear of the fleet';
          closing=Math.max(closing,-((vx-(b.vx||0))*dx+(vz-(b.vz||0))*dz)/Math.max(.001,gap))
       }
     }
   }
   if(bump){
      g.speed=Math.min(g.speed,.95);
      if(g.run-g.lastImpact>3){
        g.lastImpact=g.run;g.impact=Math.max(0,closing);emit('bump',bump);
        // Striking hard costs something that can still be won back: the tow
        // line parts, or the last parcel stowed goes over the side astern.
        // A glancing touch, or being run into, costs only the way lost.
        if(closing>5.6){
          if(towing){skiff.state='adrift';emit('part')}
          else if(g.order.length){
            const i=g.order.pop(),parcel=g.parcels[i];
            const px=clamp(x+27*sin(g.yaw)+6*cos(g.yaw),-250,285);
            let pz=Math.min(560,Math.max(shoal(px)+13,z+27*cos(g.yaw)-6*sin(g.yaw)));
            if(pz<140&&Math.abs(px-12)<17)pz=140;
            parcel[0]=px;parcel[1]=pz;g.found[i]=false;g.cargo--;g.spills++;emit('spill',parcel[2])
          }
        }
      }
   }
   g.x=x;g.z=z;
   const parcels=g.parcels;
   for(let i=0;i<parcels.length;i++){
     if(g.found[i])continue;
     const [px,pz,title]=parcels[i],dx=x-px,dz=z-pz;
     if(Math.abs(dx*cos(g.yaw)-dz*sin(g.yaw))<8.7&&Math.abs(dx*sin(g.yaw)+dz*cos(g.yaw))<14.82){
       g.cargo++;g.found[i]=true;g.order.push(i);g.signal=g.run;emit('salvage',title)
     }
   }
   if(towing){
     // The skiff trails on a fixed scope of line and swings to follow the stern.
     const ax=x+9.5*sin(g.yaw),az=z+9.5*cos(g.yaw);
     let dx=skiff.x-ax,dz=skiff.z-az;
     const gap=Math.hypot(dx,dz)||1;
     if(gap>14){skiff.x=ax+dx/gap*14;skiff.z=az+dz/gap*14}
     const want=Math.atan2(skiff.x-ax,skiff.z-az);
     skiff.yaw+=Math.atan2(sin(want-skiff.yaw),cos(want-skiff.yaw))*(1-Math.exp(-dt*2.6))
   }else if(skiff.state==='adrift'){
     // Adrift it sets slowly downwind, and a passing hull shoulders it aside.
     skiff.x-=.16*dt*sin(g.course.wind);skiff.z=Math.max(150,skiff.z-.16*dt*cos(g.course.wind));
     skiff.yaw+=.05*dt*sin(.31*g.run);
     const dx=skiff.x-x,dz=skiff.z-z,gap=Math.hypot(dx,dz)||1;
     if(gap<8.5){skiff.x=x+dx/gap*8.5;skiff.z=z+dz/gap*8.5}
   }
 }
 // A checkpoint holds only what cannot be rebuilt from the course itself.
 function snapshot(){
   const o={};
   for(const k of saved)o[k]=g[k];
   if(story[g.part])Object.assign(o,{part:g.part,hits:g.hits,row:g.row,carrying:g.carrying,offered:g.offered});
   if(g.crossed)o.crossed=true;
   if(g.garland)o.garland=true;
   return Object.assign(o,{found:[...g.found],order:[...g.order],skiff:{...g.skiff},parcels:g.parcels.map(([a,b])=>[a,b])})
 }
 function restore(o){
   const real=n=>typeof n==='number'&&Number.isFinite(n);
   const tale=Number.isInteger(o?.part)&&!!story[o.part]&&o.phase===(o.part>=10?'lit':'foot');
   if(!o||!courses[o.ship]||(!tale&&!['sail','foot','flame'].includes(o.phase))||![0,1,2].includes(o.landing))return false;
   if(!saved.every(k=>k==='phase'||k==='rescued'||real(o[k]))||!Array.isArray(o.found)||o.found.length!==3)return false;
   if(!Array.isArray(o.parcels)||o.parcels.length!==3||!o.parcels.every(q=>Array.isArray(q)&&real(q[0])&&real(q[1])))return false;
   if(!o.skiff||!real(o.skiff.x)||!real(o.skiff.z)||!real(o.skiff.yaw)||!['adrift','tow','home'].includes(o.skiff.state))return false;
   reset(o.ship);
   for(const k of saved)g[k]=o[k];
   if(tale){
     begin(g,o.part);g.celebrate=g.phase==='lit'?clamp(g.run-g.time,0,16):0;
     g.hits=Number.isInteger(o.hits)?clamp(o.hits,0,3):0;
     g.row=real(o.row)?clamp(o.row):0;
     g.carrying=o.carrying===true;g.offered=real(o.offered)?o.offered:null
   }
   g.crossed=o.crossed===true;g.garland=o.garland===true;
   g.rescued=o.rescued===true;
   g.found=o.found.map(Boolean);
   g.order=(Array.isArray(o.order)?o.order:[]).filter(i=>i===0||i===1||i===2);
   g.parcels.forEach((q,i)=>{q[0]=o.parcels[i][0];q[1]=o.parcels[i][1]});
   Object.assign(g.skiff,{x:o.skiff.x,z:o.skiff.z,yaw:o.skiff.yaw,state:o.skiff.state});
   g.cargo=g.found.filter(Boolean).length;
   // Wherever the stored position is, the voyage resumes somewhere it can go on from.
   if(g.phase==='sail'){g.x=clamp(g.x,-259,294);g.z=clamp(g.z,shoal(g.x)+2,568);g.throttle=1}
   else if(!open(g.x,g.z)){g.x=12;g.z=108;g.yaw=0}
   return true
 }
 function step(dt,{turn=0,forward=0,strafe=0,fast=false,brake=false,low=false,set=null},peers=[]){
    if(g.phase==='ready')return;
    // How fast each of the other ships is moving, for the force of a collision.
    for(const b of peers){
      const known=b.px!==undefined&&dt>0;
      b.vx=known?(b.x-b.px)/dt:0;b.vz=known?(b.z-b.pz)/dt:0;b.px=b.x;b.pz=b.z
    }
    // Keep contact tests stable on slower devices.
    let left=dt;
    while(left>0){
      const h=Math.min(left,1/60);left-=h;
      g.run+=h;
      if(g.phase==='sail'){sailingStep(h,turn,forward,brake,peers,set);continue}
      if(g.phase==='lit')g.celebrate+=h;
      g.yaw+=turn*h*1.82;
      const len=Math.max(1,Math.hypot(forward,strafe));
      const pace=(low?1.8:fast?6.73:3.71)/len;
      const wx=pace*(sin(g.yaw)*forward+cos(g.yaw)*strafe),wz=pace*(-cos(g.yaw)*forward+sin(g.yaw)*strafe);
      // Feet on the ground go where they are told. In the air the body
      // keeps most of the way it left the ground with.
      const aloft=g.air>0,grip=aloft?1-Math.exp(-h*2.4):1;
      g.vx+=(wx-g.vx)*grip;g.vz+=(wz-g.vz)*grip;
      const dx=g.vx*h,dz=g.vz*h;
      const ox=g.x,oz=g.z;
      if(open(g.x+dx,g.z)&&Math.abs(floorRise(g.x+dx,g.z)-floorRise(g.x,g.z))<.21)g.x+=dx;else if(aloft)g.vx=0;
      if(open(g.x,g.z+dz)&&Math.abs(floorRise(g.x,g.z+dz)-floorRise(g.x,g.z))<.21)g.z+=dz;else if(aloft)g.vz=0;
      if(!aloft)g.stride+=Math.hypot(g.x-ox,g.z-oz);
      if(g.lift>0||aloft){
        g.air+=g.lift*h;g.lift-=13*h;
        const roof=headroom(g.x,g.z);
        if(g.air>roof){g.air=roof;g.lift=Math.min(g.lift,0)}
        if(g.air<=0){g.thud=-g.lift;g.air=g.lift=0;g.landed=g.run;emit('land')}
      }
    }
 }
 function level(){
   if(g.release!==null)return 3+smooth(0,33,g.run-g.release);
   if(g.exploring)return 1.22;
   return 1+.27*smooth(10,110,g.run)+.18*smooth(0,160,g.run-g.ashore)*(sailing()?0:1)+.28*smooth(0,12,g.celebrate)
 }
 return {g,sailing,step,action,jump,reset,target,distance,canDock,canTow,level,open,snapshot,restore}
}

