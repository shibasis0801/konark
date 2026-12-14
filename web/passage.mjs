import assert from 'node:assert/strict';
import {courses,companion} from './src/courses.js';
import {navigation,hearth,shrine} from './src/navigation.js';

import {pacing,cadence} from './src/pacing.js';
import {output8k} from './src/output.js';

assert.deepEqual(output8k(1920,1080),{x:7680,y:4320,w:3840,h:2160});
assert.deepEqual(output8k(3304,1418),{x:7680,y:3296,w:3840,h:1648});
assert.deepEqual(output8k(900,1600,2),{x:4320,y:7680,w:4320,h:7680});
assert.deepEqual(output8k(1080,1080),{x:4320,y:4320,w:2160,h:2160});
for(const dims of [[0,0],[1,24000],[0,1600],[8000,2]]){
   const {x,y,w,h}=output8k(...dims,.2);
   assert.ok(w>0&&h>0&&w<=x&&h<=y&&x<=7680&&y<=7680)
}
{
 const rate=pacing(true);rate.limit(2);
 let time=0;
 const run=(dt,n)=>{
   for(let i=0;i<n;i++){
     rate.sample(time+=dt);
     const {x,y,w,h}=output8k(1920,1080,rate.ratio);
     assert.ok(x===7680&&y===4320&&w>=3072&&h>=1728&&w<=x&&h<=y)
   }
 };
 run(1000/22,110);assert.equal(rate.ratio,.8);
 run(1000/60,2600);assert.equal(rate.ratio,2);
 run(1100,1);assert.equal(rate.ratio,2)
}


for(const refresh of [60,75,90,100,120,144,165,240]){
 const due=cadence(),rate=pacing();
 let frames=0;
 for(let i=0;i<refresh*10;i++){
   const t=1000*i/refresh;
   if(due(t,60)){rate.sample(t);frames++}
 }
 assert.ok(Math.abs(frames-600)<=1,'Frame cap missed at '+refresh+' Hz');
 assert.equal(rate.ratio,1,'Unnecessary scaling at '+refresh+' Hz');
}
{
 const rate=pacing();
 let time=0;
 const advance=(n,dt)=>{for(let i=0;i<n;i++)rate.sample(time+=dt)};
 advance(120,1000/60);advance(1,120);advance(1,1280);advance(70,1000/60);
 assert.equal(rate.ratio,1);
 advance(175,1000/30);
 assert.ok(rate.ratio<.65);
 const reduced=rate.ratio;
 advance(130,1000/60);
 assert.equal(rate.ratio,reduced);
 advance(1800,1000/60);
 assert.equal(rate.ratio,1)
}
{
 const auto=pacing();auto.limit(2);
 let t=0;
 const tick=(hz,n)=>{for(let i=0;i<n;i++)if(auto.sample(t+=1000/hz))auto.clear()};
 tick(60,130);assert.equal(auto.ratio,1);
 tick(60,105);assert.equal(auto.ratio,1.115);
 tick(60,1760);assert.equal(auto.ratio,2);
 tick(25,83);assert.ok(auto.ratio<1.61);
 tick(60,3600);assert.equal(auto.ratio,2);
 auto.limit(1.49);assert.equal(auto.ratio,1.49);
 auto.limit(1);assert.equal(auto.ratio,1);
 tick(60,650);assert.equal(auto.ratio,1)
}
console.log('Frame pacing passed at eight refresh rates, through stalls, sustained load and high DPI scaling.');

// The same physics and map used in the browser. Test the optional detours at
// three frame rates and through a long frame. Only helm inputs advance the run.
for(const tick of [1/60,1/24,.13,.185]){
 for(const [ship,{parcels}] of courses.entries()){
 const log=[],nav=navigation(kind=>log.push(kind)),{g}=nav;
 nav.reset(ship);nav.action();
 const others=Array.from({length:6},()=>({}));
 for(let t=0;t<125&&nav.distance(nav.target())>15;t+=tick){
   const [x,z]=parcels[g.cargo]||nav.target();
   const angle=Math.atan2(g.x-x,g.z-z)-g.yaw;
   const turn=Math.max(-1,Math.min(1,Math.atan2(Math.sin(angle),Math.cos(angle))*2.65));
   others.forEach((o,i)=>companion(o,i+1,g.run,2+g.run));
   nav.step(tick,{turn},others)
 }
 assert.deepEqual(g.found,[true,true,true],'Ship '+ship+' after '+g.run+'s at '+Math.round(g.x)+' '+Math.round(g.z)+' with '+g.cargo+' parcels. '+log.slice(-6));assert.equal(g.cargo,3);
 assert.ok(g.run<125,'Ship '+ship+' missed the jetty. '+log.slice(-8));
 for(let k=0;k<16;k++)nav.step(.061,{brake:true});
 assert.ok(nav.canDock());nav.action();assert.equal(g.phase,'foot');
 nav.action();assert.equal(g.phase,'foot');
 assert.equal(nav.open(8.1,56),false);assert.equal(nav.open(12,56),true);
 assert.equal(nav.open(10,22),true);assert.equal(nav.open(8.73,22),false);
 function walkTo(p,r){
    for(let i=0;nav.distance(p)>r&&i<4900;i++)nav.step(tick,{forward:1,fast:true});
    assert.ok(nav.distance(p)<=r)
 }
 walkTo(hearth,3.56);nav.action();assert.equal(g.phase,'flame');
 walkTo(shrine,2.42);nav.action();assert.equal(g.phase,'lit');
 const scoreTime=g.time;
 for(let k=0;k<30;k++)nav.step(Math.PI/(30*1.82),{turn:1});
 walkTo(nav.target(),4.75);nav.action();
 assert.equal(g.time,scoreTime);assert.ok(g.release>g.time);
 assert.equal(log.filter(k=>k==='salvage').length,3);
 assert.deepEqual(log.slice(-5),['moor','guide','take','light','wish']);
 }
 console.log('All seven ships, 3 parcels each, mooring, gate, stairs, fire, festival passed at',tick.toFixed(4),'s per frame')
}
const route=navigation(()=>{});
route.action();route.step(1,{forward:1});const before=route.g.speed;
route.step(.1,{forward:1},[{x:route.g.x,z:route.g.z-9,yaw:0}]);
assert.ok(route.g.speed<before);
route.reset();assert.equal(route.g.phase,'ready');
console.log('Close quarters and restart passed');

