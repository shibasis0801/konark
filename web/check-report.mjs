import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
const live=process.argv.includes('--live'),host='https://konark.shibasis.dev/';
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
mkdirSync('review',{recursive:true});
try{
 for(const width of [1440,393]){
   const tab=await browser.newPage({viewport:{width,height:width===393?852:964},isMobile:width===393,hasTouch:width===393});
   const errors=[];
   tab.on('pageerror',e=>errors.push(e.message.slice(0,120)));
   tab.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,130))});
   const url=live?host+'benchmark/':pathToFileURL(resolve('Konark-benchmark.html')).href;
   await tab.goto(url,{timeout:30000});
   const buttons=tab.locator('#tabs button');
   assert.equal(await buttons.count(),7);
   const wait=()=>tab.locator('#stage[aria-busy="false"]').waitFor({timeout:19000});
   await wait();
   await tab.screenshot({path:'review/'+(live?'online':'offline')+'-comparison-'+width+'.jpg',quality:94});
   for(let i=0;i<7;i++){
     await buttons.nth(i).click();await wait();
     assert.ok(await tab.evaluate(()=>document.body.scrollWidth<=innerWidth&&['old','new'].every(k=>document.getElementById(k).naturalWidth===1920)));
     assert.equal(await tab.locator('#ref strong a').count(),i<5?1:0);
     assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');
   }
   for(const n of [100,50,0]){
     await tab.locator('[data-set="'+n+'"]').click();
     assert.equal(await tab.locator('#split').inputValue(),String(n))
   }
   await tab.locator('#split').press('ArrowRight');assert.equal(await tab.locator('#split').inputValue(),'1');
   assert.equal(await tab.locator('#table tr').count(),7);
   assert.equal(await tab.locator('#speeds b').count(),3);
   assert.equal(await tab.locator('#route b').count(),3);
   assert.equal(await tab.locator('#paired tr').count(),5);
   assert.match(await tab.locator('#paired').textContent(),/Great hall/);
   assert.match(await tab.locator('#speeds').textContent(),/Temporal 8K · 7680×4320/);
   assert.match(await tab.locator('#temporalSource').textContent(),/\d{4} × \d{4}/);
   assert.match(await tab.locator('#wide').textContent(),/7680×3296/);
   assert.match(await tab.locator('#wideRun').textContent(),/\d{4} × \d{4}/);
   assert.equal(await tab.locator('#wide b').count(),3);
   const portrait=tab.locator('#portrait');
   await portrait.scrollIntoViewIfNeeded();
   await portrait.evaluate(img=>img.decode());
   assert.deepEqual(await portrait.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1400,810]);
   assert.ok(await tab.evaluate(()=>document.body.scrollWidth<=innerWidth));
   assert.match(await tab.locator('#wide').textContent(),/6608×2836/);
   assert.match(await tab.locator('#colour').textContent(),/2,764,800 sampled pixels/);
   const [download]=await Promise.all([tab.waitForEvent('download'),tab.locator('#download').click()]);
   assert.equal(download.suggestedFilename(),'Konark-sailing.json');
   const result=JSON.parse((await import('node:fs')).readFileSync(await download.path(),'utf8'));
   assert.equal(await tab.locator('#slowest').textContent(),Math.max(...result.samples[2].intervalsMs).toFixed(1)+' ms');
   assert.equal(result.wide.version,result.version);
   if(result.panel){
     assert.equal(result.panel.version,result.version);
     assert.equal(result.panel.count,540);
     assert.match(await tab.locator('#panelRun').textContent(),/Hz before loading/);
     assert.match(await tab.locator('#panelRun').textContent(),/\d{4} × \d{3,4}/);
     assert.ok(await tab.locator('#display').isVisible());
     assert.match(await tab.locator('#panelResults').textContent(),/8.33 ms/);
     assert.equal(await tab.locator('#panelResults b').count(),result.panel.fluid?3:2);
     assert.ok(result.panel.within120Hz<=result.panel.count);
   }
   assert.equal(result.paired.length,10);
   for(const row of result.paired){
     assert.deepEqual([row.width,row.height],[7680,4320]);
     assert.deepEqual(row.samples,row.quality==='8k'?[3840,2160]:[7680,4320]);
     assert.equal(row.ms,row.runs.sort((a,b)=>a-b)[1])
   }
   for(const row of result.samples){
     assert.equal(row.intervalsMs.length,360);
     assert.ok(Math.abs(row.fps-360000/row.intervalsMs.reduce((a,b)=>a+b,0))<.01)
   }
   assert.deepEqual(errors,[]);
   console.log(live?'Public':'Offline',width,'All seven comparison views, fourteen images, controls and table passed');
   await tab.close()
 }
}finally{await browser.close()}
