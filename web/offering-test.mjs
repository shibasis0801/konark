import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const live=process.argv.includes('--live'),host='https://konark.shibasis.dev';
const out='review/trade/'+(live?'live':'local');mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu']});
try{
 const p=await b.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))});
 if(!live)await p.route(host+'/**',r=>r.fulfill({path:resolve('public'+new URL(r.request().url()).pathname.replace(/^\/$/,'/index.html'))}));
 await p.goto(host+'/#market',{waitUntil:'domcontentloaded',timeout:90000});
 await p.waitForSelector('body.ready',{state:'attached',timeout:75000});
 const shot=async n=>{await p.waitForTimeout(560);await p.screenshot({path:out+'/'+n+'.jpg',quality:94})};
 const wait=async text=>p.waitForFunction(t=>!document.querySelector('#use').hidden&&document.querySelector('#use').textContent.includes(t),text,{timeout:4000});
 await wait('Take carved elephant');await shot('market');
 await p.keyboard.press('e');await shot('carry');
 assert.match(await p.locator('#progressText').textContent(),/Gift/);
 await p.keyboard.press('p');await p.selectOption('#walkTo','hall');
 await p.waitForSelector('#pauseMenu',{state:'hidden'});await shot('hall');
 await p.keyboard.down('w');try{await wait('Offer the elephant')}finally{await p.keyboard.up('w')}
 await p.keyboard.press('e');await p.waitForTimeout(520);await shot('offering');
 assert.match(await p.locator('#notify').textContent(),/safe return/);
 assert.doesNotMatch(await p.locator('#progressText').textContent(),/Gift/);
 await p.keyboard.press('p');await p.selectOption('#walkTo','market');await shot('returned');
 assert.equal(await p.locator('#use').isVisible(),false);assert.deepEqual(errors,[]);
 console.log('Collected, carried, travelled, offered, checked single-use state and playback.');
}finally{await b.close()}
