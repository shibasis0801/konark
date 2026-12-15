import assert from 'node:assert/strict';
import {courses,companion} from './src/courses.js';
import {navigation,hearth,shrine,gustAt,dock} from './src/navigation.js';

import {governor,thinning,cadence,refreshRate} from './src/pacing.js';
import {output8k} from './src/output.js';

assert.deepEqual(output8k(1920,1080),{x:7680,y:4320,w:3840,h:2160});
assert.deepEqual(output8k(3304,1418),{x:7680,y:3296,w:3840,h:1648});
assert.deepEqual(output8k(900,1600,2),{x:4320,y:7680,w:4320,h:7680});
assert.deepEqual(output8k(1080,1080),{x:4320,y:4320,w:2160,h:2160});
for(const dims of [[0,0],[1,24000],[0,1600],[8000,2]]){
   const {x,y,w,h}=output8k(...dims,.2);
   assert.ok(w>0&&h>0&&w<=x&&h<=y&&x<=7680&&y<=7680)
}
// The governor is told how long each frame took and, when the browser can
// say, by which mark of the frame period the GPU had finished it.
const period=1000/60,marks=[.7,.85,1,1.15,1.3,1.6];
const drive=(rate,clock,seconds,gap=period,mark=0)=>{
 for(let end=clock.t+seconds*1000;clock.t<end;)rate.sample(clock.t+=gap,period,marks,mark<0?null:[mark]);
};
{
 // The 8K raster follows the governor inside the fixed output grid.
 const rate=governor({min:.6,max:1.34,start:.86}),clock={t:0},seen=new Set();
 const check=()=>{
   const {x,y,w,h}=output8k(1920,1080,rate.ratio,.3);
   assert.ok(x===7680&&y===4320&&w>=2304&&h>=1296&&w<=x&&h<=y&&w%2===0&&h%2===0);seen.add(w)
 };
 for(let i=0;i<40;i++){drive(rate,clock,1,1000/22);check()}
 assert.equal(rate.ratio,.6);assert.ok(rate.stuck>0);
 for(let i=0;i<90;i++){drive(rate,clock,1);check()}
 assert.ok(rate.ratio>1.3&&rate.ratio<=1.341);assert.equal(rate.stuck,0);
 assert.ok(seen.size>8,'The raster should move in small steps');
 // One very long frame is a stall, not a reason to give up detail.
 const before=rate.ratio;rate.sample(clock.t+=1100,period,marks,[0]);drive(rate,clock,1);
 assert.equal(rate.ratio,before)
}
{
 const display=refreshRate();let now=0;
 const step=(hz,n,playing=false)=>{for(let i=0;i<n;i++)display.see(now+=1000/hz,playing)};
 step(120,42);assert.equal(display.hz,120);
 step(130,40,true);step(60,300,true);assert.equal(display.hz,120);
 step(120,40);assert.equal(display.hz,120);
 step(144,20);assert.equal(display.hz,120);
 for(let i=0;i<8;i++){step(144,6);step(120,14)}
 assert.equal(display.hz,120);
 step(144,42);assert.equal(display.hz,144);
 step(120,400);assert.equal(display.hz,120);
 step(60,60);assert.equal(display.hz,120);
 step(60,160);assert.equal(display.hz,60);
 step(120,42);assert.equal(display.hz,120)
}
for(const refresh of [60,75,90,100,120,144,165,240]){
 const due=cadence(),rate=governor({min:.587,max:2,start:1}),clock={t:0};
 let frames=0;
 for(let i=0;i<refresh*10;i++){
   const t=1000*i/refresh;
   // Frames that finish late in their period leave no room to shade more.
   if(due(t,60)){rate.sample(t,period,marks,[3],1000/refresh);frames++}
 }
 assert.ok(Math.abs(frames-600)<=1,'Frame cap missed at '+refresh+' Hz');
 assert.equal(rate.ratio,governor({min:.587,max:2,start:1}).ratio,'Unnecessary scaling at '+refresh+' Hz');
}
{
 // A display slower than the frame cap is not mistaken for a slow GPU.
 const rate=governor({min:.587,max:2,start:1}),clock={t:0},start=rate.ratio;
 for(let i=0;i<50*20;i++)rate.sample(clock.t+=20,period,marks,[0],20);
 assert.ok(rate.ratio>=start,'Scaled down on a 50 Hz display')
}
{
 // Sustained load brings the size down a step at a time; a rise that fails
 // is not tried again for a minute.
 const rate=governor({min:.587,max:2,start:1}),clock={t:0},start=rate.ratio;
 // One hitch and one long stall change nothing.
 drive(rate,clock,4);rate.sample(clock.t+=120,period,marks,[0]);rate.sample(clock.t+=1280,period,marks,[0]);drive(rate,clock,2);
 assert.ok(rate.ratio>=start);
 const high=rate.ratio;
 drive(rate,clock,6,1000/30);
 assert.ok(rate.ratio<high*.8,'Slow frames should shrink the frame');
 const low=rate.ratio;
 drive(rate,clock,40);
 assert.ok(rate.ratio>low,'Early frames should grow it again');
 assert.ok(rate.ratio<high,'A failed rise was retried too soon');
 drive(rate,clock,60);
 assert.ok(rate.ratio>high,'The size never recovered');
}
{
 // Without completion times a rise needs a long clean spell, and the
 // limit of the display always wins.
 const rate=governor({min:.587,max:2,start:1}),clock={t:0};
 drive(rate,clock,8,period,-1);
 assert.ok(rate.ratio<1.09);
 drive(rate,clock,120,period,-1);
 assert.ok(rate.ratio>1.5);
 rate.limit(1.49);assert.ok(rate.ratio<=1.49*1.03);
 rate.limit(1);assert.ok(rate.ratio<=1.03);
 drive(rate,clock,30);assert.ok(rate.ratio<=1.03);
 rate.set(.8);assert.ok(Math.abs(rate.ratio-.8)<.04)
}
console.log('Frame pacing passed at eight refresh rates, through stalls, sustained load, failed rises and the 8K raster.');

// In the hands, the page is told what share of each frame it spent issuing
// it, and draws less while that is too much.
{
 // share: of a frame at sixty a second. gap: ms between frames.
 const play=(thin,clock,seconds,share,gap=period,short=false)=>{
   let changes=0;
   for(let end=clock.t+seconds*1000;clock.t<end;)if(thin.sample(clock.t+=gap,gap,share*period,period,short))changes++;
   return changes
 };
 {
   // An easy frame changes nothing, and neither does the first moment of a hard one.
   const thin=thinning(),clock={t:0};
   play(thin,clock,30,.4);
   assert.ok(thin.level===0&&!thin.bound&&!thin.half&&!thin.lost);
   play(thin,clock,.9,.8);
   assert.equal(thin.level,0)
 }
 {
   // Too much of the frame: a step at a time, each given time to show, and no further than the last.
   const thin=thinning(),clock={t:0},seen=[];
   for(let i=0;i<30;i++){play(thin,clock,1,.7);seen.push(thin.level)}
   assert.equal(thin.level,3);assert.ok(thin.bound);
   for(let i=1;i<seen.length;i++)assert.ok(seen[i]-seen[i-1]<=1,'More than a step at once');
   assert.ok(seen.indexOf(3)-seen.indexOf(1)>=5,'The steps came too fast to judge');
   // Slow, but within the frame: sixty is kept.
   assert.ok(!thin.half&&!thin.lost);
   // A long easy spell gives a step back. Given back too soon, it is not offered again for a minute.
   play(thin,clock,20,.25);
   assert.equal(thin.level,2);
   play(thin,clock,5,.7);
   assert.equal(thin.level,3);
   play(thin,clock,40,.25);
   assert.equal(thin.level,3,'A step that failed was offered again too soon');
   play(thin,clock,45,.25);
   assert.ok(thin.level<3,'The step was never offered again')
 }
 {
   // Frames lost with no pixels left to give up thin the scene too, whatever the page's share.
   const thin=thinning(),clock={t:0};
   play(thin,clock,12,.3,period,true);
   assert.equal(thin.level,3);assert.ok(!thin.bound)
 }
 {
   // More than a frame's time for every frame: two steps at once, then thirty evenly, and sixty tried again after a minute.
   const thin=thinning(),clock={t:0};
   play(thin,clock,4,1.3,2*period);
   assert.equal(thin.level,2);
   play(thin,clock,12,1.3,2*period);
   assert.ok(thin.level===3&&thin.half&&!thin.lost);
   play(thin,clock,50,1.3,2*period);
   assert.ok(thin.half);
   play(thin,clock,12,1.3,2*period);
   // It was tried: a moment at sixty, and back to thirty for longer.
   const start=clock.t;
   while(!thin.half&&clock.t<start+20000)play(thin,clock,1,1.3,2*period);
   assert.ok(thin.half,'Thirty was not taken up again');
   play(thin,clock,70,1.3,2*period);
   assert.ok(thin.half,'Sixty was tried again as soon as before')
 }
 {
   // Not even thirty with the least drawn: lost. A pause is not counted against it.
   const thin=thinning(),clock={t:0};
   play(thin,clock,60,2.4,150);
   assert.ok(thin.level===3&&thin.lost);
   const calm=thinning();
   play(calm,clock,10,.4);calm.rest();calm.sample(clock.t+=30000,30000,6,period,false);play(calm,clock,10,.4);
   assert.ok(calm.level===0&&!calm.lost)
 }
 // A level kept from the last visit is where it opens.
 assert.equal(thinning({start:2}).level,2);assert.equal(thinning({start:9}).level,3)
}
console.log('Thinning passed: steps up and back, lost frames, the hold at thirty and its retries, and a device beyond help.');

// The same physics and map used in the browser. Test the optional detours at
// three frame rates and through a long frame. Only helm inputs advance the run.
for(const tick of [1/60,1/24,.13,.185]){
 for(const [ship,{parcels}] of courses.entries()){
 const log=[],nav=navigation(kind=>log.push(kind)),{g}=nav;
 nav.reset(ship);nav.action();
 const others=Array.from({length:6},()=>({}));
 // The helmsman steers for the nearest parcel still adrift, wherever a hard
 // knock may have put it, and only then for the jetty.
 for(let t=0;t<125&&(g.cargo<3||nav.distance(nav.target())>15);t+=tick){
   const [x,z]=g.parcels.find((p,i)=>!g.found[i])||nav.target();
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
 assert.equal(log.filter(k=>k==='salvage').length,3+g.spills);
 assert.equal(log.filter(k=>k==='spill').length,g.spills);assert.ok(g.spills<2);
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

// Gusts stay within the range the sail model expects and really do vary.
{
 let low=1,high=0,sum=0,n=0;
 for(let x=-250;x<=290;x+=9)for(let z=130;z<=560;z+=9)for(const run of [0,31,77]){
   const k=gustAt(x,z,run,.162);low=Math.min(low,k);high=Math.max(high,k);sum+=k;n++
 }
 assert.ok(low===0&&high===1&&sum/n>.12&&sum/n<.4,'Gust cover '+sum/n);
 // A patch travels downwind: the same water is reached later further on.
 assert.ok(Math.abs(gustAt(40,300,10,0)-gustAt(40,300-6.2*5,15,0))<1e-9)
}
// Steer one ship by hand through the new chances of a passage.
const helm=(nav,point,seconds,until=()=>false,power={})=>{
 const {g}=nav;
 for(let t=0;t<seconds&&!until();t+=1/60){
   const angle=Math.atan2(g.x-point[0],g.z-point[1])-g.yaw;
   nav.step(1/60,{turn:Math.max(-1,Math.min(1,Math.atan2(Math.sin(angle),Math.cos(angle))*2.65)),...power})
 }
};
for(const [ship,course] of courses.entries()){
 // Take the fisher's skiff in tow, and bring it home with a clean landing.
 const log=[],nav=navigation(kind=>log.push(kind)),{g}=nav;
 nav.reset(ship);nav.action();
 assert.equal(nav.canTow(),false);
 helm(nav,[g.skiff.x,g.skiff.z],90,()=>nav.canTow());
 assert.ok(nav.canTow(),'Ship '+ship+' never reached the skiff');
 nav.action();assert.equal(g.skiff.state,'tow');assert.equal(log.at(-1),'tow');
 helm(nav,dock,150,()=>nav.distance(dock)<21.5);
 assert.ok(nav.distance(dock)<21.5,'Ship '+ship+' did not come home with the tow');
 assert.ok(Math.hypot(g.x-g.skiff.x,g.z-g.skiff.z)<25,'The skiff fell behind');
 for(let k=0;k<400&&g.speed>=1.45;k++)nav.step(1/60,{brake:true});
 assert.ok(nav.canDock(),'Ship '+ship+' at '+nav.distance(dock).toFixed(1)+' m, '+g.speed.toFixed(2)+' m/s');
 nav.action();
 assert.equal(g.phase,'foot');assert.equal(g.rescued,true);assert.equal(g.skiff.state,'home');assert.equal(g.landing,2);
 // The checkpoint taken ashore restores the same voyage after a restart.
 const kept=JSON.parse(JSON.stringify(nav.snapshot())),other=navigation(()=>{});
 assert.equal(other.restore(kept),true);
 for(const k of ['phase','ship','x','z','cargo','rescued','landing','run'])assert.deepEqual(other.g[k],g[k],k);
 assert.deepEqual(other.g.found,g.found);assert.equal(other.g.skiff.state,'home');
 for(const bad of [null,{},{...kept,ship:9},{...kept,ship:'0'},{...kept,phase:'lit'},{...kept,x:'12'},{...kept,landing:5},{...kept,found:[1]},{...kept,skiff:{x:1}},{...kept,parcels:[[1,2]]}])assert.equal(navigation(()=>{}).restore(bad),false);
 // A stored position outside the map is brought back to where play can go on.
 const lost=navigation(()=>{});
 assert.equal(lost.restore({...kept,x:4e5,z:-3e4}),true);assert.ok(lost.open(lost.g.x,lost.g.z));
 assert.equal(lost.restore({...kept,phase:'sail',x:-9e4,z:20}),true);assert.ok(lost.g.x>=-259&&lost.g.z>100&&lost.g.z<=568)
}
{
 // The same wind and helm, with and without a skiff on the line.
 const light=navigation(()=>{}),laden=navigation(()=>{});
 for(const nav of [light,laden]){nav.reset(4);nav.action()}
 laden.g.skiff.state='tow';
 for(let k=0;k<1500;k++)for(const nav of [light,laden])nav.step(1/60,{turn:.2*Math.sin(k/200)});
 assert.ok(laden.g.speed<light.g.speed*.88&&laden.g.speed>light.g.speed*.7,'Tow drag '+laden.g.speed/light.g.speed)
}
console.log('Tow, clean landing, rescue and checkpoint restore passed for all seven ships');
{
 // The sail is set by hand. Lowered for half a second it comes part of the
 // way in and stays there, and the ship settles at part of her speed.
 const nav=navigation(()=>{}),{g}=nav;
 nav.reset(3);nav.action();
 const settle=()=>{for(let k=0;k<480;k++)nav.step(1/60,{})};
 settle();
 const full=g.speed;
 assert.equal(g.throttle,1);assert.ok(Math.abs(g.power-1)<.01);
 for(let k=0;k<30;k++)nav.step(1/60,{forward:-1});
 assert.ok(g.brake&&g.throttle>.5&&g.throttle<.63,'Half a second of lowering left '+g.throttle);
 const kept=g.throttle;
 settle();
 assert.equal(g.throttle,kept,'The sail should stay where it was left');
 assert.ok(!g.brake&&Math.abs(g.power-kept)<.01);
 // Held down with the sail already in, she loses her way quickly.
 {
   const stop=navigation(()=>{}),coast=navigation(()=>{});
   for(const n of [stop,coast]){n.reset(3);n.action();for(let k=0;k<480;k++)n.step(1/60,{});for(let k=0;k<90;k++)n.step(1/60,{forward:-1})}
   for(let k=0;k<90;k++){stop.step(1/60,{forward:-1});coast.step(1/60,{})}
   assert.ok(stop.g.throttle===0&&coast.g.throttle===0&&stop.g.speed<coast.g.speed*.6,'Checked '+stop.g.speed+' against '+coast.g.speed)
 }
 assert.ok(g.speed>full*.3&&g.speed<full*.85,'Part sail gave '+(g.speed/full).toFixed(2)+' of full speed');
 for(let k=0;k<120;k++)nav.step(1/60,{forward:1});
 assert.equal(g.throttle,1,'Two seconds of hoisting should set full sail');
 for(let k=0;k<12;k++)nav.step(1/60,{forward:-.6});
 assert.ok(g.throttle>.85&&g.throttle<.95,'A light pull should lower it slowly: '+g.throttle);
 for(let k=0;k<30;k++)nav.step(1/60,{brake:true});
 assert.equal(g.throttle,0,'Letting fly should drop the sail at once');
 // A lever places it directly.
 nav.step(1/60,{set:.35});assert.equal(g.throttle,.35);
 nav.step(1/60,{set:7});assert.equal(g.throttle,1);
 console.log('Sail set by hand passed')
}
{
 // On foot: walk, run and crouch at their own pace, and a jump of about half
 // a metre that keeps a runner's way and is refused under thatch.
 const log=[],nav=navigation(kind=>log.push(kind)),{g}=nav;
 nav.reset(0);nav.action();
 Object.assign(g,{x:12,z:140,speed:0});
 assert.ok(nav.canDock());nav.action();assert.equal(g.phase,'foot');
 const aloft=()=>g.air>0||g.lift>0;
 const walked=(input,seconds=1)=>{const z=g.z;for(let k=0;k<60*seconds;k++)nav.step(1/60,input);return z-g.z};
 const plain=walked({forward:1}),run=walked({forward:1,fast:true}),low=walked({forward:1,low:true});
 assert.ok(Math.abs(plain-3.71)<.02&&Math.abs(run-6.73)<.02&&Math.abs(low-1.8)<.02,'Paces '+[plain,run,low]);
 assert.equal(nav.jump(),true);assert.equal(nav.jump(),false,'No second jump in the air');
 let top=0,frames=0;const stride=g.stride;
 while(aloft()){nav.step(1/60,{});top=Math.max(top,g.air);frames++}
 assert.ok(top>.45&&top<.56,'Jump height '+top);
 assert.ok(frames>28&&frames<40,'Frames in the air '+frames);
 assert.deepEqual(log.slice(-2),['jump','land']);
 assert.ok(g.thud>3&&g.thud<4&&g.air===0&&g.lift===0);
 assert.equal(g.stride,stride,'No footsteps in the air');
 // A runner keeps their way through the air. From a standstill little is gained.
 const leap=(input,still=0)=>{
   const z=g.z;nav.jump();
   for(let k=0;k<still;k++)nav.step(1/60,{});
   while(aloft())nav.step(1/60,input);
   return z-g.z
 };
 walked({forward:1,fast:true},.2);
 const long=leap({forward:1,fast:true});
 walked({},.2);
 const short=leap({forward:1,fast:true},3);
 assert.ok(long>3.3&&long<4.1&&short<long*.6&&short>.3,'Running jump '+long+', standing jump '+short);
 // Under a low roof there is no room.
 g.x=-127;g.z=-4.26;
 assert.equal(nav.jump(),false,'A jump under thatch');
 // At sea there is no jump.
 nav.reset(0);nav.action();assert.equal(nav.jump(),false);
 console.log('Walk, run, crouch and jump passed')
}
{
 // Ram the jetty at speed with cargo aboard: one parcel goes over the side
 // astern, stays in deep water, and can be picked up again.
 const log=[],nav=navigation(kind=>log.push(kind)),{g}=nav;
 nav.reset(0);nav.action();
 for(const parcel of g.parcels)helm(nav,parcel,80,()=>g.found[g.parcels.indexOf(parcel)]);
 assert.equal(g.cargo,3);
 helm(nav,[12,150],80,()=>Math.hypot(g.x-12,g.z-150)<10);
 helm(nav,[12,100],30,()=>log.includes('spill'));
 assert.ok(log.includes('spill'),'A hard arrival spilt nothing: '+log.slice(-4));
 assert.equal(g.cargo,2);assert.equal(g.spills,1);assert.deepEqual(g.found,[true,true,false]);
 const [px,pz]=g.parcels[2];
 assert.ok(pz>=140&&Math.hypot(px-g.x,pz-g.z)>15,'Spilt parcel at '+px+' '+pz);
 assert.ok(g.speed<1);
 helm(nav,[px,pz],60,()=>g.found[2]);
 assert.equal(g.cargo,3,'The spilt parcel could not be recovered');
 // A gentle touch on the same jetty costs nothing.
 helm(nav,[12,146],60,()=>Math.hypot(g.x-12,g.z-146)<8,{brake:true});
 const count=log.filter(k=>k==='spill').length;
 for(let k=0;k<600;k++){nav.step(1/60,{forward:g.speed<2.4?1:-1,turn:Math.max(-1,Math.min(1,-g.yaw*2))})}
 assert.equal(log.filter(k=>k==='spill').length,count);assert.equal(g.cargo,3);
 // A hard knock under tow parts the line and leaves the skiff adrift there.
 nav.reset(2);nav.action();
 helm(nav,[g.skiff.x,g.skiff.z],90,()=>nav.canTow());nav.action();
 assert.equal(g.skiff.state,'tow');
 helm(nav,[12,150],150,()=>Math.hypot(g.x-12,g.z-150)<10);
 helm(nav,[12,100],30,()=>g.skiff.state!=='tow');
 assert.equal(g.skiff.state,'adrift');assert.ok(log.includes('part'));assert.equal(g.rescued,false);
 helm(nav,[g.skiff.x,g.skiff.z],60,()=>nav.canTow());
 assert.ok(nav.canTow(),'The skiff could not be picked up again');
 nav.action();assert.equal(g.skiff.state,'tow')
}
console.log('Hard arrival, spill, recovery and parted tow passed');

