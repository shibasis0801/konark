// Test actual pause behaviour, source links, focus, touch and controller access.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {hands} from './touching.mjs';
const live=process.argv.includes('--live'),host='https://konark.shibasis.dev';
const out='review/trade/'+(live?'live':'local');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
try{
 for(const phone of [false,true]){
   const page=await browser.newPage(phone?{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1336,height:821}});
   try{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>console.warn('Request failed',r.url().slice(0,135),r.failure()?.errorText));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))});
    if(!live)await page.route(host+'/**',r=>{
      const path=resolve('public'+new URL(r.request().url()).pathname.replace(/^\/$/,'/index.html'));
      return existsSync(path)?r.fulfill({path}):r.fulfill({status:404})
    });
    if(!phone)await page.addInitScript(()=>{
      const pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),connected:true,mapping:'standard'};
      window.testController=pad;navigator.getGamepads=()=>[pad];
      addEventListener('load',()=>dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:pad})))
    });
    await page.goto(host+'/#play',{waitUntil:'domcontentloaded',timeout:90000});
    const hand=phone?await hands(page):null,view=hand?.view||page,name=phone?'phone':'desktop';
    const click=async s=>hand?hand.touch(s):view.locator(s).click();
    const snap=s=>page.screenshot({path:out+'/'+name+'-'+s+'.jpg',quality:91,scale:'css'});
    const wait=async s=>view.locator(s).waitFor({state:'visible',timeout:70000});
    try{await wait('#begin')}catch(error){
      console.error(name,errors,await view.locator('body').innerText().then(t=>t.slice(0,480)));
      await snap('load-error');throw error
    }
    console.log(name,'default',await view.locator('#resolution').inputValue());
    await click('#begin');await wait('#voyage[data-stage="sail"]');await page.waitForTimeout(670);
    // A captured mouse replaces the desktop pause button with the Escape hint.
    if(phone)await wait('#pauseGame');
    if(!phone)await page.keyboard.press('Escape');else await click('#pauseGame');
    await wait('#pauseMenu[open]');await snap('pause');await click('#credits');await wait('#gameCredits[open]');
    await snap('credits');
    const check=await view.evaluate(()=>{
      const area=document.getElementById('creditRoll'),links=Array.from(area.querySelectorAll('a'));
      return [area.getBoundingClientRect().top>=document.getElementById('creditHeading').getBoundingClientRect().bottom,
       area.scrollWidth<=area.clientWidth,links.every(a=>a.href.startsWith('https://')&&a.target==='_blank'&&a.rel.includes('noopener')),
       new Set(links.filter(a=>a.href.startsWith('https://polyhaven.com/a/')).map(a=>a.href)).size]
    });
    assert.deepEqual(check,[true,true,true,60]);
    for(const clip of [570665,570666]){
      assert.equal(await view.locator('#creditRoll a[href="https://freesound.org/people/pbimal/sounds/'+clip+'/"]').count(),1)
    }
    const start=await view.locator('#progressText').textContent();
    for(let i of [1,2,3,4,0]){
       await click('#creditNav button:nth-child('+(i+1)+')');
       await wait('#roll'+i);assert.equal(await view.locator('#creditRoll section:visible').count(),1);
       if(i===1)await snap('world')
    }
    if(phone){
       const q=await hand.box('#creditRoll');
       await hand.finger.down(7,q.cx,q.y+q.h*.89);await hand.finger.move(7,q.cx,q.y+q.h*.19,9);await hand.finger.up(7);
       await page.waitForTimeout(280);assert.ok(await view.locator('#creditRoll').evaluate(e=>e.scrollTop>0));
       await click('#backCredits')
    }else{
       await page.keyboard.press('Escape');await wait('#pauseMenu[open]');
       assert.equal(await view.evaluate(()=>document.activeElement.id),'credits');
       await click('#credits');
       const press=async n=>{for(let b of [true,false]){await page.evaluate(([i,on])=>window.testController.buttons[i].pressed=on,[n,b]);await page.waitForTimeout(132)}};
       await press(15);await wait('#roll1');await press(13);
       assert.ok(await view.locator('#creditRoll').evaluate(e=>e.scrollTop>0));
       await press(1)
    }
    await view.locator('#gameCredits').waitFor({state:'hidden'});await wait('#pauseMenu[open]');
    assert.equal(await view.locator('#progressText').textContent(),start);
    await click('#resume');await view.locator('#pauseMenu').waitFor({state:'hidden'});
    console.log(name,'credits, sections, scrolling, pause and resume passed');
    assert.deepEqual(errors,[])
   }finally{await page.close()}
 }
}finally{await browser.close()}
