// Phones, tablets and foldables. Checks the arithmetic that reads a device's
// attitude, then opens the built game as each kind of device and plays it
// with real touches: through the frame the shell turns on its side, with
// the sail lever, the oar, the walking thumb, two fingers at once, a pinch,
// and readings from the device's own sense of movement. Chrome stands in for
// that sensor, so a reading reaches the game the way a phone's does: through
// the browser, into the frame, at the browser's own pace, and only when it
// has changed. `--made` sends events made up inside the page instead.
//   node mobile.mjs [--live] [--headed] [--shots] [--made] [--only=phone,wide,tablet,fold,desk,odd,pen,arrival,again]
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {courses} from './src/courses.js';
import {attitude,turnBetween,across,lean,upright} from './src/attitude.js';
import {hands} from './touching.mjs';
const args=process.argv.slice(2),flag=k=>args.includes('--'+k);
const only=args.find(a=>a.startsWith('--only='))?.slice(7).split(',');
const host='https://konark.shibasis.dev',live=flag('live'),shots=flag('shots'),made=flag('made');
if(shots)mkdirSync('review/mobile',{recursive:true});
const {sin,cos,asin,atan2,PI,abs,hypot}=Math,DEG=180/PI;

// A device held so that its picture, turned by `angle` from the device's own
// upright, faces a viewer looking `heading` round from north. `back` leans
// the top of the picture away, and `roll` drops its right edge.
function posture(angle,{heading=0,back=.4,roll=0}={}){
 const add=(a,b,ka,kb)=>a.map((v,i)=>v*ka+b[i]*kb),spin=([x,y,z])=>[x*cos(heading)+y*sin(heading),-x*sin(heading)+y*cos(heading),z];
 const r0=[1,0,0],u0=[0,sin(back),cos(back)],n=spin([0,-cos(back),sin(back)]);
 const r=spin(add(r0,u0,cos(roll),-sin(roll))),u=spin(add(u0,r0,cos(roll),sin(roll)));
 const a=angle/DEG,X=add(r,u,cos(a),sin(a)),Y=add(r,u,-sin(a),cos(a));
 // The matrix a browser builds from its three angles, and those angles back from it.
 const m=[X[0],Y[0],n[0],X[1],Y[1],n[1],X[2],Y[2],n[2]];
 let alpha,beta,gamma;
 if(m[8]>1e-9){alpha=atan2(-m[1],m[4]);beta=asin(m[7]);gamma=atan2(-m[6],m[8])}
 else if(m[8]<-1e-9){alpha=atan2(m[1],-m[4]);beta=-asin(m[7]);beta+=beta>=0?-PI:PI;gamma=atan2(m[6],-m[8])}
 else if(m[6]>0){alpha=atan2(-m[1],m[4]);beta=asin(m[7]);gamma=-PI/2}
 else{alpha=atan2(m[1],-m[4]);beta=-asin(m[7]);beta+=beta>=0?-PI:PI;gamma=-PI/2}
 return {m,angles:[((alpha*DEG)%360+360)%360,beta*DEG,gamma*DEG]}
}
{
 const close=(a,b,slack,what)=>assert.ok(abs(a-b)<=slack,what+': '+a+' against '+b);
 for(const angle of [0,90,180,270])for(const back of [.05,.4,1.1])for(const roll of [-.5,0,.3])for(const heading of [0,1.3,-2.4]){
   const {m,angles}=posture(angle,{heading,back,roll}),now=attitude(...angles),up=now.slice(6);
   now.forEach((v,i)=>close(v,m[i],1e-9,'Attitude from angles'));
   // The right edge is down by the roll, less as the device lies flatter.
   close(lean(up,angle),cos(back)*sin(roll),1e-9,'Lean');
   // Turning to the right by a little is read as that much to the right, and no rise.
   const step=.03,turned=attitude(...posture(angle,{heading:heading+step,back,roll}).angles);
   const w=turnBetween(now,turned),[x,y]=across(angle);
   close(-(w[0]*up[0]+w[1]*up[1]+w[2]*up[2]),step,2e-4,'Turn to the right');
   if(!roll)close(w[0]*x+w[1]*y,0,2e-4,'No rise from a level turn');
   // Tipping the top of the picture towards the viewer looks up by as much.
   const risen=turnBetween(now,attitude(...posture(angle,{heading,back:back-step,roll}).angles));
   close(risen[0]*x+risen[1]*y,step*cos(roll),2e-4,'Look up')
 }
 // Held on its side while the system says upright: the picture turns to stand up, and stays put when laid flat.
 const side=angle=>attitude(...posture(angle,{back:.3}).angles).slice(6);
 assert.equal(upright(side(90),0,90),90);assert.equal(upright(side(270),0,90),270);
 assert.equal(upright(side(270),0,270),270);assert.equal(upright(side(90),0,270),90);
 assert.equal(upright(side(0),0,90),null);
 assert.equal(upright(attitude(...posture(90,{back:1.5}).angles).slice(6),0,270),null);
 console.log('Attitude, lean and turning from a device’s angles passed')
}

const devices={
 phone:{viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true},
 wide:{viewport:{width:852,height:393},deviceScaleFactor:3,isMobile:true,hasTouch:true},
 small:{viewport:{width:320,height:568},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 tablet:{viewport:{width:1180,height:820},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 fold:{viewport:{width:884,height:1104},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 // A phone with a pen in it, the size of a Galaxy S23 Ultra, and the same
 // phone in a browser that calls its pointer fine and nothing else.
 pen:{viewport:{width:384,height:824},deviceScaleFactor:3,isMobile:true,hasTouch:true},
 fine:{viewport:{width:384,height:824},deviceScaleFactor:3,isMobile:true,hasTouch:false,userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'},
 desk:{viewport:{width:1280,height:720}}
};
const browser=await chromium.launch({headless:!flag('headed'),args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
const errors=[];
const voyage=(over={})=>({phase:'sail',ship:0,x:72,z:389,yaw:0,run:20,ashore:0,cargo:0,rescued:false,landing:0,spills:0,gift:-30,time:0,stride:0,lastCall:-30,
 found:[false,false,false],order:[],skiff:{x:26,z:330,yaw:1.9,state:'adrift'},parcels:courses[0].parcels.map(([x,z])=>[x,z]),...over});
const ashore=voyage({phase:'foot',x:12,z:104,yaw:0,run:40,ashore:30});
async function open(name,store={},before){
 const context=await browser.newContext(devices[name]);
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(name+': '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text().slice(0,300))});
 // Which of the game's files the page that opens asks for itself.
 const asked=[];
 page.on('request',r=>{
   try{const file=new URL(r.url()).pathname;if(r.frame()===page.mainFrame()&&file.startsWith('/media/'))asked.push(file)}catch{}
 });
 if(!live)await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname,path=resolve('public'+(file==='/'?'/index.html':file));
   return existsSync(path)?route.fulfill({path}):route.fulfill({status:404,body:'Missing'})
 });
 if(before)await before(page);
 await page.addInitScript(store=>{
   try{
     if(!sessionStorage.getItem('seeded')){
       localStorage.clear();
       for(const [k,v] of Object.entries(store))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));
       sessionStorage.setItem('seeded','1')
     }
   }catch{}
 },store);
 await page.goto(host+'/#play',{waitUntil:'domcontentloaded',timeout:45000});
 const {view,session,finger,box,touch,point}=await hands(page,name!=='desk');
 await view.waitForSelector('#begin',{state:'visible',timeout:45000});
 // The browser's sensor has to be there before the game first listens for it,
 // as a phone's is, so it is set before the first touch.
 const reading=(angle,pose)=>{const [alpha,beta,gamma]=posture(angle,pose).angles;return {alpha,beta,gamma}};
 let sensor=false;
 if(name!=='desk'&&!made){
   const angle=await page.evaluate(()=>(screen.orientation.angle+konarkShell.angle())%360);
   await session.send('DeviceOrientation.setDeviceOrientationOverride',reading(angle,{}));
   sensor=true
 }
 const sense=(angle,pose)=>sensor?session.send('DeviceOrientation.setDeviceOrientationOverride',reading(angle,pose))
   :view.evaluate(({alpha,beta,gamma})=>{dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha,beta,gamma}))},reading(angle,pose));
 // A device held in one attitude. A hand is never quite still, and a browser
 // passes on only a reading that has changed, so this one trembles a little.
 let tremble=1;
 const hold=async(angle,pose,ms)=>{
   for(const end=Date.now()+ms;Date.now()<end;){
     tremble=-tremble;
     await sense(angle,{...pose,roll:(pose.roll??0)+.003*tremble});
     await page.waitForTimeout(40)
   }
 };
 return {name,page,view,context,session,finger,box,touch,point,sense,hold,asked}
}
const text=(view,id)=>view.evaluate(id=>document.getElementById(id).textContent,id);
const until=async(d,what,test,ms=9000)=>{
 const end=Date.now()+ms;let last;
 while(Date.now()<end){last=await test();if(last)return last;await d.page.waitForTimeout(60)}
 assert.fail(d.name+': '+what)
};
const stage=(d,key,ms=12000)=>until(d,'Never reached '+key,()=>d.view.evaluate(key=>document.getElementById('voyage').dataset.stage===key,key),ms);
const has=(d,sel,cls)=>d.view.evaluate(([sel,cls])=>document.querySelector(sel).classList.contains(cls),[sel,cls]);
const shown=(d,sel)=>d.view.evaluate(sel=>{const e=document.querySelector(sel);return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'},sel);
// The compass strip is drawn from the heading, so it gives the heading back.
const yaw=d=>d.view.evaluate(()=>parseFloat(document.getElementById('ticks').style.backgroundPosition)/128);
const metres=d=>d.view.evaluate(()=>parseInt(document.getElementById('progressText').textContent,10));
const pin=d=>d.view.evaluate(()=>document.querySelector('#targets .pin').style.transform.match(/-?\d+(?=px)/g).map(Number));
const sail=d=>d.view.evaluate(()=>{const t=document.getElementById('sailText').textContent;return /down/i.test(t)?0:parseInt(t.match(/(\d+)%/)?.[1]??'-1',10)});
const turnedBy=d=>d.page.evaluate(()=>(screen.orientation.angle+konarkShell.angle())%360);
const shot=(d,label)=>shots?d.page.screenshot({path:'review/mobile/'+d.name+'-'+label+'.png'}):null;

async function handheld(name){
 // At sea.
 {
   const d=await open(name),{page,view,finger}=d,{width:W,height:H}=page.viewportSize();
   const turn=await page.evaluate(()=>konarkShell.angle()),inner=await view.evaluate(()=>[innerWidth,innerHeight]);
   assert.equal(turn,H>W?90:0,name+': the picture is turned only when the device is upright');
   assert.deepEqual(inner,[Math.max(W,H),Math.min(W,H)],name+': the game is always given a picture on its side');
   assert.equal(await page.locator('script[src*="landfall-"]').count(),0,name+': the shell does not run the game itself');
   // Nor does it ask for the game's files. A file asked for twice at once is
   // shared through the browser's cache, and a cache that will not keep it
   // fails one of the two (see build.mjs and cache.mjs).
   assert.deepEqual(d.asked,[],name+': the shell asks for none of the game\u2019s files');
   assert.equal(await view.locator('script[src*="landfall-"]').count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('shell')&&document.body.children.length===2));
   await d.touch('#begin');await stage(d,'sail');
   assert.equal(await view.evaluate(()=>document.getElementById('voyage').dataset.mouse),'touch');
   // The highest settings, as at a desk (owner, 15 Dec 2026: "highest
   // settings needs to be the default on all platforms").
   assert.equal(await view.evaluate(()=>document.getElementById('resolution').value),'7680',name+': opens on Graphics \u00b7 8K');
   assert.match(await text(view,'renderSize'),/Fixed resolution/,name+': draws the 8K picture');
   assert.deepEqual(await view.evaluate(()=>['8k','native','7680','3840'].filter(v=>[...document.getElementById('resolution').options].some(o=>o.value===v))),['8k','native','7680','3840'],name+': is offered every choice a desk is');
   await until(d,'No sail lever at sea',()=>shown(d,'#sailLever'));
   assert.ok(await shown(d,'#stick')&&!await shown(d,'#leap')&&!await shown(d,'#duck')&&!await shown(d,'#walkZone'));
   await until(d,'The sail never filled',async()=>await sail(d)===100,9000);
   // The lever sets the sail part of the way, and it stays there.
   const lever=await d.box('#sailLever'),top=lever.y+lever.w/2,foot=lever.y+lever.h-lever.w/2;
   await finger.down(1,lever.cx,top);await finger.move(1,lever.cx,(top+foot)/2,6);
   // The yard takes a moment to come down to where the lever asks.
   const part=await until(d,'The lever did not lower the sail',async()=>{const s=await sail(d);await page.waitForTimeout(300);return s>30&&s<70&&s===await sail(d)&&s});
   await finger.up(1);await page.waitForTimeout(700);
   assert.equal(await sail(d),part,name+': the sail stays where the lever left it');
   assert.ok(abs(await view.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('sailLever')).getPropertyValue('--set')))-part/100)<.02);
   await shot(d,'part-sail');
   await finger.down(1,lever.cx,(top+foot)/2);await finger.move(1,lever.cx,foot+30,6);
   await until(d,'The lever did not drop the sail',async()=>await sail(d)===0);
   await finger.move(1,lever.cx,top-30,6);await finger.up(1);
   await until(d,'The lever did not raise the sail',async()=>await sail(d)===100);
   // The oar: the left thumb swings her to starboard, which lowers the heading.
   const oar=await d.box('#stick'),before=await yaw(d);
   await finger.down(2,oar.cx,oar.cy);await finger.move(2,oar.cx+oar.w*.28,oar.cy-20,4);
   assert.ok(await has(d,'#stick','held'));
   await page.waitForTimeout(1300);
   const swung=await yaw(d);
   assert.ok(swung<before-.04,name+': the oar turned her to starboard ('+before+' to '+swung+')');
   // The lever and the oar together.
   await finger.down(1,lever.cx,top);await finger.move(1,lever.cx,top+(foot-top)*.3,4);
   await until(d,'Two thumbs at once did not work',async()=>{const s=await sail(d);return s>55&&s<85});
   await finger.up(1);await finger.up(2);
   await until(d,'The oar did not come back to rest',async()=>!await has(d,'#stick','held'));
   // Tilting the device steers, level leaves her alone, and a thumb on the oar comes first.
   const angle=await turnedBy(d);
   const hold=(pose,ms)=>d.hold(angle,pose,ms);
   await hold({roll:0},500);
   const level=await yaw(d);await hold({roll:0},900);
   assert.ok(abs(await yaw(d)-level)<.02,name+': level leaves the helm alone');
   await hold({roll:.38},1400);
   const leaned=await yaw(d);
   assert.ok(leaned<level-.04,name+': right edge down steers to starboard ('+level+' to '+leaned+')');
   await hold({roll:-.38},1500);
   assert.ok(await yaw(d)>leaned+.04,name+': left edge down steers to port');
   await hold({roll:.03},700);
   const slight=await yaw(d);await hold({roll:.03},700);
   assert.ok(abs(await yaw(d)-slight)<.02,name+': a few degrees are left free');
   await shot(d,'sea');
   // The menu opens on its buttons, and the choices are steps, not lists.
   await d.touch('#pauseGame');
   await view.waitForSelector('#pauseMenu[open]');
   assert.ok(await shown(d,'#resume')&&await shown(d,'#handOptions')&&await shown(d,'#resolutionStep')&&!await shown(d,'#resolution')&&!await shown(d,'#lookOptions'));
   const resume=await d.box('#resume');
   assert.ok(resume.y+resume.h<inner[1],name+': Resume is on the first screen of the menu');
   assert.equal(await text(view,'resolutionStep'),'Maximum · 8K fixed');
   await d.touch('#resolutionStep');
   assert.notEqual(await text(view,'resolutionStep'),'Maximum · 8K fixed');
   assert.equal(await view.evaluate(()=>document.getElementById('resolution').value),await view.evaluate(()=>[...document.getElementById('resolution').options].find(o=>o.textContent===document.getElementById('resolutionStep').textContent).value));
   await view.evaluate(()=>{const s=document.getElementById('resolution');s.value='7680';s.dispatchEvent(new Event('change'))});
   assert.equal(await text(view,'pictureMode'),'Picture · Full');
   assert.ok(await shown(d,'#gameCapture')&&await shown(d,'#game4'),name+': the 8K and 4K frames can be saved');
   await view.locator('#tiltSteer').scrollIntoViewIfNeeded();
   await d.touch('#tiltSteer');
   assert.equal(await view.evaluate(()=>JSON.parse(localStorage.getItem('konark.motion.v1')).steer),false);
   await shot(d,'menu');
   await view.locator('#resume').scrollIntoViewIfNeeded();
   await d.touch('#resume');
   await until(d,'The menu did not close',()=>view.evaluate(()=>!document.getElementById('pauseMenu').open));
   const off=await yaw(d);await hold({roll:.38},1000);
   assert.ok(abs(await yaw(d)-off)<.02,name+': tilt steering can be switched off');
   // Held the other way up, the picture turns to match.
   if(turn){
     const other=(angle+180)%360;
     await d.hold(other,{},200);
     assert.equal(await page.evaluate(()=>konarkShell.angle()),270,name+': the picture turns over with the device');
     assert.ok(/rotate\(-90deg\)/.test(await page.evaluate(()=>document.getElementById('stage').style.transform)));
     // Touches still land where they are seen.
     await d.touch('#pauseGame');await view.waitForSelector('#pauseMenu[open]');
     await d.touch('#resume');
     await until(d,'The menu did not close when turned over',()=>view.evaluate(()=>!document.getElementById('pauseMenu').open));
     await d.hold(angle,{},200);
     assert.equal(await page.evaluate(()=>konarkShell.angle()),90)
   }
   await d.context.close()
 }
 // On foot.
 {
   const d=await open(name,{'konark.v3.checkpoint':ashore}),{page,view,finger}=d;
   const [w,h]=await view.evaluate(()=>[innerWidth,innerHeight]);
   await d.touch('#resumeVoyage');await stage(d,'foot');
   await until(d,'No jump button on foot',()=>shown(d,'#leap'));
   assert.ok(await shown(d,'#duck')&&await shown(d,'#walkZone')&&!await shown(d,'#sailLever')&&!await shown(d,'#switchEye'));
   const far=await until(d,'No distance to the keeper',async()=>{const m=await metres(d);return m>20&&m});
   // The left thumb walks from wherever it lands.
   const x=w*.2,y=h*.7;
   await finger.down(1,x,y);
   assert.ok(await has(d,'#stick','held'));
   const seat=await d.box('#stick');
   assert.ok(abs(seat.cx-x)<2&&abs(seat.cy-y)<2,name+': the stick comes to the thumb');
   const reach=seat.w*.3;
   await finger.move(1,x,y-reach*.9,4);await page.waitForTimeout(1500);
   const walked=far-await metres(d);
   assert.ok(walked>=3&&walked<=8&&!await has(d,'#stick','fast'),name+': walked '+walked+' m in a second and a half');
   // Past the ring is a run.
   await finger.move(1,x,y-reach*1.6,4);
   assert.ok(await has(d,'#stick','fast'));
   const from=await metres(d);await page.waitForTimeout(1500);
   const ran=from-await metres(d);
   assert.ok(ran>=7&&ran>walked+2,name+': ran '+ran+' m against '+walked+' m walked');
   // The other thumb looks while the first still walks. To the right raises the heading.
   const look=await yaw(d),lx=w*.62,ly=h*.42;
   await finger.down(2,lx,ly);await finger.move(2,lx+120,ly,6);await finger.up(2);
   await page.waitForTimeout(120);
   const swept=-(await yaw(d)-look),want=120*2.05/Math.max(410,h);
   assert.ok(abs(swept-want)<want*.2,name+': a drag turned the view '+swept+' for '+want);
   await finger.up(1);
   await until(d,'The stick did not come back to rest',async()=>!await has(d,'#stick','held'));
   const rested=await d.box('#stick');
   assert.ok(rested.x<w*.2&&rested.y+rested.h>h*.8,name+': the stick goes back to its corner');
   // Jump and crouch answer the touch.
   await d.touch('#leap');
   await until(d,'No jump',()=>has(d,'#voyage','aloft'),1500);
   await until(d,'Never landed',async()=>!await has(d,'#voyage','aloft'),2500);
   await d.touch('#duck');
   await until(d,'No crouch',()=>view.evaluate(()=>document.getElementById('duck').getAttribute('aria-pressed')==='true'),1500);
   await d.touch('#leap');
   await until(d,'Jump did not stand the walker up',()=>view.evaluate(()=>document.getElementById('duck').getAttribute('aria-pressed')==='false'),1500);
   // One touch is one act: standing up is not also a jump.
   for(let i=0;i<8;i++){assert.ok(!await has(d,'#voyage','aloft'),name+': standing up from a crouch is not a jump');await page.waitForTimeout(50)}
   // Two quick taps level the view. Fingers moving apart bring it nearer.
   const tap2=async()=>{await finger.tap(lx,ly);await page.waitForTimeout(90);await finger.tap(lx,ly);await page.waitForTimeout(260)};
   await view.evaluate(()=>{const s=document.getElementById('touchSpeed');s.value='100';s.dispatchEvent(new Event('input',{bubbles:true}))});
   // The eye is still rising from the crouch, so let it come to rest first.
   await page.waitForTimeout(900);await tap2();
   const flat=await pin(d),slack=Math.max(3,h*.006);
   await finger.down(2,lx,ly);await finger.move(2,lx,ly+70,5);await finger.up(2);await page.waitForTimeout(200);
   const raised=await pin(d);
   assert.ok(abs(raised[1]-flat[1])>40,name+': a drag down the glass moved the view ('+flat+' to '+raised+')');
   await tap2();
   const again=await pin(d);
   assert.ok(abs(again[1]-flat[1])<=slack,name+': two taps levelled the view ('+flat+' and '+again+')');
   const mid=[w/2,h/2],off=p=>hypot(p[0]-mid[0],p[1]-mid[1]);
   await finger.down(2,lx-30,ly);await finger.down(3,lx+30,ly);
   await finger.move(2,lx-110,ly,6);
   await finger.up(3);await finger.up(2);await page.waitForTimeout(250);
   const near=await pin(d);
   assert.ok(off(near)>off(again)*1.15,name+': a pinch brought the view nearer ('+again+' to '+near+')');
   await tap2();
   // Undo the earlier rightward swipe. At different frame rates the walker
   // travels different distances during the two-thumb check. A further turn
   // can move the keeper offscreen and leave a stale transform on the pin.
   await finger.down(2,lx,ly);await finger.move(2,lx-120,ly,6);await finger.up(2);
   await until(d,'Keeper out of view before tilt',()=>shown(d,'#targets .pin'));
   // Turning the device looks around: to the right, then up.
   const angle=await turnedBy(d);
   // A phone's readings never stop, so the turn begins from one a moment old.
   await d.hold(angle,{},240);await d.sense(angle,{});await page.waitForTimeout(60);
   const start=await yaw(d),level=await pin(d);
   for(let i=1;i<=10;i++){await d.sense(angle,{heading:.02*i});await page.waitForTimeout(25)}
   await page.waitForTimeout(150);
   const round=-(await yaw(d)-start);
   assert.ok(abs(round-.2)<.03,name+': turning the device a fifth of a radian turned the view '+round);
   for(let i=1;i<=10;i++){await d.sense(angle,{heading:.2,back:.4-.012*i});await page.waitForTimeout(25)}
   await page.waitForTimeout(150);
   assert.ok(await shown(d,'#targets .pin'),name+': keeper in view after tilt');
   assert.ok((await pin(d))[1]>level[1]+25,name+': tipping the device back looked up');
   await shot(d,'foot');
   await d.context.close()
 }
 console.log(name+': shell, sail lever, oar, tilt, walking thumb, look, pinch and menu passed')
}
for(const name of ['phone','wide','tablet','fold'])if(!only||only.includes(name))await handheld(name);

if(!only||only.includes('desk')){
 // A desk is left as it was: no shell, no thumbs, the lists as lists.
 const d=await open('desk'),{page}=d;
 assert.ok(await page.evaluate(()=>!document.documentElement.classList.contains('handheld')&&!document.getElementById('stage')&&!window.konarkShell));
 assert.equal(await page.locator('script[src*="landfall-"]').count(),1);
 await page.locator('#begin').click();await stage(d,'sail');
 assert.notEqual(await page.evaluate(()=>document.getElementById('voyage').dataset.mouse),'touch');
 assert.ok(!await shown(d,'#touchPad')&&!await shown(d,'#sailLever')&&!await shown(d,'#stick'));
 await page.keyboard.press('Escape');
 await page.waitForSelector('#pauseMenu[open]');
 assert.ok(await shown(d,'#resolution')&&!await shown(d,'#handOptions')&&!await page.locator('#resolutionStep').count()&&!await page.locator('#walkList').count());
 assert.ok(await shown(d,'#gameCapture')&&await shown(d,'#lookOptions'));
 await d.context.close();
 console.log('desk: no shell, no thumb controls, the menu as it was')
}

if(!only||only.includes('odd')){
 // A tall window on a screen that is itself on its side is not turned.
 {
   const d=await open('wide'),{page,session}=d;
   await session.send('Emulation.setDeviceMetricsOverride',{width:420,height:780,deviceScaleFactor:2,mobile:true,screenOrientation:{type:'landscapePrimary',angle:90}});
   await until(d,'The frame did not follow the window',()=>page.evaluate(()=>document.getElementById('stage').style.width==='420px'));
   assert.equal(await page.evaluate(()=>konarkShell.angle()),0,'A tall window beside another app is not turned');
   await d.touch('#begin');await stage(d,'sail');
   assert.ok(await shown(d,'#sailLever')&&await shown(d,'#stick')&&await shown(d,'#use'));
   const lever=await d.box('#sailLever'),use=await d.box('#use'),oar=await d.box('#stick');
   assert.ok(use.y+use.h<=lever.y||use.x+use.w<=lever.x,'The action button clears the lever in a narrow window');
   assert.ok(oar.x+oar.w<lever.x);
   await shot(d,'narrow');
   // Unfolding and folding: the picture follows the glass.
   await session.send('Emulation.setDeviceMetricsOverride',{width:884,height:1104,deviceScaleFactor:2,mobile:true,screenOrientation:{type:'portraitPrimary',angle:0}});
   await until(d,'The frame did not follow the unfolded screen',()=>page.evaluate(()=>document.getElementById('stage').style.width==='1104px'&&konarkShell.angle()===90));
   await session.send('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:3,mobile:true,screenOrientation:{type:'portraitPrimary',angle:0}});
   await until(d,'The frame did not follow the folded screen',()=>page.evaluate(()=>document.getElementById('stage').style.width==='800px'&&konarkShell.angle()===90));
   await until(d,'The game did not follow the folded screen',()=>d.view.evaluate(()=>innerWidth===800&&innerHeight===360&&document.getElementById('sea').clientWidth===800));
   await d.context.close()
 }
 // The smallest phone, with a voyage to continue: nothing on the title lies over anything else.
 {
   const d=await open('small',{'konark.v3.checkpoint':voyage()}),{view}=d;
   await view.waitForSelector('#resumeVoyage',{state:'visible',timeout:45000});
   const names=['#begin','#resumeVoyage','#explore','#openGallery','#prevShip','#nextShip'],boxes=[];
   for(const name of names)boxes.push(await d.box(name));
   for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
     const a=boxes[i],b=boxes[j];
     assert.ok(a.x+a.w<=b.x+.5||b.x+b.w<=a.x+.5||a.y+a.h<=b.y+.5||b.y+b.h<=a.y+.5,names[i]+' lies over '+names[j]+' on the smallest phone')
   }
   await shot(d,'title');
   await d.context.close()
 }
 // A slow processor does not take the highest settings away: they are the
 // default, and only the player chooses less. On Graphics · Auto, the paced
 // picture, a phone with a slow processor draws less, and keeps the full
 // picture and its pace.
 {
   const d=await open('wide'),{page,view,session}=d;
   await d.touch('#begin');await stage(d,'sail');
   await session.send('Emulation.setCPUThrottlingRate',{rate:4});
   await page.waitForTimeout(6000);
   assert.equal(await view.evaluate(()=>document.getElementById('resolution').value),'7680','A slow processor keeps Graphics \u00b7 8K');
   assert.match(await text(view,'renderSize'),/Fixed resolution/);
   assert.equal(await view.evaluate(()=>localStorage.getItem('konark.v4.thin')),null,'Nothing is thinned on 8K');
   await view.evaluate(()=>{const s=document.getElementById('resolution');s.value='auto';s.dispatchEvent(new Event('change'))});
   await until(d,'A slow processor did not thin what is drawn on Auto',()=>view.evaluate(()=>+localStorage.getItem('konark.v4.thin')>=1),45000);
   await session.send('Emulation.setCPUThrottlingRate',{rate:1});
   assert.equal(await view.evaluate(()=>localStorage.getItem('konark.v5.light')),null,'A slow processor is no reason for the light picture');
   assert.match(await text(view,'renderSize'),/samples/);
   await d.context.close()
 }
 // An explicit light picture selection persists until the player restores the full picture.
 {
   const d=await open('wide',{'konark.v5.light':'1','konark.v3.checkpoint':voyage()}),{page,view}=d;
   await d.touch('#resumeVoyage');await stage(d,'sail');
   await d.touch('#pauseGame');await view.waitForSelector('#pauseMenu[open]');
   assert.equal(await text(view,'pictureMode'),'Picture · Light');
   await view.locator('#pictureMode').scrollIntoViewIfNeeded();
   await Promise.all([page.waitForEvent('framenavigated',{timeout:20000}),d.touch('#pictureMode')]);
   const fresh=page.frames().find(f=>f!==page.mainFrame());
   await fresh.waitForSelector('#resumeVoyage',{state:'visible',timeout:45000});
   assert.equal(await fresh.evaluate(()=>localStorage.getItem('konark.v5.light')),null);
   // And opens at the highest settings again.
   await fresh.evaluate(()=>document.getElementById('resumeVoyage').click());
   await until(d,'The full picture did not come back at 8K',()=>fresh.evaluate(()=>document.getElementById('resolution').value==='7680'&&/Fixed resolution/.test(document.getElementById('renderSize').textContent)),20000);
   await d.context.close()
 }
 // On Auto, a device far too slow for the full picture is given the light one within seconds, and told so.
 // Every device is given the original textures. They arrive first here: forty
 // times slower, their arrival, not the picture, would be what is measured.
 {
   const d=await open('wide'),{page,view,session}=d;
   await d.touch('#begin');await stage(d,'sail');
   await until(d,'The original textures did not arrive',()=>view.evaluate(()=>!!document.body.dataset.textures),90000);
   await view.evaluate(()=>{const s=document.getElementById('resolution');s.value='auto';s.dispatchEvent(new Event('change'))});
   assert.match(await text(view,'renderSize'),/samples/);
   await session.send('Emulation.setCPUThrottlingRate',{rate:40});
   const slowed=Date.now();
   await until(d,'A slow phone was not given the lighter picture',()=>view.evaluate(()=>localStorage.getItem('konark.v5.light')===null&&/A lighter picture/.test(document.getElementById('notify').textContent)),60000);
   console.log(d.name+': the lighter picture after '+Math.round((Date.now()-slowed)/1000)+' s at forty times slower');
   await session.send('Emulation.setCPUThrottlingRate',{rate:1});
   assert.doesNotMatch(await text(view,'renderSize'),/samples/);
   await d.touch('#pauseGame');await view.waitForSelector('#pauseMenu[open]');
   assert.equal(await text(view,'pictureMode'),'Picture · Light');
   await view.evaluate(()=>{const s=document.getElementById('resolution');s.value='7680';s.dispatchEvent(new Event('change'))});
   assert.match(await text(view,'renderSize'),/Fixed resolution/);
   assert.equal(await view.evaluate(()=>localStorage.getItem('konark.v5.light')),null);
   await d.context.close()
 }
 console.log('odd: a tall window, folding and unfolding, the smallest phone, a slow processor, and the light picture, chosen and forced, passed')
}

if(!live&&(!only||only.includes('arrival'))){
 // Down a slow line the loading screen says how much has arrived, and then
 // what the last wait is for. The game's script is the last file in.
 const context=await browser.newContext(devices.wide),page=await context.newPage();
 page.on('pageerror',e=>errors.push('arrival: '+e.message));
 await page.route(host+'/**',async route=>{
   const file=new URL(route.request().url()).pathname,path=resolve('public'+(file==='/'?'/index.html':file));
   if(file.endsWith('.js'))await new Promise(r=>setTimeout(r,1800));
   return existsSync(path)?route.fulfill({path}):route.fulfill({status:404,body:'Missing'})
 });
 await page.goto(host+'/#play',{waitUntil:'commit',timeout:45000});
 const said=new Set;
 for(const end=Date.now()+60000;Date.now()<end;){
   const frame=page.frames().find(f=>f!==page.mainFrame());
   const now=frame&&await frame.evaluate(()=>{const load=document.getElementById('load'),told=document.getElementById('arrived');return load&&told?{told:told.textContent,over:load.hidden}:null}).catch(()=>null);
   if(now?.told)said.add(now.told);
   if(now?.over)break;
   await page.waitForTimeout(60)
 }
 const shares=[...said].filter(s=>/^\d+%$/.test(s)).map(parseFloat);
 assert.ok(shares.length&&shares.every(n=>n>=0&&n<100),'The loading screen gave no share of what had arrived: '+[...said]);
 assert.ok(said.has('Raising the temple'),'The loading screen did not say what the last wait was for: '+[...said]);
 assert.ok(await page.evaluate(()=>!document.getElementById('load')),'The page that only holds the game shows no loading screen of its own');
 await context.close();
 console.log('arrival: the share that has arrived, then what the last wait is for')
}
if(!only||only.includes('again')){
 // A script that does not arrive is asked for again, at an address of its own.
 const asks=[];
 const d=await open('phone',{},page=>page.route(/\/media\/landfall-[\da-f]+\.js/,route=>{
   asks.push(new URL(route.request().url()).search);
   return asks.length===1?route.abort('connectionreset'):route.fallback()
 }));
 assert.equal(asks[0],'','again: the script is first asked for by its own name');
 assert.match(asks[1]||'',/^\?again=1-/,'again: a script that did not arrive is asked for again at an address of its own');
 assert.equal(asks.length,2,'again: once it has arrived it is not asked for a third time');
 const lost=errors.filter(e=>/Failed to load resource/.test(e));
 assert.equal(lost.length,1,'again: the one failed request is the only complaint: '+errors);
 errors.splice(errors.indexOf(lost[0]),1);
 await d.context.close();
 // One that never arrives is given up after three more tries, and the page says so.
 const context=await browser.newContext(devices.phone),page=await context.newPage();
 page.on('pageerror',e=>errors.push('again: '+e.message));
 let tries=0;
 await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname,path=resolve('public'+(file==='/'?'/index.html':file));
   if(/^\/media\/landfall-[\da-f]+\.js$/.test(file)){tries++;return route.abort('connectionreset')}
   return live?route.continue():existsSync(path)?route.fulfill({path}):route.fulfill({status:404,body:'Missing'})
 });
 await page.goto(host+'/#play',{waitUntil:'domcontentloaded',timeout:45000});
 let told=null;
 for(const end=Date.now()+20000;!told&&Date.now()<end;){
   const frame=page.frames().find(f=>f!==page.mainFrame());
   told=frame&&await frame.evaluate(()=>{const load=document.getElementById('load');return load&&load.dataset.stage==='lost'&&!load.hidden?load.querySelector('span').textContent:null}).catch(()=>null);
   if(!told)await page.waitForTimeout(100)
 }
 assert.equal(told,'The game did not arrive. Reload to try again.','again: a script that never arrives leaves the loading screen saying so');
 assert.equal(tries,4,'again: the script is asked for four times in all');
 await context.close();
 console.log('again: a script that did not arrive is asked for again, and the game starts; one that never arrives ends with a plain message')
}
if(!only||only.includes('pen')){
 // A phone with a pen in it has a fine pointer as well as its glass, and
 // Chrome on Android gives the mouse to any page that asks for it, mouse or
 // no mouse. A game that asked when play began was left holding a mouse that
 // was not there, and put the thumbs away (a Galaxy S23 Ultra, 15 Dec 2026).
 // Chrome on a desk has neither habit, so both are put on here.
 const withPen=page=>page.addInitScript(()=>{
   const real=window.matchMedia.bind(window);
   window.matchMedia=q=>{
     const m=real(q);
     return /any-pointer:\s*fine/.test(q)?new Proxy(m,{get:(t,k)=>k==='matches'?true:typeof t[k]==='function'?t[k].bind(t):t[k]}):m
   };
   let held=null;
   Object.defineProperty(Document.prototype,'pointerLockElement',{configurable:true,get(){return held&&held.ownerDocument===this?held:null}});
   Element.prototype.requestPointerLock=function(){
     window.asked=(window.asked||0)+1;
     return new Promise(done=>setTimeout(()=>{held=this;this.ownerDocument.dispatchEvent(new Event('pointerlockchange'));done()},30))
   };
   Document.prototype.exitPointerLock=function(){if(held){held=null;this.dispatchEvent(new Event('pointerlockchange'))}}
 });
 {
   const d=await open('pen',{},withPen),{page,view,finger}=d;
   const mode=()=>view.evaluate(()=>document.getElementById('voyage').dataset.mouse),asked=()=>view.evaluate(()=>window.asked||0);
   assert.ok(await view.evaluate(()=>matchMedia('(any-pointer: fine)').matches&&matchMedia('(pointer:coarse)').matches),'pen: the phone has both pointers');
   await d.touch('#begin');await stage(d,'sail');
   await until(d,'pen: no sail lever at sea',()=>shown(d,'#sailLever'));
   // Longer than the browser takes to hand the mouse over.
   await page.waitForTimeout(500);
   assert.equal(await asked(),0,'pen: a thumb does not ask for the mouse');
   assert.equal(await mode(),'touch');
   assert.ok(await shown(d,'#stick')&&await shown(d,'#sailLever'),'pen: the thumbs stay on the glass');
   // And they work: the lever lowers the sail.
   await until(d,'pen: the sail never filled',async()=>await sail(d)===100,9000);
   const lever=await d.box('#sailLever'),top=lever.y+lever.w/2,foot=lever.y+lever.h-lever.w/2;
   await finger.down(1,lever.cx,top);await finger.move(1,lever.cx,foot+30,6);
   await until(d,'pen: the lever did not drop the sail',async()=>await sail(d)===0);
   await finger.up(1);
   // A mouse plugged into the same phone takes the picture when it clicks it, and the thumbs make way.
   const spot=await view.evaluate(()=>{
     for(const fy of [.34,.44,.26,.52])for(const fx of [.5,.42,.58,.66]){
       const x=Math.round(innerWidth*fx),y=Math.round(innerHeight*fy);
       if(document.elementFromPoint(x,y)?.id==='sea')return {x,y}
     }
     return null
   });
   assert.ok(spot,'pen: no clear part of the picture to click');
   const glass=await d.point(spot);
   await page.mouse.click(glass.x,glass.y);
   await until(d,'pen: a mouse did not take the picture',async()=>await mode()==='locked');
   assert.equal(await asked(),1,'pen: the mouse is asked for once, by a mouse');
   assert.ok(!await shown(d,'#stick')&&!await shown(d,'#sailLever'),'pen: the thumbs make way for a mouse');
   // A finger on the glass gives the mouse back and brings them out again.
   await finger.tap(spot.x,spot.y);
   await until(d,'pen: a finger did not bring the thumbs back',async()=>await mode()==='touch'&&await shown(d,'#stick')&&await shown(d,'#sailLever'));
   assert.ok(await view.evaluate(()=>!document.pointerLockElement),'pen: a finger gives the mouse back');
   // Ashore the same holds.
   await d.context.close();
   const e=await open('pen',{'konark.v3.checkpoint':ashore},withPen);
   await e.touch('#resumeVoyage');await stage(e,'foot');
   await until(e,'pen: no thumbs ashore',async()=>await shown(e,'#walkZone')&&await shown(e,'#leap')&&await shown(e,'#duck'));
   await e.page.waitForTimeout(500);
   assert.equal(await e.view.evaluate(()=>window.asked||0),0,'pen: nor does a thumb ask for it ashore');
   assert.equal(await e.view.evaluate(()=>document.getElementById('voyage').dataset.mouse),'touch');
   await shot(e,'ashore');
   await e.context.close()
 }
 // A browser that calls the pointer of such a phone fine, and says it is a
 // phone some other way. The shell is put up, and the thumbs with it: the
 // layout follows what the page decided, not the pointer. The picture on its
 // side is 824 wide, more than the narrow window that brings the same layout.
 for(const byName of [false,true]){
   const d=await open('fine',{},byName?page=>page.addInitScript(()=>{
     delete Navigator.prototype.userAgentData;
     Object.defineProperty(Navigator.prototype,'maxTouchPoints',{configurable:true,get:()=>5})
   }):undefined),{page,view}=d,what='pen: a pointer called fine, a phone by '+(byName?'its name':'its own word');
   assert.deepEqual(await view.evaluate(()=>[matchMedia('(pointer:coarse)').matches,innerWidth>800,!!(navigator.userAgentData&&navigator.userAgentData.mobile)]),[false,true,!byName],what);
   assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('shell')&&konarkShell.angle()===90),what+': the shell is up and turned');
   assert.ok(await view.evaluate(()=>document.documentElement.classList.contains('handheld')&&document.getElementById('compact').media==='all'),what+': the game knows it is in the hands');
   await d.touch('#begin');await stage(d,'sail');
   await until(d,what+': no thumbs at sea',async()=>await shown(d,'#stick')&&await shown(d,'#sailLever'));
   assert.ok(!await shown(d,'#keys'),what+': no keyboard hints');
   assert.equal(await view.evaluate(()=>document.getElementById('voyage').dataset.mouse),'touch');
   assert.match(await text(view,'renderSize'),/Fixed resolution/,what+': the highest settings, as at a desk');
   assert.ok(await view.evaluate(()=>['8k','native'].every(v=>[...document.getElementById('resolution').options].some(o=>o.value===v))),what+': and every choice a desk has');
   await shot(d,byName?'fine-by-name':'fine');
   await d.context.close()
 }
 console.log('pen: a phone with a pen keeps its thumbs, lends the picture to a mouse and takes it back, and is known for a phone whatever its pointer is called')
}
assert.deepEqual(errors,[]);
await browser.close();
console.log('Mobile checks passed'+(live?' on the live site':''));
