// Browser input regressions. The default test uses a real window for
// pointer lock. --drag exercises the fallback in a headless browser.
import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const flag=name=>process.argv.includes('--'+name);
const drag=flag('drag'),live=flag('live'),offline=flag('offline');
const host='https://konark.shibasis.dev';
const browser=await chromium.launch({headless:drag,channel:'chrome',args:['--window-size=1330,896',...(process.platform==='darwin'?['--use-angle=metal']:[])]});
try{
 const page=await browser.newPage({viewport:null});
 await page.bringToFront();
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 if(!live&&!offline)await page.route(host+'/**',r=>{
   const path=new URL(r.request().url()).pathname;
   return r.fulfill({path:resolve('public'+(path==='/'?'/index.html':path))})
 });
 if(offline)await page.context().setOffline(true);
 await page.goto(offline?pathToFileURL(resolve('Konark.html')).href:host+'/',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('body.ready').waitFor({state:'attached',timeout:60000});
 page.setDefaultTimeout(4000);
 const wait=ms=>page.waitForTimeout(ms),click=id=>page.locator('#'+id).click();
 const press=k=>page.keyboard.press(k);
 const lock=async value=>page.waitForFunction(value=>(document.pointerLockElement===document.querySelector('#sea'))===value&&
    (document.querySelector('#voyage').dataset.mouse==='locked')===value,value);
 const pin=async()=>{
   await wait(90);
   const xy=await page.locator('#targets .pin').first().evaluate(el=>el.hidden?null:el.style.transform.match(/-?\d+(?=px)/g).map(Number));
   assert.ok(xy,'Expected the active marker inside the view');return xy
 };
 const shot=async title=>{
   mkdirSync('review',{recursive:true});
   await page.screenshot({path:'review/controls-'+(live?'live-':'')+(drag?'drag-':'')+title+'.jpg',quality:88})
 };
 const rightUp=async()=>{
    await page.mouse.move(460,340);
    await press('r');
    const start=await pin();
    if(drag)await page.mouse.down();
    await page.mouse.move(542,292);
    if(drag)await page.mouse.up();
    const after=await pin();
    console.log('Marker after looking right and up',start,after);
    assert.ok(after[0]<start[0]-32&&after[1]>start[1]+12,'Reversed or missing mouse axis');
    return [start,after]
 };
 await lock(false);await click('gameSound');
 if(drag){
   await click('pauseGame');
   const raw=page.locator('#rawMouse');
   assert.equal(await raw.isChecked(),true);
   await raw.uncheck();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('konark.mouse.v1')).raw),false);
   await raw.check();
   await page.locator('#captureMouse').uncheck();
   assert.equal(await raw.isDisabled(),true);
   await click('resume')
 }
 await click('begin');await page.waitForTimeout(1750);await lock(!drag);
 console.log('Started',drag?'drag mode':'captured mouse',await page.evaluate(()=>[innerWidth,innerHeight]));
 await shot('helm');
 const [start,after]=await rightUp();
 await wait(1750);
 const held=await pin();
 assert.ok(Math.abs(held[0]-after[0])<20,'Unrequested recentering');
 await press('r');assert.ok(Math.abs((await pin())[0]-start[0])<20);
 await press('v');await rightUp();await press('r');
 if(!drag){
    await page.mouse.down();await page.mouse.up();
    await page.waitForFunction(()=>document.getElementById('notify').textContent==='The fleet answers');
    await page.evaluate(()=>document.exitPointerLock())
 }else await press('Escape');
 await page.locator('#pauseMenu[open]').waitFor();await lock(false);
 await page.locator('#invertY').check();await page.locator('#sensitivity').focus();await press('ArrowRight');
 assert.equal(await page.locator('#speedValue').textContent(),'105%');
 await shot('pause');await click('resume');await lock(!drag);
 await page.mouse.move(450,345);await press('r');
 const front=await pin();
 if(drag)await page.mouse.down();
 await page.mouse.move(450,310);
 if(drag)await page.mouse.up();
 assert.ok((await pin())[1]<front[1]-16,'Invert Y did not change the pitch direction');
 await press('r');if(drag)await page.mouse.down();
 await page.mouse.move(505,310);if(drag)await page.mouse.up();
 const before=await pin();
 await page.mouse.down({button:'right'});await wait(210);
 const close=await pin();
 await shot('focus');await page.mouse.up({button:'right'});await wait(230);
 const back=await pin();
 assert.ok(close[0]<before[0]-25&&Math.abs(back[0]-before[0])<14,'Hold right click should zoom only until release');
 await press('Escape');await page.locator('#pauseMenu[open]').waitFor();await lock(false);
 await click('gallery');await lock(false);await click('returnGame');await lock(!drag);
 await press('p');await lock(false);await click('reset');await lock(false);
 await page.locator('#voyage[data-stage=ready]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('Passed steering and bow camera axes, recenter, hold, resume, invert, sensitivity, gallery and reset.')
}finally{await browser.close()}
