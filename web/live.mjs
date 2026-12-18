// Local-only: play the built game as a visitor would, with the browser's own
// frame clock, and print the frame-rate readout once a second.
//   node live.mjs [--wide] [--seconds=24] [--quality=7680|8k|auto|fluid] [--place=sea|hall|court] [--headed]
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFileSync as read} from 'node:fs';
import {resolve} from 'node:path';
const args=process.argv.slice(2),flag=k=>args.includes('--'+k),value=(k,d)=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const {lite,full}=JSON.parse(read('maps.json'));
const compiled=await build({loader:{'.bin':'binary','.wasm':'binary'},entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,target:'es2020'});
const js='window.SCENE_TEXTURES='+JSON.stringify(lite)+';window.ORIGINAL_TEXTURES='+JSON.stringify(full)+';'+compiled.outputFiles[0].text;
const browser=await chromium.launch({headless:!flag('headed'),args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
try{
 const page=await browser.newPage(flag('wide')?{viewport:{width:3304,height:1418},deviceScaleFactor:2}:{viewport:{width:1920,height:1080}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message.slice(0,500))});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE',m.text().slice(0,500))}});
 const host='https://konark.shibasis.dev';
 await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname;
   if(file.startsWith('/media/landfall-')&&file.endsWith('.js'))return route.fulfill({body:js,contentType:'application/javascript'});
   return route.fulfill({path:resolve('public'+(file==='/'?'/index.html':file))})
 });
 await page.addInitScript(()=>{try{localStorage.setItem('konark.rate','1')}catch{}});
 await page.goto(host+'/',{waitUntil:'domcontentloaded',timeout:45000});
 await page.waitForSelector('#begin',{state:'visible',timeout:45000});
 const quality=value('quality','7680');
 await page.evaluate(q=>{const s=document.getElementById('resolution');if(s.value!==q){s.value=q;s.dispatchEvent(new Event('change'))}},quality);
 const place=value('place','sea');
 if(place==='sea')await page.click('#begin');
 else{
   await page.evaluate(()=>document.getElementById('explore').click());
   if(place!=='hall')await page.evaluate(key=>{const s=document.getElementById('walkTo');s.value=key;s.dispatchEvent(new Event('change'))},place)
 }
 const seconds=+value('seconds',24);
 for(let t=1;t<=seconds;t++){
   await page.waitForTimeout(1000);
   if(place!=='sea'&&t%3===0)await page.mouse.move(600+60*t,500);
   const text=await page.evaluate(()=>document.getElementById('frameRate').textContent+'  |  '+document.getElementById('goal').textContent);
   console.log(String(t).padStart(3),text)
 }
 if(flag('shot'))await page.screenshot({path:'review/fable/live-'+place+'.png'});
 console.log(errors.length?'ERRORS '+errors.length:'no errors')
}finally{await browser.close()}
