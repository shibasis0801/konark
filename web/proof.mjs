import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
 const page=await browser.newPage({viewport:{width:1488,height:837},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,2400));errors.push(m.text().slice(0,160))}});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128))});
 if(local)await page.route(host+'/**',route=>{
    let f=new URL(route.request().url()).pathname.slice(1);if(!f||f.endsWith('/'))f+='index.html';
    if(!fs.existsSync('public/'+f))return route.fulfill({status:404,body:'Missing'});
    return route.fulfill({path:path.resolve('public',f)})
 });
 const t=Date.now();
 const response=await page.goto(host+'/#landfall',{waitUntil:'domcontentloaded',timeout:75000});
 assert.equal(response.status(),200);
 await page.locator('body.ready').waitFor({state:'attached',timeout:70000});
 console.log(local?'Local web build':'Live HTTPS site','interactive in',Date.now()-t,'ms',await page.title());
 await page.waitForTimeout(550);
 await page.locator('body[data-textures=original]').waitFor({state:'attached',timeout:140000});
 const out=process.argv.includes('--save'),dir=out?'renders':'review';
 fs.mkdirSync(dir,{recursive:true});
 for(const v of process.argv.slice(2).filter(a=>!a.startsWith('--'))){
   const detail=v.startsWith('i-'),paving=v==='paving';
   const call=sel=>page.locator(sel).evaluate(e=>e.click());
   if(v==='lanterns'||v==='wishes')await page.evaluate(k=>location.hash=k,v);
   else if(detail){
     if(!await page.locator('#visits').isVisible())await call('#inspect');
     await page.locator('#visits').selectOption(v.slice(2))
   }else{
     if(await page.locator('#visits').isVisible())await call('#endStudy');
     await call('[data-view='+(paving?'court':v)+']');
     if(paving)await call('#pavement');
   }
   await page.waitForTimeout(460);
   if(!out){
     await page.evaluate(()=>document.body.classList.add('clean'));
     await page.screenshot({path:dir+'/'+v+'.jpg',quality:94});
     await page.evaluate(()=>document.body.classList.remove('clean'));
   }else{
     await call('#camera');
     const capture=page.waitForEvent('download',{timeout:160000});
     await call('#save8k');
     const result=await capture;
     const file=dir+'/'+({escort:'Ship',aerial:'Fleet','i-spoke':'Spoke','i-rim':'Rim','i-horses':'Horses','i-sun':'Surya','i-gate':'Gate','i-doorway':'Doorway'}[v]||v[0].toUpperCase()+v.slice(1))+'.jpg';
     await result.saveAs(path.resolve(file));
     await page.locator('#shooting').waitFor({state:'hidden'});
     console.log(file,(fs.statSync(file).size*1e-6).toFixed(1)+' MB')
   }
   console.log(v,Date.now()-t);
   if(errors.length)break;
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}

