import {output8k} from './src/output.js';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {hands} from './touching.mjs';
const host='https://konark.shibasis.dev',local=!process.argv.includes('--live');
const gpu=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'];
if(!local&&process.argv.includes('--fresh-dns')){
 const dns=await import('node:dns/promises');
 const name=new URL(host).hostname;
 const [ip]=await dns.resolve4(name);console.log('Browser using fresh A record for',name);
 gpu.push('--host-resolver-rules=MAP '+name+' '+ip);
}
// Run on the primary screen without a simulated viewport. Record the
// browser cadence before loading the GPU, then measure rendered updates.
const panel=process.argv.includes('--panel');
if(process.argv.includes('--uncapped'))gpu.push('--disable-frame-rate-limit','--disable-gpu-vsync');
if(panel)gpu.push('--window-position=0,25','--window-size=3352,1530','--mute-audio');
const browser=await chromium.launch({headless:!panel,args:gpu,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const loading=process.argv.includes('--stream');
 const sample=process.argv.includes('--sample'),wide=process.argv.includes('--wide'),retina=wide||process.argv.includes('--retina');
 const narrow=process.argv.includes('--phone'),max=sample||process.argv.includes('--max'),pace=loading||sample||process.argv.includes('--pace');
 const page=await browser.newPage(panel?{viewport:null}:narrow?{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2}:retina?{viewport:wide?{width:3304,height:1418}:{width:1920,height:1080},deviceScaleFactor:2}:{viewport:max&&!sample?{width:1280,height:720}:pace?{width:1920,height:1080}:{width:1360,height:795}});
 page.setDefaultTimeout(16000);
 const errors=[];
 const fallback=process.argv.includes('--fallback');
 if(process.argv.includes('--simd')&&!fallback){
   await page.addInitScript(size=>{
     window.Worker=class extends Worker{
       constructor(...args){
         super(...args);
         this.addEventListener('message',({data})=>{
           if(data instanceof Uint8Array&&data.byteLength===size)
             window.restored=crypto.subtle.digest('SHA-256',data).then(bytes=>
               Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join(''))
         })
       }
     }
   },fs.statSync('src/field.bin').size)
 }
 if(fallback)await page.addInitScript(()=>{
   for(const key of ['WebAssembly','Worker'])Object.defineProperty(window,key,{value:undefined});
   const gl=WebGL2RenderingContext.prototype,get=gl.getExtension;
   gl.getExtension=function(name){return name==='WEBGL_multi_draw'?null:get.call(this,name)}
 });
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|GL_OUT_OF_MEMORY|WebGL: too many errors/.test(m.text())){console.error(m.text().slice(0,2400));errors.push(m.text().slice(0,160))}});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128))});
 if(local)await page.route(host+'/**',route=>{
    let f=new URL(route.request().url()).pathname.slice(1);if(!f||f.endsWith('/'))f+='index.html';
    if(!fs.existsSync('public/'+f))return route.fulfill({status:404,body:'Missing'});
    return route.fulfill({path:path.resolve('public',f)})
 });
 const screen=panel?await page.evaluate(async()=>{
   const stamps=[];
   for(let i=0;i<=90;i++)stamps.push(await new Promise(resolve=>requestAnimationFrame(resolve)));
   const gaps=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b);
   return {width:window.screen.width,height:window.screen.height,screenX,screenY,devicePixelRatio,
     browserHz:Math.round(1000/gaps[45]),viewport:[innerWidth,innerHeight]}
 }):null;
 if(panel)console.log('Primary display',screen);
 const t=Date.now();
 const response=await page.goto(host+'/',{waitUntil:'domcontentloaded',timeout:75000});
 assert.equal(response.status(),200);
 // A phone is given the game in a frame, turned on its side while the phone is upright.
 const hand=narrow?await hands(page):null,view=hand?hand.view:page;
 await view.locator('body.ready').waitFor({state:'attached',timeout:70000});
 console.log(local?'Local web build':'Live HTTPS site','interactive in',Date.now()-t,'ms',await page.title());

 // The game's own window: on a phone, the picture on its side in the shell's frame.
 const [width,height]=await view.evaluate(()=>[innerWidth,innerHeight]),{x,y}=output8k(width,height);
 // The highest settings are the default on every device, a phone too.
 assert.equal(await view.locator('#resolution').inputValue(),'7680');
 assert.match(await view.locator('#renderSize').textContent(),/Fixed resolution/);
 {
   const actual=await view.locator('#sea').evaluate(c=>{
     const gl=c.getContext('webgl2');return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.isContextLost()]
   });
   assert.deepEqual(actual,[x,y,false]);console.log('Default 8K drawing buffer',x,y)
 }
 const label=(local?'':'published-')+(narrow?'touch':'play');
 const features=await view.evaluate(()=>['simd','ocean-tiles','relief-worker'].map(k=>performance.getEntriesByName('konark-'+k).length>0));
 if(fallback||process.argv.includes('--simd'))assert.deepEqual(features,Array(3).fill(!fallback));
 console.log('SIMD, ocean tiles, relief worker',features,await view.locator('script[src*="landfall-"]').getAttribute('src'));
 if(process.argv.includes('--simd')&&!fallback){
    const expected=createHash('sha256').update(fs.readFileSync('src/field.bin')).digest('hex');
    assert.equal(await view.evaluate(()=>window.restored),expected,'stone relief mismatch');
    console.log('Relief SHA-256 matches the source')
 }
 const ss=async name=>{
    await page.waitForTimeout(345);
    const stamp=await view.evaluate(()=>[document.getElementById('timeScore').textContent,document.getElementById('progressText').textContent,document.getElementById('use').textContent]);
    console.log(name,Date.now()-t,...stamp);
    fs.mkdirSync('review',{recursive:true});
    await page.screenshot({path:'review/'+label+'-'+name+'.jpg',quality:92})
 };
 const click=selector=>narrow?hand.touch(selector):view.locator(selector).click();
 const pauseGame=()=>narrow?click('#pauseGame'):page.keyboard.press('Escape');
 const toggleView=()=>narrow?click('#switchEye'):page.keyboard.press('v');
 const stage=key=>view.locator('#voyage[data-stage="'+key+'"]').waitFor();
 const near=(m,limit=87000)=>view.waitForFunction(m=>parseInt(document.getElementById('progressText').textContent,10)<=m,m,{timeout:limit});
 const wait=(f,time=90000)=>view.waitForFunction(f,undefined,{timeout:time});
 const press=k=>page.keyboard.press(k);
 const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
 await view.evaluate(()=>{
    const frames=window.tracked=[];
    let prev=performance.now();
    const frame=now=>{if(now>prev)frames.push(now-prev);prev=now;requestAnimationFrame(frame)};
    requestAnimationFrame(frame)
 });
 // The wind indicator advances once per rendered game frame.
 const measure=(count,warmup=0)=>view.evaluate(([count,warmup,sample,retina])=>new Promise((resolve,reject)=>{
   const t=[],sizes=[],starts=[],sampling=[],c=document.getElementById('sea');
   const obs=new MutationObserver(()=>{
     t.push(performance.now());
     const dims=c.width+'×'+c.height;
     if(dims!==sizes.at(-1)){sizes.push(dims);starts.push(t.length-1)}
     const current=document.getElementById('renderSize').textContent;
     if(sampling.at(-1)!==current)sampling.push(current)
     if(t.length<count+1+warmup)return;
     t.splice(0,warmup);
     obs.disconnect();clearTimeout(limit);
     const ms=t.slice(1).map((at,i)=>at-t[i]).sort((a,b)=>a-b);
     resolve({sampling,p99Ms:ms[Math.ceil(count*.99)-1],...(retina||sample?{within120Hz:ms.filter(dt=>dt<=1000/120).length}:{}),...(retina?{starts,count}:{}),...(sample?{count,warmup,intervalsMs:t.slice(1).map((at,i)=>+(at-t[i]).toFixed(2))}:{}),fps:count*1000/(t[count]-t[0]),medianMs:ms[Math.floor(count/2)],p95Ms:ms[Math.ceil(count*.95)-1],sizes});
   });
   const limit=setTimeout(()=>{obs.disconnect();reject(Error('Only '+t.length+' frames'))},Math.max(20000,(count+warmup)*125));
   obs.observe(document.getElementById('windNeedle'),{attributes:true,attributeFilter:['transform']});
 }),[count,warmup,sample,retina||panel]);
 const samples=[];
 function record(mode,stats){
   const {intervalsMs,...summary}=stats;
   console.log(mode,summary);
   if(sample)samples.push({mode,...stats})
 }
 // Start both high-refresh runs at sea, independent of download speed.
 if(panel||retina||pace&&!loading)await view.locator('body[data-textures="original"]').waitFor({state:'attached',timeout:90000});
 // The historical comparison report starts with adaptive 8K. Opt into
 // that preset explicitly after checking the untouched launch settings.
 const compareTemporal=panel||wide||sample;
 if(compareTemporal){
   await view.locator('#resolution').selectOption('8k',{force:true});
   assert.match(await view.locator('#renderSize').textContent(),/Temporal 8K/);
 }
 if(loading){
   // Screenshot capture stalls the animation clock. Observe the game's
   // actual HUD updates from launch through a settled stretch at sea.
   await view.evaluate(()=>{
     const t0=performance.now(),frames=window.launchFrames=[];
     const observer=new MutationObserver(()=>{
       frames.push([performance.now()-t0,document.body.dataset.textures==='original']);
       if(frames.at(-1)[1])observer.disconnect()
     });
     observer.observe(document.querySelector('#windNeedle'),{attributes:true,attributeFilter:['transform']})
   })
 }else await ss('ready');
 if(process.argv.includes('--fleet')){
    const names=['Bali','Champa','Malay Peninsula','Java','Sumatra','Sri Lanka','Nicobars'];
    for(let i=1;i<8;i++){
       if(narrow)await click('#nextShip');else await press('ArrowRight');
       assert.equal(await view.locator('#courseName').textContent(),names[i%7]);
       await ss('start-'+i);
       await click('#begin');await stage('sail');
       assert.ok((await view.locator('#notify').textContent()).includes(names[i%7]));
       await toggleView();await ss('bow-'+i);
       await pauseGame();await click('#reset');await stage('ready')
    }
    assert.deepEqual(errors,[]);console.log('All seven selections reached the helm and returned to title.')
 }
 await click('#begin');await stage('sail');
 if(loading){
   await view.waitForFunction(()=>window.launchFrames.at(-1)?.[1],null,{timeout:90000});
   const ticks=await view.evaluate(()=>window.launchFrames.map(([time])=>time));
   const gaps=ticks.slice(2).map((t,i)=>t-ticks[i+1]).sort((a,b)=>a-b);
   console.log('Streaming originals',{frames:gaps.length,readyMs:ticks.at(-1),over100:gaps.filter(t=>t>100).length,
     p95Ms:gaps[Math.ceil(.95*gaps.length)-1],maxMs:gaps.at(-1)});
 }else{await page.waitForTimeout(2050);await ss('driving')}
 if(panel){
    const stats=await measure(540,24);
    record('Full textures on primary display',stats);
    assert.deepEqual(stats.sizes,[x+'×'+y]);
    const version=await view.locator('script[src*="landfall-"]').getAttribute('src');
    fs.writeFileSync('review/panel-'+(local?'local':'live')+'.json',JSON.stringify({screen,version,browser:browser.version(),...stats},null,2)+'\n');
 }
 if(retina){
    const timing=await measure(940);
    record(compareTemporal?'Temporal 8K on a 2× display':'Fixed 8K on a 2× display',timing);
    assert.deepEqual(timing.sizes,[x+'×'+y]);
    assert.ok(timing.sampling.every(t=>t.includes(compareTemporal?'Temporal 8K':'Fixed resolution')));
    const version=await view.locator('script[src*="landfall-"]').getAttribute('src');
    const stats={source:local?'Local build':host,version,browser:browser.version(),viewport:page.viewportSize(),deviceScaleFactor:2,...timing};
    fs.writeFileSync('review/'+(wide?'wide':'retina')+'-'+(local?'local':'live')+'.json',JSON.stringify(stats,null,2)+'\n')
 }
 if(pace){
    const result=sample?await measure(360,20):loading?await measure(320,20):await measure(240);
    assert.deepEqual(result.sizes,[x+'×'+y]);
    assert.ok(result.sampling.every(t=>t.includes(compareTemporal?'Temporal 8K':'Fixed resolution')));
    record(compareTemporal?'Temporal 8K':narrow?'Fixed 8K on a phone':'Fixed 8K',result)
 }
 await pauseGame();await ss('menu');
 const first=await view.locator('#progressText').textContent();
 await page.waitForTimeout(450);assert.equal(await view.locator('#progressText').textContent(),first);
 if(panel){
    const option=view.locator('#resolution option[value="fluid"]');
    if(await option.count()&&!await option.isDisabled()){
      await view.locator('#resolution').selectOption('fluid');
      await click('#resume');
      const fluid=await measure(540,24);
      record('High refresh on primary display',fluid);
      const out='review/panel-'+(local?'local':'live')+'.json';
      const stats=JSON.parse(fs.readFileSync(out,'utf8'));
      fs.writeFileSync(out,JSON.stringify({...stats,fluid},null,2)+'\n');
      await pauseGame()
    }
 }
 if(wide){
    await view.locator('#resolution').selectOption('native');
    await view.locator('body[data-textures="original"]').waitFor({state:'attached',timeout:75000});
    await click('#resume');
    const native=await measure(142,12);
    assert.deepEqual(native.sizes,['6608×2836']);
    record('Native on ultrawide',native);
    const out='review/wide-'+(local?'local':'live')+'.json';
    const measured=JSON.parse(fs.readFileSync(out,'utf8'));
    fs.writeFileSync(out,JSON.stringify({...measured,native},null,2)+'\n');
    await ss('native');await pauseGame()
 }
 if(max){
    for(const size of [3840,7680]){
       await view.locator('#resolution').selectOption(String(size));
       await view.locator('body[data-textures="original"]').waitFor({state:'attached',timeout:75000});
       await page.waitForTimeout(400);
       const dims=await view.locator('#sea').evaluate(c=>{const gl=c.getContext('webgl2');return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.isContextLost()]});
       assert.deepEqual(dims,[size,size*9/16,false]);
       await click('#resume');
       const A=await view.locator('#progressText').textContent();
       const timing=sample?await measure(360,20):await measure(64,10);
       if(size===7680)assert.ok(timing.sampling.every(t=>t.includes('Fixed resolution')));
       await ss('ultra-'+size);
       await pauseGame();
       const B=await view.locator('#progressText').textContent();
       console.log('Drawing buffer and progress',dims,A,B);record(size===3840?'Fixed 4K':'Fixed 8K',timing);
       assert.notEqual(A,B)
    }
    if(sample){
       assert.equal(samples.length,3);
       const version=await view.locator('script[src*="landfall-"]').getAttribute('src');
       const results={source:local?'Local build':host,version,browser:browser.version(),viewport:page.viewportSize(),samples};
       fs.writeFileSync('review/sailing-'+(local?'local':'live')+'.json',JSON.stringify(results,null,2)+'\n')
    }
    await view.locator('#resolution').selectOption('high');
    assert.deepEqual(errors,[])
 }
 if(process.argv.includes('--frame')){
    const [job]=await Promise.all([page.waitForEvent('download',{timeout:140000}),click('#gameCapture')]);
    await job.saveAs(path.resolve('review/game-photo.jpg'));
    await view.locator('#pauseMenu[open]').waitFor({timeout:30000});
    console.log('Downloaded game capture',job.suggestedFilename());
 }
 await click('#resume');await toggleView();
 await ss('prow');await toggleView();
 if(narrow)await click('#use');else await press('e');
 if(panel||retina||sample||loading||process.argv.includes('--check')){
   if(process.argv.includes('--turn')){
     await down('d');await page.waitForTimeout(2420);await up('d');await ss('turning');
     await down('a');await page.waitForTimeout(3190);await up('a');await ss('wake');
     await page.waitForTimeout(1870);await ss('trail')
   }else await page.waitForTimeout(3600);
   console.log('Animation frame times',await view.evaluate(()=>{const sorted=window.tracked.sort((a,b)=>a-b);return [sorted.length,sorted[Math.floor(sorted.length*.5)],sorted[Math.floor(sorted.length*.95)]]}));
   assert.deepEqual(errors,[]);
 }else if(narrow){
   // The left thumb swings the oar to starboard for a moment.
   const b=await hand.box('#stick'),before=parseFloat(await view.locator('#ticks').evaluate(e=>e.style.backgroundPosition));
   await hand.finger.down(1,b.cx,b.cy);await hand.finger.move(1,b.cx+26,b.cy-12,3);
   await page.waitForTimeout(900);await hand.finger.up(1);
   assert.ok(parseFloat(await view.locator('#ticks').evaluate(e=>e.style.backgroundPosition))<before-3,'The oar turns her to starboard');
   await ss('turned');await pauseGame();await click('#reset');await stage('ready');
   await click('#openGallery');await click('#returnGame');await stage('ready');
   assert.deepEqual(errors,[]);console.log('Touch controls and reset passed')
 }else{
   await near(176);await ss('cargo');
   console.log('Animation frame times',await view.evaluate(()=>{const sorted=window.tracked.sort((a,b)=>a-b);return [sorted.length,sorted[Math.floor(sorted.length*.5)],sorted[Math.floor(sorted.length*.95)]]}));
   await near(49);await ss('bay');
   await near(15);await down('s');
   await wait(()=>document.getElementById('use').classList.contains('urgent'),9000);
   await up('s');await ss('dock');
   // Pointer lock measures from the last browser mouse position. Establish
   // the start of the test stroke before landing resets the walking camera.
   await page.mouse.move(445,342);
   await press('e');await stage('foot');await page.waitForTimeout(700);await ss('jetty');
   // Use the goal marker to verify first-person axes and a held gaze on the pier.
   const marker=async()=>{
      await view.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      return view.locator('#targets .pin').first().evaluate(el=>el.style.transform.match(/-?\d+(?=px)/g).map(Number))
   };
   const grabbed=await view.evaluate(()=>!!document.pointerLockElement);
   const home=await marker();
   if(!grabbed)await page.mouse.down();
   await page.mouse.move(550,281);const turned=await marker();
   console.log('Marker after looking right and up',home,turned,grabbed?'locked':'drag');
   assert.ok(turned[0]<home[0]-48&&turned[1]>home[1]+26,'Look right and up on foot');
   await page.mouse.move(445,342);if(!grabbed)await page.mouse.up();
   assert.deepEqual(await marker(),home);
   await press('c');await page.waitForTimeout(280);await press('c');await page.waitForTimeout(280);
   assert.deepEqual(await marker(),home);
   console.log('First-person axes, reversal and crouch preserve the intended heading.');
   await down('Shift');await down('w');
   await wait(()=>document.getElementById('goal').textContent==='Meet the lamp keeper',15000);
   await near(12);await up('w');await up('Shift');await ss('path');
   await down('w');await near(3);await up('w');await ss('keeper');
   await press('e');await stage('flame');await ss('taken');
   await down('w');await near(26);await up('w');await ss('court');
   await down('w');await near(10);await up('w');await ss('stairs');
   await down('w');await near(2);await up('w');await ss('shrine');
   await press('e');await stage('lit');
   await page.waitForTimeout(840);await ss('home');
   assert.equal(await view.locator('#victory').isHidden(),true);
   assert.equal(await view.locator('#goal').textContent(),'Bind a little boat');
   await down('Shift');await down('w');
   await wait(()=>document.getElementById('use').textContent.includes('Float a boat'),28000);await up('w');await up('Shift');
   await ss('beach');await press('e');
   await view.locator('#voyage.offering').waitFor();
   await page.waitForTimeout(5650);await ss('wish');await press('e');
   assert.match(await view.locator('#again').textContent(),/Champa/);
   await press('Escape');await click('#gallery');await click('#returnGame');await stage('lit');
   await press('Escape');await click('#reset');await stage('ready');
   assert.equal(await view.locator('#fleetDots .safe').count(),1);
   assert.deepEqual(errors,[]);
   console.log('Played the whole voyage, including pause, landing, steps, offering, free roam, photo mode and replay.')
 }
}finally{await browser.close()}
