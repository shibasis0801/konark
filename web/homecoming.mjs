import {strict as assert} from 'node:assert';
import {story,begin,beat,work,crossing,canWork,directions,ferry,departure} from './src/home.js';
import {navigation,way} from './src/navigation.js';
import {courses,companion} from './src/courses.js';
import {allowed} from './src/plan.js';

assert.equal(way(Math.PI),0);
assert.equal(way(0),1);
for(const tick of [1/60,.115]){
 for(const [ship,c] of courses.entries()){
   const n=navigation(()=>{}),others=Array.from({length:6},()=>({})),{g}=n;
   n.reset(ship);n.action();
   const start=n.distance(n.target());assert(start<355);
   while(g.run<100&&(g.cargo!==3||n.distance(n.target())>15)){
     const [x,z]=g.parcels.find((p,i)=>!g.found[i])||n.target();
     const angle=Math.atan2(g.x-x,g.z-z)-g.yaw;
     const turn=Math.max(-1,Math.min(1,Math.atan2(Math.sin(angle),Math.cos(angle))*2.65));
     others.forEach((o,i)=>companion(o,i+1,g.run,2+g.run));
     n.step(tick,{turn},others)
   }
   if(tick===1/60)console.log(c.name,Math.round(start)+' m',g.run.toFixed(1)+' s');
   assert.equal(g.spills,0);assert.equal(g.cargo,3);assert(g.run<70)
 }
}
for(const tick of [.042,.11]){
 const nav=navigation(()=>{}),{g}=nav,guide=directions();
 Object.assign(g,{phase:'sail',x:12,z:126,run:38});nav.action();
 assert.equal(g.phase,'foot')
 for(let j=0;j<story.length;j++){
   const goal=story[j];assert.equal(g.part,j);
   const start=g.run;
   while(!canWork(g)&&g.run<start+130){
      const [x,z]=guide(g.x,g.z,goal.point,g.run);
      g.yaw=Math.atan2(x-g.x,g.z-z);
      nav.step(Math.min(tick,Math.hypot(x-g.x,z-g.z)/3.71+.001),{forward:1})
   }
   assert(canWork(g),goal.goal+' stuck '+[g.x,g.z]+' marker '+guide(g.x,g.z,goal.point,g.run));
   if(j===2){
      assert.equal(ferry(g).u,0);
      for(let i=0;i<7000&&g.part===2;i++){
        if(beat(g).hit&&beat(g).beat!==g.lastBeat)work(g);
        g.run+=tick;crossing(g,tick)
      }
      assert(allowed(g.x,g.z));assert.equal(g.part,3);assert.equal(ferry(g).u,1);
   }else{
     let out;
     for(let i=0;i<700&&g.part===j;i++){
       nav.step(tick,{});
       if(!beat(g)||beat(g).hit&&beat(g).beat!==g.lastBeat)out=work(g);
       if(out?.done){nav.action();break}
     }
     assert(out?.advance||out?.done);
   }
   if(j===9){
     assert.equal(g.phase,'flame');
     while(nav.distance(nav.target())>2.43&&g.run<start+140){
       const [x,z]=guide(g.x,g.z,nav.target(),g.run);
       g.yaw=Math.atan2(x-g.x,g.z-z);
       nav.step(Math.min(tick,Math.hypot(x-g.x,z-g.z)/3.71+.001),{forward:1})
     }
     nav.action();assert.equal(g.phase,'lit')
   }
   if(j!==11){
     const checkpoint=nav.snapshot(),other=navigation(()=>{});
     assert(other.restore(checkpoint));assert.equal(other.g.part,g.part);assert.equal(other.g.x,g.x);
     assert.equal(other.g.crossed,g.crossed);assert.equal(other.g.garland,g.garland);
     assert.equal(other.level(),nav.level())
   }
   if(tick===.042)console.log(goal.label,(g.run-start).toFixed(1)+' s')
 }
 assert(g.release);assert(nav.level()>=3)
}
for(const steady of [0,1]){
  const g={run:0};begin(g,2);
  while(!crossing(g,1/60,steady))g.run+=1/60;
  assert(Math.abs(g.run-(steady?10.31:18.52))<.025);
}
for(let i=0;i<7;i++)assert(departure(i,36).distance>50);
console.log('Both walking speeds through the full story, interaction timing, ferry, restored progress and sailing season passed.')

