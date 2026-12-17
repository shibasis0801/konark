import {sin,clamp} from './geometry.js';
import waves from './sounds/surf.bin';
import timber from './sounds/beam.bin';
import temple from './sounds/bell.bin';
import chime from './sounds/chime.bin';

import conch from './sounds/conch.bin';
import tail from './sounds/conch-tail.bin';

// Recorded and synthesised sound cues are scheduled in audio time, independently of frame rate.
export function voices(){
 let c,master,surf,last=-4,lastFoot=-1,lastGull=3;
 let shore,creak=3,nextBell=0,enabled=false;
 const bank={};
 function sample(name,volume,rate=1,pan=0,delay=0,loop=false){
   if(!bank[name]||(!enabled&&!loop))return;
   const node=c.createBufferSource(),gain=c.createGain(),stereo=c.createStereoPanner?.();
   node.buffer=bank[name];node.playbackRate.value=rate;node.loop=loop;
   gain.gain.value=volume;node.connect(gain);
   if(stereo){stereo.pan.value=pan;gain.connect(stereo).connect(master)}else gain.connect(master);
   node.onended=()=>{node.disconnect();gain.disconnect();stereo?.disconnect()};
   node.start(c.currentTime+delay);
   return gain
 }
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
   filter.type='lowpass';filter.frequency.value=930;hiss.connect(filter).connect(surf);hiss.start();
   for(const [name,clip] of Object.entries({waves,timber,temple,chime,conch,tail})){
     c.decodeAudioData(clip.slice().buffer).then(b=>{
       bank[name]=b;
       if(name==='waves')shore=sample('waves',0,1,0,0,true)
     }).catch(()=>{}) // The original synthesised cues still work without an MP3 decoder.
   }
 }
 function on(playing){
   enabled=playing;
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
 function horn(wait=0,p=1,level=1,pan=0){
    if(bank.tail&&sample('conch',.74*level,p,pan,wait)){
      sample('tail',.67*level,p,pan,wait+1.78/p);
      return
    }
    for(let i=1;i<=6;i++){
      const n=192*i*p;
      tone(n*.918,.398*level/i,3.64,wait,n*1.124,'sine',.55);
      tone(n*.992,.084*level/i,4.1,wait+.225,1.047*n,'sine',.74)
    }
 }
 function cue(what,replies=[]){
    if(!c)return;
    if(what==='conch'||what==='hoist'){
       horn();
       if(what==='hoist')horn(2.42,.785,.68);
       else for(const r of replies)horn(r.delay,r.rate,r.level,r.pan)
    }
    if(what==='bell'&&c.currentTime>=nextBell){
       nextBell=c.currentTime+.31;
       const pitch=.9+Math.random()*.09;
       if(sample('temple',.85,pitch)){
         sample('temple',.15,pitch,-.59,.12);sample('chime',.22,.83,.62,.46);
         bell(242,.02,.054);bell(365,.082,.022);bell(244,.21,.014)
       }else{bell(242,0,.28);bell(365,.066,.076);bell(244,.198,.033)}
    }
    if(what==='beat'||what==='pulse'||what==='tap'){
       const f=what==='beat'?143:what==='pulse'?266:73;
       tone(f*1.42,what==='beat'?.42:.17,.31,0,f*.68,'sine',.005);
       tone(f*3,.055,.09,0,f*1.5,'triangle',.002)
    }
    if(what==='water'||what==='oar'){
       for(let j=0;j<7;j++)tone(332+j*48,.026,.13,.039*j,230+j*27,'sine',.013);
       if(what==='oar')tone(124,.14,.24,0,54,'triangle',.006)
    }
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
       sample('chime',.43,.9,-.32,.68);sample('temple',.27,.77,.31,2.4);
       for(const [f,t] of [[154,0],[231,.5],[308,.865],[387,1.62],[462,1.92],[615,2.11],[308,3.16],[154,4.82]])bell(f,t);
       horn(1.17,.8);horn(4.55,1.05)
    }
 }
 function step(g){
   if(!c)return;
   const enclosed=Math.abs(g.z)<9.5&&g.x>-23&&g.x<21.5;
   const underway=g.phase==='sail',speed=clamp(g.speed/6)||0;
   if(shore)shore.gain.setTargetAtTime(underway?.56+.38*speed:.95*clamp((g.z-48)/45),c.currentTime,.47);
   if(g.run<last)creak=2;
   if(underway&&g.run>creak){
     const tension=clamp(.45*speed+.35*Math.abs(g.rudder||0)+.25*(g.gust||0));
     sample('timber',.12+.31*tension,.78+.27*Math.random(),.63*sin(g.run*.47));
     creak=g.run+10+Math.random()*7-4*tension
   }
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
