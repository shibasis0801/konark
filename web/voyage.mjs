import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {hands} from './touching.mjs';
const url='https://konark.shibasis.dev/';
const browser=await chromium.launch({headless:true,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'],...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,530))});
 await page.route(url+'**',route=>{
   const f=new URL(route.request().url()).pathname.slice(1)||'index.html';
   return fs.existsSync('public/'+f)?route.fulfill({path:path.resolve('public',f)}):route.abort()
 });
 const start=Date.now();
 await page.goto(url);
 // A phone held upright is given the game in a frame turned on its side.
 const {view,touch}=await hands(page);
 await view.waitForSelector('body.ready',{state:'attached',timeout:45000});
 assert.deepEqual(await view.evaluate(()=>[innerWidth,innerHeight]),[852,393]);
 console.log('Phone ready in',Date.now()-start,'ms');
 await touch('#openGallery');
 await touch('#play');
 const slider=view.locator('#progress');
 const before=+await slider.inputValue();
 await page.waitForTimeout(1400);assert.ok(+await slider.inputValue()>before);
 await touch('#play');
 fs.mkdirSync('review',{recursive:true});
 await page.screenshot({path:'review/narrow.jpg',quality:89});
 await page.emulateMedia({reducedMotion:'reduce'});
 await touch('[data-view=deck]');
 const names=['Bali','Champa','Malay Peninsula','Java','Sumatra','Sri Lanka','Nicobars'];
 for(let i=0;i<names.length;i++){
    await touch('#fleet');await touch(view.locator('#ships button').nth(i));
    assert.equal(await view.locator('#origin b').innerText(),names[i]);
    await page.waitForTimeout(110);
 }
 console.log('Autoplay, touch controls and all seven deck views passed.');
 await slider.evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}))});
 await page.waitForTimeout(190);
 await page.screenshot({path:'review/horizon.jpg',quality:87});
 await slider.evaluate(e=>{e.value='10000';e.dispatchEvent(new Event('input',{bubbles:true}))});
 await touch('[data-view=court]');await touch('#pavement');
 await page.waitForTimeout(360);
 await page.screenshot({path:'review/walk.jpg',quality:87});
 assert.deepEqual(errors,[]);console.log('Voyage endpoints and paving view passed.');
}finally{await browser.close()}

