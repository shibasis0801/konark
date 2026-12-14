import {sin,clamp} from './geometry.js';

// Synthesised sound cues are scheduled in audio time, independently of frame rate.
export function voices(){
 let c,master,surf,last=-4,lastFoot=-1,lastGull=3;
 function init(){
   if(c)return;
   c=new (window.AudioContext||window.webkitAudioContext)();
   master=c.createGain();master.gain.value=.51;master.connect(c.destination);
   const length=c.sampleRate*6,buffer=c.createBuffer(2,length,c.sampleRate);
   for(let i=0;i<2;i++){
     const a=buffer.getChannelData(i);
     let low=0;
     for(let j=0;j<length;j++){
       let noise=Math.random()*2-1;low+=.19*(noise-low);a[j]=low+.092*noise
     }
   }
   surf=c.createGain();surf.gain.value=0;surf.connect(master);
   const hiss=c.createBufferSource(),filter=c.createBiquadFilter();
   hiss.buffer=buffer;hiss.loop=true;
   filter.type='lowpass';filter.frequency.value=930;hiss.connect(filter).connect(surf);hiss.start()
 }
 function on(enabled){
   if(!enabled&&!c)return;
   try{init();if(enabled)c.resume().catch(()=>{});master.gain.setTargetAtTime(enabled?.55:0,c.currentTime,.096)}catch{}
 }
 function tone(f,a,d,wait=0,end=f,wave='sine',attack=.014){
    if(!c)return;
    const start=c.currentTime+wait,n=c.createOscillator(),g=c.createGain();
    n.type=wave;n.frequency.setValueAtTime(f,start);n.frequency.exponentialRampToValueAtTime(end,start+d);
    g.gain.setValueAtTime(.00001,start);g.gain.exponentialRampToValueAtTime(a,start+attack);
    g.gain.exponentialRampToValueAtTime(.00001,start+d);
    n.connect(g).connect(master);n.start(start);n.stop(start+d+.01);
    n.onended=()=>{n.disconnect();g.disconnect()}
 }
 function bell(f,wait=0,g=.24){
    for(const [m,amp,d] of [[1,1,6],[2.012,.37,3.2],[2.64,.22,2.5],[3.98,.19,1.87],[5.21,.12,1.36],[6.5,.13,1.8]])tone(f*m,amp*g,d,wait)
 }
 function horn(wait=0,p=1){
    for(let i=1;i<=6;i++){
      const n=192*i*p;
      tone(n*.918,.398/i,3.64,wait,n*1.124,'sine',.55);
      tone(n*.992,.084/i,4.1,wait+.225,1.047*n,'sine',.74)
    }
 }
 function cue(what){
    if(!c)return;
    if(what==='conch'||what==='hoist'){horn();horn(2.42,.785)}
    if(what==='bell'){bell(242,0,.28);bell(365,.066,.076);bell(244,.198,.033)}
    if(what==='drum'){
       for(const [t,f,h] of [[0,128,.47],[.188,252,.22],[.37,207,.3],[.557,131,.38]]){
         tone(f*1.6,h,.42,t,f*.58,'sine',.003);
         tone(f*3,.071,.15,t,f*1.3,'triangle',.004)
       }
    }
    if(what==='salvage'){bell(411,0,.111);bell(618,.169,.082)}
    if(what==='moor'||what==='bump'){tone(129,.47,.56,0,33,'triangle');tone(108,.19,.87,.172,57)}
    if(what==='take'){bell(317);bell(472,.19,.133)}
    // Feet leaving the ground, and both coming down together.
    if(what==='jump'){tone(176,.1,.12,0,74,'triangle',.005);tone(640,.016,.09,.004,180,'triangle',.008)}
    if(what==='land'){tone(104,.3,.21,0,40,'triangle',.004);tone(128,.2,.18,.03,50,'triangle',.004);tone(596,.03,.14,.006,128,'triangle',.009)}
    // A line taken aboard, a line parting, and cargo going over the side.
    if(what==='tow'){bell(330,0,.09);bell(440,.21,.07);tone(96,.2,.34,.05,61,'triangle',.02)}
    if(what==='part'){tone(1480,.13,.085,0,310,'triangle',.002);tone(118,.4,.5,.03,41,'triangle')}
    if(what==='spill'){tone(840,.07,.46,.1,170,'triangle',.02);tone(520,.05,.6,.22,120,'triangle',.05);tone(92,.33,.7,.08,38,'triangle')}
    if(what==='light'||what==='wish'){
       for(const [f,t] of [[154,0],[231,.5],[308,.865],[387,1.62],[462,1.92],[615,2.11],[308,3.16],[154,4.82]])bell(f,t);
       horn(1.17,.8);horn(4.55,1.05)
    }
 }
 function step(g){
   if(!c)return;
   const enclosed=Math.abs(g.z)<9.5&&g.x>-23&&g.x<21.5;
   surf.gain.setTargetAtTime((enclosed?.14:1)*(g.phase==='sail'?(.083+.025*g.speed)*(1+.5*(g.gust||0)):.021+.154*clamp((g.z-48)/49))*(1+.32*sin(g.run*1.36)),c.currentTime,.25);
   if(g.stride-lastFoot>.778){
      lastFoot=g.stride;const pitch=(g.z>83.8?143:g.z>56?69:112)+Math.random()*18;
      tone(pitch,.212,.182,0,pitch*.39,'triangle',.006);
      if(enclosed)tone(pitch*.88,.058,.41,.085,pitch*.46,'triangle',.023);
      tone(596,.021,.142,.007,128,'triangle',.009)
   }
   if(g.run<last){lastGull=1;lastFoot=0}
   if(!enclosed&&g.run>lastGull){
     lastGull=g.run+8+Math.random()*10;
     const k=690+Math.random()*300;
     tone(k,.032,.79,0,k*.62,'triangle',.17);tone(k*.83,.016,.61,.28,k*.67,'triangle',.09)
   }
   last=g.run
 }
 return {on,step,cue}
}
