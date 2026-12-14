import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const offline=process.argv.includes('--offline');
const host='https://konark.shibasis.dev',local=process.argv.includes('--local');
if(local)fs.mkdirSync('review',{recursive:true});
const gpu=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'];
if(!local&&process.argv.includes('--fresh-dns')){
 const dns=await import('node:dns/promises');
 const name=new URL(host).hostname;
 const [ip]=await dns.resolve4(name);console.log('Browser using fresh A record for',name);
 gpu.push('--host-resolver-rules=MAP '+name+' '+ip);
}
const browser=await chromium.launch({headless:true,args:gpu,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128))});
 if(local)await page.route(host+'/**',route=>{
    let f=new URL(route.request().url()).pathname.slice(1);if(!f||f.endsWith('/'))f+='index.html';
    if(!fs.existsSync('public/'+f))return route.fulfill({status:404,body:'Missing'});
    return route.fulfill({path:path.resolve('public',f)})
 });
 const t=Date.now();
 if(offline)await page.context().setOffline(true);
 const response=await page.goto(offline?pathToFileURL(path.resolve('Konark.html')).href:host+'/',{waitUntil:'domcontentloaded',timeout:75000});
 assert.equal(response.status(),200);
 await page.locator('body.ready').waitFor({state:'attached',timeout:70000});
 console.log(offline?'Offline copy':local?'Local web build':'Live HTTPS site','interactive in',Date.now()-t,'ms',await page.title());
 await page.waitForTimeout(550);
 if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE,quality:89});
 const click=sel=>page.locator(sel).click();
 await click('#openGallery');await click('#fleet');await page.locator('#ships button').nth(1).click();assert.equal(await page.locator('#origin b').innerText(),'Champa');
 await click('[data-view=deck]');await click('[data-view=court]');await click('#pavement');await click('#inspect');
 await page.waitForTimeout(450);await page.mouse.click(544,508);const name=await page.locator('#subject').textContent();
 console.log('Inspected',name);assert.match(name,/Slab/);
 await page.locator('body[data-textures]').waitFor({state:'attached',timeout:150000});
 console.log('Texture status',await page.locator('body').getAttribute('data-textures'),Date.now()-t,'ms');assert.equal(await page.locator('body').getAttribute('data-textures'),'original');
 await page.locator('#visits').selectOption('sun');await click('#compare');
 await page.locator('#sourcePhoto').evaluate(i=>i.decode());assert.equal(await page.locator('#sourcePhoto').evaluate(i=>i.naturalWidth),1600);await click('#closePhoto');
 await page.locator('#visits').selectOption('doorway');await click('#compare');
 await page.locator('#sourcePhoto').evaluate(i=>i.decode());assert.equal(await page.locator('#sourcePhoto').evaluate(i=>i.naturalHeight),4096);await click('#closePhoto');
 await page.locator('#visits').selectOption('spoke');await click('#compare');await page.locator('#sourcePhoto').evaluate(i=>i.decode());await click('#closePhoto');
 await click('#lens');await page.locator('#still').waitFor({state:'visible',timeout:60000});assert.deepEqual(await page.locator('#still').evaluate(c=>[c.width,c.height]),[7680,4320]);
 await page.mouse.move(527,322);await page.locator('#loupe').waitFor({state:'visible',timeout:6000});
 await click('#endStudy');await click('#book');assert.equal(await page.locator('#stills a').count(),16);
 console.log('8K lens, embedded source and still links passed.');
 await click('#notes a[href="#first-sight"]');
 await page.locator('[data-view="deck"][aria-pressed="true"]').waitFor({timeout:5000});
 await page.waitForTimeout(300);assert.equal(await page.locator('#progress').inputValue(),'300');
 if(local)await page.screenshot({path:'review/first-sight.jpg',quality:93});
 for(const name of ['fleet','temple','wheel','horses','surya','spoke','rim','doorway','gate','paving']){
   await page.evaluate(key=>{location.hash=key},name);
   if(name==='paving')await page.locator('#pavement[aria-pressed="true"]').waitFor({timeout:5000});
   else if(name==='temple'||name==='fleet')await page.locator('[data-view="'+(name==='fleet'?'aerial':name)+'"][aria-pressed="true"]').waitFor({timeout:5000});
   else await page.waitForFunction(key=>document.getElementById('visits').value===key,name==='surya'?'sun':name,{timeout:5000});
   if(local&&['rim','paving','surya'].includes(name)){
     await page.waitForTimeout(200);
     await page.screenshot({path:'review/link-'+name+'.jpg',quality:93})
   }
 }
 console.log('Voyage, terrace and detail links passed.');
 await page.goto(offline?pathToFileURL(path.resolve('Photo-index.html')).href:host+'/references/');assert.equal(await page.locator('#total').innerText(),'2,225 files');
 await page.locator('nav button[data-category=selected]').click();assert.equal(await page.locator('#files a').count(),14);
 assert.deepEqual(errors,[]);console.log('Photographic index and interaction checks passed.');
}finally{await browser.close()}

