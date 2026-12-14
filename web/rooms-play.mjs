import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {hands} from './touching.mjs';
import {pathToFileURL} from 'node:url';
const host='https://konark.shibasis.dev',local=!process.argv.includes('--live');
const gpu=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'];
if(!local&&process.argv.includes('--fresh-dns')){
 const dns=await import('node:dns/promises');
 const name=new URL(host).hostname;
 const [ip]=await dns.resolve4(name);console.log('Browser using fresh A record for',name);
 gpu.push('--host-resolver-rules=MAP '+name+' '+ip);
}
const browser=await chromium.launch({headless:true,args:gpu,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const narrow=process.argv.includes('--phone'),offline=process.argv.includes('--offline'),clock=process.argv.includes('--pace');
 const ultra=process.argv.includes('--8k'),dir=process.argv.includes('--direct');
 fs.mkdirSync('review',{recursive:true});
 // A phone is given the game in a frame the page keeps on its side.
 let view;
 const page=view=await browser.newPage(clock?{viewport:{width:1920,height:1080}}:narrow?{viewport:{width:393,height:852},hasTouch:true,isMobile:true}:{viewport:{width:1224,height:705}});
 page.setDefaultTimeout(16000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,2400));errors.push(m.text().slice(0,160))}});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128))});
 await page.addInitScript(()=>{
    window.tones=0;
    const orig=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(...args){window.tones++;return orig.apply(this,args)}
 });
 if(offline)await page.context().setOffline(true);
 if(local&&!offline)await page.route(host+'/**',route=>{
    let f=new URL(route.request().url()).pathname.slice(1);if(!f||f.endsWith('/'))f+='index.html';
    if(!fs.existsSync('public/'+f))return route.fulfill({status:404,body:'Missing'});
    return route.fulfill({path:path.resolve('public',f)})
 });
 const t=Date.now();
 const keys=process.argv.filter(k=>k.startsWith('--at=')).map(k=>k.slice(5));
 const take=async key=>{
   await page.waitForTimeout(local?1020:1450);
   const goal=await view.locator('#goal').textContent();
   console.log('At',key,goal,await view.evaluate(()=>[window.innerWidth,document.querySelector('canvas').width,document.querySelector('#voyage').dataset.stage]));
   if(clock){
     await view.waitForFunction(()=>document.body.dataset.textures==='original',null,{timeout:60000});
     const stats=await view.evaluate(()=>new Promise(ok=>{
       const start=performance.now(),ticks=[];
       const tracker=new MutationObserver(()=>{
         const t=performance.now();if(t<start+700)return;
         ticks.push(t);
         if(ticks.length<151)return;
         tracker.disconnect();
         const d=ticks.slice(1).map((t,i)=>t-ticks[i]).sort((a,b)=>a-b);
         const c=document.getElementById('sea');
         ok({fps:+(150000/(ticks.at(-1)-ticks[0])).toFixed(1),p95:+d[142].toFixed(1),size:[c.width,c.height],samples:document.getElementById("renderSize").textContent})
       });
       tracker.observe(document.getElementById('use'),{attributes:true,attributeFilter:['hidden']});
       setTimeout(()=>{tracker.disconnect();ok(null)},16000)
     }));
     assert(stats);assert.deepEqual(stats.size,[7680,4320]);console.log('150 frames',stats)
   }
   await page.screenshot({path:'review/interior-'+(narrow?'phone-':'')+key+'.jpg',quality:94,timeout:15000});
   assert.equal(await view.locator('#voyage').getAttribute('data-stage'),'lit');
   assert(!errors.length);
   if(ultra){
     await page.keyboard.press('p');
     const [download]=await Promise.all([page.waitForEvent('download',{timeout:110000}),view.locator('#gameCapture').click()]);
     await download.saveAs('review/Konark-'+key+'-8K.jpg');
     assert.equal(await download.failure(),null);
     await view.locator('#resume').click()
   }
 };
 const url=offline?pathToFileURL(path.resolve('Konark.html')).href:host+'/';
 await page.goto(url+(dir?'#'+(keys[0]||'hall'):''),{waitUntil:'domcontentloaded',timeout:75000});
 if(narrow)view=(await hands(page)).view;
 await view.locator('body.ready').waitFor({state:'attached',timeout:70000});
 assert.equal(await view.locator('#resolution').inputValue(),narrow?'auto':'8k');
 console.log('ready',Date.now()-t);
 if(!dir){
   await page.screenshot({path:'review/interior-'+(narrow?'phone-':'')+'title.jpg',quality:90});
   await view.locator('#explore').click()
 }
 if(!keys.length||keys.includes('hall'))await take('hall');
 for(const key of keys.length?keys:['sanctum','dance-hall','mayadevi','vaishnava','village','boat-shed']){
   if(key==='hall')continue;
   await view.evaluate(k=>location.hash=k,key);
   await take(key)
 }
 if(process.argv.includes('--actions')){
    const travel=async k=>{
       await page.keyboard.press('p');
       await view.locator('#walkTo').selectOption(k);
       await page.waitForTimeout(780)
    };
    await travel('hall');
    assert.equal(await view.locator('#goal').textContent(),'Jagamohana');
    await page.keyboard.down('a');
    await view.locator('#use').waitFor({state:'visible',timeout:2800});
    await page.keyboard.up('a');
    assert.match(await view.locator('#use').textContent(),/Ring bell/);
    const before=await view.evaluate(()=>window.tones);
    await page.keyboard.press('e');await page.waitForTimeout(135);
    assert((await view.evaluate(()=>window.tones))>=before+18);
    await travel('sanctum');
    await page.keyboard.down('s');
    await view.waitForFunction(()=>document.querySelector('#goal').textContent==='Sanctum passage');
    await page.keyboard.up('s');
    await travel('dance-hall');
    await page.keyboard.down('w');
    await page.waitForTimeout(2220);await page.keyboard.up('w');
    await page.keyboard.down('a');await page.waitForTimeout(1210);await page.keyboard.up('a');
    await page.keyboard.down('ArrowLeft');await page.waitForTimeout(575);await page.keyboard.up('ArrowLeft');
    await page.screenshot({path:'review/inside-drum.jpg'});
    assert.match(await view.locator('#use').textContent(),/Play drum/);
    const count=await view.evaluate(()=>window.tones);
    await view.locator('#use').click();await page.waitForTimeout(111);
    assert((await view.evaluate(()=>window.tones))>=count+8);
    await page.keyboard.press('p');await view.locator('#reset').click();
    await view.locator('#begin').waitFor({state:'visible'});await view.locator('#begin').click();
    await view.locator('#voyage[data-stage=sail]').waitFor({state:'attached'});
    console.log('Pause travel, bell, west passage, drum, return to ship and sailing passed')
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
