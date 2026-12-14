// Plays the built game in Chrome and checks the parts of a voyage that the
// helm tests in passage.mjs cannot see: prompts, checkpoints, key changes,
// a controller, the tow and the welcome ashore.
//   node gameplay.mjs [--live] [--headed] [--shots]
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {courses} from './src/courses.js';
const args=process.argv.slice(2),flag=k=>args.includes('--'+k);
const host='https://konark.shibasis.dev',live=flag('live'),shots=flag('shots');
if(shots)mkdirSync('review/gameplay',{recursive:true});
const browser=await chromium.launch({headless:!flag('headed'),args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
const errors=[];
const voyage=(over={})=>({phase:'sail',ship:0,x:72,z:389,yaw:0,run:20,ashore:0,cargo:0,rescued:false,landing:0,spills:0,gift:-30,time:0,stride:0,lastCall:-30,
 found:[false,false,false],order:[],skiff:{x:26,z:330,yaw:1.9,state:'adrift'},parcels:courses[0].parcels.map(([x,z])=>[x,z]),...over});
async function open(store={},pad=false){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 if(!live)await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname;
   return route.fulfill({path:resolve('public'+(file==='/'?'/index.html':file))})
 });
 await page.addInitScript(([store,pad])=>{
   try{
     if(!sessionStorage.getItem('seeded')){
       localStorage.clear();
       for(const [k,v] of Object.entries(store))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));
       sessionStorage.setItem('seeded','1')
     }
   }catch{}
   if(pad){
     // A controller in the standard layout that the test can press.
     const state={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),rumbles:0};
     const device={id:'Test pad',index:0,connected:true,mapping:'standard',timestamp:0,
       get axes(){return state.axes},get buttons(){return state.buttons},
       vibrationActuator:{playEffect(){state.rumbles++;return Promise.resolve('complete')}}};
     navigator.getGamepads=()=>[device];
     window.testPad=state;
     addEventListener('load',()=>dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:device})))
   }
 },[store,pad]);
 await page.goto(host+'/#play',{waitUntil:'domcontentloaded',timeout:45000});
 await page.waitForSelector('#begin',{state:'visible',timeout:45000});
 await page.evaluate(()=>{const s=document.getElementById('resolution');s.value='auto';s.dispatchEvent(new Event('change'))});
 return page
}
const text=(page,id)=>page.evaluate(id=>document.getElementById(id).textContent,id);
const until=async(page,what,test,ms=9000)=>{
 const end=Date.now()+ms;let last='';
 while(Date.now()<end){last=await test();if(last)return last;await page.waitForTimeout(80)}
 assert.fail(what)
};
const says=(page,part,ms)=>until(page,'Never said “'+part+'”: '+JSON.stringify(part),async()=>{const t=await text(page,'notify')+' | '+await text(page,'tipLine');return t.includes(part)&&t},ms);
const action=(page,label,ms)=>until(page,'No prompt “'+label+'”',async()=>(await text(page,'use')).includes(label),ms);
const shot=(page,name)=>shots?page.screenshot({path:'review/gameplay/'+name+'.png'}):null;
try{
 {
   // A first visit has nothing to continue. Keys can be moved and are kept.
   const page=await open();
   assert.equal(await page.isHidden('#resumeVoyage'),true);
   await page.click('#begin');
   await says(page,'Home from');
   await page.keyboard.press('Escape');
   await page.waitForSelector('#pauseMenu[open]');
   assert.equal(await page.isHidden('#checkpoint'),false,'Setting sail should leave a checkpoint');
   await page.click('#controls');
   await page.click('#keyMap [data-action=act]');
   assert.equal(await page.locator('#keyMap [data-action=act] kbd').innerText(),'Press a key');
   await page.keyboard.press('f');
   assert.equal(await page.locator('#keyMap [data-action=act] kbd').innerText(),'F');
   // A key already taken changes places with the one it replaces.
   await page.click('#keyMap [data-action=view]');await page.keyboard.press('r');
   assert.equal(await page.locator('#keyMap [data-action=view] kbd').innerText(),'R');
   assert.equal(await page.locator('#keyMap [data-action=center] kbd').innerText(),'V');
   // Fixed keys are refused, and Esc leaves the row as it was.
   await page.click('#keyMap [data-action=run]');await page.keyboard.press('ArrowUp');
   assert.equal(await page.locator('#keyMap [data-action=run] kbd').innerText(),'Shift');
   await page.click('#keyMap [data-action=run]');await page.keyboard.press('Escape');
   assert.equal(await page.isVisible('#pauseMenu[open]'),true,'Esc while choosing a key should not close the menu');
   assert.match(await text(page,'commands'),/Left click or F to interact/);
   await page.click('#resume');
   await page.waitForTimeout(7200);
   assert.match(await text(page,'keys'),/View\s*R/);
   await page.keyboard.press('e');await page.waitForTimeout(400);
   assert.ok(!(await text(page,'notify')).includes('fleet answers'),'The old key still acts');
   await page.keyboard.press('f');
   await says(page,'The fleet answers');
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('konark.v3.keys')).act),'f');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForSelector('#begin',{state:'visible',timeout:45000});
   assert.equal(await page.isHidden('#resumeVoyage'),false,'A voyage under way should be offered again');
   assert.equal(await page.locator('#use kbd').innerText(),'F');
   await page.keyboard.press('Escape');
   await page.close();console.log('Key changes and the offer to continue passed')
 }
 {
   // Continue beside the skiff: throw a line, then a broken store is ignored.
   const page=await open({'konark.v3.checkpoint':voyage({x:26+13,z:330+9,yaw:.6,cargo:1,found:[true,false,false],order:[0]})});
   assert.equal(await page.isHidden('#resumeVoyage'),false);
   await page.click('#resumeVoyage');
   await says(page,'Back at the last checkpoint');
   await until(page,'The restored tally never showed',async()=>(await text(page,'progressText')).includes('1 / 3 parcels'));
   await action(page,'Throw a line');
   await shot(page,'skiff-adrift');
   await page.keyboard.press('e');
   await says(page,'Line aboard');
   await until(page,'The tow never showed in the tally',async()=>(await text(page,'progressText')).includes('skiff in tow'));
   await page.waitForTimeout(5200);await shot(page,'skiff-in-tow');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('konark.v3.checkpoint')).skiff.state),'tow');
   await page.close();
   const bad=await open({'konark.v3.checkpoint':'{"phase":"sail","ship":99}','konark.v3.keys':'{"act":"<img>","run":7}'});
   await bad.click('#resumeVoyage');await bad.waitForTimeout(300);
   assert.equal(await bad.isHidden('#resumeVoyage'),true,'A checkpoint that cannot be read should be dropped');
   assert.equal(await bad.locator('#use kbd').innerText(),'E');
   await bad.close();console.log('Checkpoint restore, tow and damaged stores passed')
 }
 {
   // Arrive with the skiff, slowly: a clean landing, the fisher home, and
   // his family by the head of the jetty.
   const page=await open({'konark.v3.checkpoint':voyage({x:12,z:141.5,yaw:0,cargo:3,found:[true,true,true],order:[0,1,2],run:70,skiff:{x:13,z:163,yaw:0,state:'tow'}})});
   await page.click('#resumeVoyage');
   await page.keyboard.down('s');
   await action(page,'Tie up');
   await page.waitForTimeout(1500);
   await page.keyboard.up('s');
   await page.keyboard.press('e');
   await says(page,'A clean landing');
   await says(page,'The fisher is home',9000);
   await until(page,'The rescue never showed in the tally',async()=>(await text(page,'progressText')).includes('fisher home'));
   await page.waitForTimeout(900);await shot(page,'ashore');
   await page.keyboard.down('w');await page.keyboard.down('Shift');
   await says(page,'You brought him home',16000);
   await page.keyboard.up('w');await page.keyboard.up('Shift');
   await page.mouse.move(800,450);
   await page.waitForTimeout(700);await shot(page,'family');
   const kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('konark.v3.checkpoint')));
   assert.equal(kept.phase,'foot');assert.equal(kept.rescued,true);assert.equal(kept.landing,2);
   await page.close();console.log('Clean landing, rescue and welcome ashore passed')
 }
 {
   // Run onto the jetty under full sail: a parcel goes over the side.
   const page=await open({'konark.v3.checkpoint':voyage({x:12,z:214,yaw:0,cargo:3,found:[true,true,true],order:[0,1,2],run:60})});
   await page.click('#resumeVoyage');
   await says(page,'went over the side',26000);
   await until(page,'The loss never showed in the tally',async()=>(await text(page,'progressText')).includes('2 / 3 parcels'));
   await shot(page,'spill');
   await page.close();console.log('Hard arrival and spill passed')
 }
 {
   // Set the sail by hand: held down for half a second it comes part of the
   // way in, stays there, and the ship settles at part of her speed.
   const page=await open({'konark.v3.checkpoint':voyage()});
   await page.click('#resumeVoyage');
   await says(page,'Back at the last checkpoint');
   const sail=()=>text(page,'sailText'),knots=async()=>parseFloat(await text(page,'knots'));
   const set=async()=>Number((await sail()).match(/(\d+)%/)?.[1]);
   await until(page,'Full sail never showed',async()=>/sail 100%/i.test(await sail()));
   await page.waitForTimeout(6500);
   const full=await knots();
   await page.keyboard.down('s');await page.waitForTimeout(520);await page.keyboard.up('s');
   await page.waitForTimeout(300);
   const part=await set();
   assert.ok(part>=20&&part<=80,'Half a second of lowering left “'+await sail()+'”');
   await page.waitForTimeout(5500);
   assert.equal(await set(),part,'The sail should stay where it was left');
   const eased=await knots();
   assert.ok(eased>full*.2&&eased<full*.88,'Part sail gave '+eased+' kn of '+full);
   assert.equal(await page.evaluate(()=>parseFloat(document.getElementById('sailSet').style.left)),part);
   await shot(page,'part-sail');
   await page.keyboard.down('w');
   await until(page,'Holding the key should raise full sail',async()=>/sail 100%/i.test(await sail()),5000);
   await page.keyboard.up('w');
   await page.keyboard.down('s');
   await until(page,'Holding the key should lower the sail',async()=>/Sail down/.test(await sail()),5000);
   await page.keyboard.up('s');
   await page.close();console.log('Sail set by hand passed')
 }
 {
   // On foot Space jumps and does not ask the way. With a controller A jumps
   // until something is in reach, and the d-pad asks the way.
   const ashore=voyage({phase:'foot',x:12,z:104,yaw:0,run:40,ashore:30});
   const aloft=page=>page.evaluate(()=>document.getElementById('voyage').classList.contains('aloft'));
   const page=await open({'konark.v3.checkpoint':ashore});
   await page.click('#resumeVoyage');
   await says(page,'Back at the last checkpoint');
   assert.equal(await aloft(page),false);
   await until(page,'The keys shown never turned to those for walking',async()=>/Jump\s*Space/.test(await text(page,'keys')));
   await page.keyboard.press('Space');
   await until(page,'Space should lift the walker',()=>aloft(page),1500);
   await until(page,'The walker should come down again',async()=>!(await aloft(page)),2500);
   assert.ok(!(await text(page,'notify')).includes('Find the keeper'),'A jump should not ask the way');
   await page.keyboard.press('e');
   await says(page,'Find the keeper');
   await page.close();
   const pad=await open({'konark.v3.checkpoint':ashore},true);
   const press=async(i,ms=90)=>{await pad.evaluate(i=>{window.testPad.buttons[i]={pressed:true,value:1}},i);await pad.waitForTimeout(ms);await pad.evaluate(i=>{window.testPad.buttons[i]={pressed:false,value:0}},i);await pad.waitForTimeout(60)};
   await pad.click('#resumeVoyage');
   await says(pad,'Back at the last checkpoint');
   await press(0);
   await until(pad,'A should lift the walker',()=>aloft(pad),1500);
   await until(pad,'The walker should come down again',async()=>!(await aloft(pad)),2500);
   assert.equal(await pad.locator('#use kbd').innerText(),'▲');
   assert.ok(!(await text(pad,'notify')).includes('Find the keeper'),'A jump should not ask the way');
   await press(12);
   await says(pad,'Find the keeper');
   await pad.close();console.log('Jump on foot, by key and by controller, passed')
 }
 {
   // A controller alone: start, steer, pause, move through the menu, resume.
   const page=await open({},true);
   const press=async(i,ms=90)=>{await page.evaluate(i=>{window.testPad.buttons[i]={pressed:true,value:1}},i);await page.waitForTimeout(ms);await page.evaluate(i=>{window.testPad.buttons[i]={pressed:false,value:0}},i);await page.waitForTimeout(60)};
   const course=()=>text(page,'courseName');
   const first=await course();
   await press(15);
   assert.notEqual(await course(),first,'The d-pad should choose another ship');
   await press(14);assert.equal(await course(),first);
   await press(0);
   await says(page,'Home from');
   assert.equal(await page.locator('#use kbd').innerText(),'A');
   await page.waitForTimeout(7000);
   assert.match(await text(page,'keys'),/Steer\s*L/);
   const heading=()=>page.evaluate(()=>parseFloat(document.getElementById('ticks').style.backgroundPosition));
   const before=await heading();
   await page.evaluate(()=>{window.testPad.axes[0]=1});await page.waitForTimeout(1600);
   await page.evaluate(()=>{window.testPad.axes[0]=0});
   assert.ok(Math.abs(await heading()-before)>12,'The left stick should turn the ship');
   await page.evaluate(()=>{window.testPad.buttons[6]={pressed:true,value:1}});
   await until(page,'The left trigger should lower the sail',async()=>/Reefing|Sail down/.test(await text(page,'sailText')));
   await page.evaluate(()=>{window.testPad.buttons[6]={pressed:false,value:0}});
   await press(9);
   await page.waitForSelector('#pauseMenu[open]');
   await press(13);await press(13);
   const focused=()=>page.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
   const one=await focused();await press(13);
   assert.notEqual(await focused(),one,'The d-pad should move through the menu');
   await press(1);
   await page.waitForSelector('#pauseMenu[open]',{state:'detached',timeout:3000}).catch(()=>{});
   assert.equal(await page.evaluate(()=>document.getElementById('pauseMenu').open),false);
   // Touching the keyboard brings the key names back.
   await page.keyboard.press('r');await page.waitForTimeout(300);
   assert.equal(await page.locator('#use kbd').innerText(),'E');
   await page.close();console.log('Controller play and menus passed')
 }
 assert.deepEqual(errors,[]);
 console.log('Gameplay checks passed'+(live?' on the live site':''))
}finally{await browser.close()}
