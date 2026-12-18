// Play every interaction at the built checkpoints. homecoming.mjs verifies
// the intervening paths using the same collision model as the browser.
import {hands} from './touching.mjs';
import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {navigation} from './src/navigation.js';
import {story,begin} from './src/home.js';
import {allowed} from './src/plan.js';
const host='https://konark.shibasis.dev',args=process.argv.slice(2),live=args.includes('--live');
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const key='konark.v3.checkpoint',errors=[];
mkdirSync('review/waterfront',{recursive:true});
try{
 const phone=args.includes('--phone');
 const page=await browser.newPage(phone?{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1280,height:720}});
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,900))}});
 if(!live)await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname;
   return route.fulfill({path:resolve('public'+(file==='/'?'/index.html':file))})
 });
 let view=page,hand;
 const click=selector=>phone?hand.touch(selector):view.click(selector);
 const shot=async label=>{
   await page.waitForTimeout(1080);
   const state=await view.evaluate(()=>['chapter','goal','progressText','use'].map(id=>document.getElementById(id).textContent).join(' · '));
   console.log(label,state);
   if(!args.includes('--quick'))await page.screenshot({path:'review/waterfront/'+(phone?'phone-':'')+label+'.jpg',quality:94});
   assert.deepEqual(errors,[])
 };
 const load=async(part,x,z,yaw)=>{
   assert(allowed(x,z),'Bad resume '+[x,z]);
   const nav=navigation(()=>{}),g=nav.g;
   Object.assign(g,{phase:part===-1?'flame':part>=10?'lit':'foot',x,z,yaw,run:80,ashore:38});
   if(part>=0)begin(g,part);
   g.crossed=part>=3||part===-1;g.garland=part>=8||part===-1;
   if(!await view.isVisible('#pauseMenu'))await (phone?click('#pauseGame'):page.keyboard.press('Escape'));
   await view.waitForSelector('#pauseMenu[open]');
   await view.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,nav.snapshot()]);
   await click('#checkpoint');
   await view.waitForSelector('#pauseMenu[open]',{state:'hidden'})
 };
 const act=async()=>phone?click('#use'):page.keyboard.press('e');
 const task=async(i,x,z,yaw)=>{
   await load(i,x,z,yaw);await shot(story[i]?.label||'Lamps');
   if(i>=0)assert((await view.innerText('#use')).includes(story[i].verb));
   for(let j=0;j<16;j++){
     if(await view.isVisible('#pulse'))await view.waitForSelector('#pulse.gold',{timeout:2400});
     await act();await page.waitForTimeout(340);
     if((await view.textContent('#goal'))!==story[i]?.goal)break
   }
   const next=i===9?'Light the temple lamps':story[i===-1?10:i+1]?.goal;
   if(next)assert.equal(await view.textContent('#goal'),next)
 };
 await page.goto(host+'/#tapoi',{waitUntil:'domcontentloaded'});
 if(phone){hand=await hands(page);view=hand.view}
 await view.waitForSelector('body.ready',{state:'attached',timeout:60000});
 page.setDefaultTimeout(8000);
 assert.equal(await view.locator('#resolution').inputValue(),'7680');
 assert.match(await view.locator('#renderSize').textContent(),/Fixed resolution/);
 await shot('Arrival');
 await act();await page.waitForTimeout(520);
 assert.equal(await view.textContent('#goal'),story[1].goal);
 await act();await shot('Oars');
 for(let j=0;j<20&&await view.isVisible('#pulse');j++){
   await act();await page.waitForTimeout(385);
   if(j===6)await shot('Bend')
 }
 await view.waitForFunction(()=>document.getElementById('goal').textContent==='Weigh the cargo',null,{timeout:22000});
 await shot('Landing');
 await task(3,-13.73,88.93,-.61);
 await task(4,140.38,-3.65,-.22);
 await task(5,69.54,35.87,-.72);
 await task(6,79,41.83,0);
 await load(7,96.434,1.07,-1.44);await shot('Pillar');
 await task(7,89.76,.41,-1.424);
 await load(8,86.58,6.18,-1.307);await shot('Lion');
 await task(8,56.85,1.05,-1.58);
 await task(9,-9.52,.52,-1.81);
 await task(-1,12,19.27,0);
 assert(await view.isHidden('#victory'));
 await task(10,-18.71,73.12,.612);
 await task(11,12,103.9,Math.PI);
 await view.waitForSelector('#voyage.offering');await shot('Offering');
 await page.waitForTimeout(6500);await shot('Tide');
 await view.waitForSelector('#victory',{timeout:22000});
 await shot('Home');await click('#wander');
 assert.equal(await view.isVisible('#victory'),false);
 assert.deepEqual(errors,[]);
 console.log('One voyage through the harbour, temple, offering and departure.')
}finally{await browser.close()}
