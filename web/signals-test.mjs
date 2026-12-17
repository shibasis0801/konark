import assert from 'node:assert/strict';
import {signalFleet,salute} from './src/signals.js';
const ships=[-77,42,97,0,-26,660,99].map(x=>({position:{x,z:0}}));
const g={ship:3,x:0,z:0,run:7,replies:[]};
g.replies=signalFleet(g,ships,1,0);
assert.deepEqual(g.replies.map(r=>r.ship),[4,1,0]);
assert.deepEqual(g.replies.map(r=>Math.sign(r.pan)),[-1,1,-1]);
assert.deepEqual(signalFleet(g,ships,-1,0).map(r=>r.pan),g.replies.map(r=>-r.pan));
for(const r of g.replies){
 assert.ok(7+r.delay>r.dip&&r.level>0&&r.level<1);
 g.run=7;assert.equal(salute(g,r.ship),0);
 g.run=r.dip+.5;assert.ok(salute(g,r.ship)>.32);
 assert.equal(salute(g,g.ship),0);
 g.run=r.dip+3;assert.equal(salute(g,r.ship),0)
}
assert.deepEqual(signalFleet(g,[ships[5]],1,0),[]);
console.log('Fleet signals passed distance, timing, pan and reset checks.');

// Render the actual compressed clips through the game's mixer. This stays
// offline so the result is independent of the user's volume and audio device.
if(process.argv.includes('--audio')){
 const {build}=await import('esbuild'),{chromium}=await import('playwright-core');
 const source=await build({entryPoints:['src/sound.js'],bundle:true,write:false,format:'iife',globalName:'audioTest',loader:{'.bin':'binary'}});
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu','--mute-audio']});
 try{
   const page=await browser.newPage();
   await page.addScriptTag({content:source.outputFiles[0].text});
   const result=await page.evaluate(async replies=>{
     const rate=32000,ctx=new OfflineAudioContext(2,rate*8,rate),pending=[],starts=[];
     const decode=ctx.decodeAudioData.bind(ctx),make=ctx.createBufferSource.bind(ctx);
     ctx.decodeAudioData=bytes=>{const p=decode(bytes);pending.push(p);return p};
     ctx.createBufferSource=()=>{
       const node=make(),start=node.start.bind(node);
       node.start=when=>{if(!node.loop)starts.push(when);start(when)};
       return node
     };
     ctx.resume=async()=>{};
     window.AudioContext=class{constructor(){return ctx}};
     const audio=audioTest.voices();audio.on(true);
     await Promise.all(pending);
     audio.cue('conch',replies);
     const output=await ctx.startRendering(),a=output.getChannelData(0),b=output.getChannelData(1);
     let peak=0,left=0,right=0;
     for(let i=0;i<a.length;i++){
       peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));
       if(i>rate*1.4&&i<rate*2.2)left+=(a[i]-b[i])**2;
       if(i>rate*2.2&&i<rate*4)right+=(a[i]-b[i])**2
     }
     return {starts,peak,left,right}
   },g.replies);
   assert.equal(result.starts.length,8);
   assert.ok(result.peak>.01&&result.peak<1);
   assert.ok(result.left>.01&&result.right>.01);
   for(const r of g.replies)assert.ok(result.starts.some(t=>Math.abs(t-r.delay)<.001));
   console.log('Eight conch segments decoded and mixed in stereo. Peak',result.peak.toFixed(3))
 }finally{await browser.close()}
}
