import {ports} from './fleet.js';
const shapes={
   camera:'<path d="M3.5 6.8H7l1.7-2.6h6.6L17 6.8h3.5a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18V8.3a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13" r="3.85"/>',
   sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
   mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
   book:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1zm0 0v14"/>',
   hide:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3.3"/>',
   show:'<path d="M3 6h18M3 12h18M3 18h18"/><path stroke-width="4" d="M6 6h2m8 6h2M8 18h2"/>',
   full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
   small:'<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
   play:'<path d="M5 2l16 10L5 22z"/>',
   pause:'<path d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
   replay:'<path stroke="currentColor" stroke-width="2.1" fill="none" d="M4 12a8 8 0 1 1 2 5m-2-5V5m0 7 6-2"/>',
   landfall:'<path d="M2 14h20m-16-1a6 6 0 0 1 12 0M3 18h7m4 0h7M8 21h8M12 2v2M3.8 5.6l1.5 1.5m13.4 0 1.5-1.5"/>',
   escort:'<path d="M2 16h20l-4 5H6zM12 3v13M9 5l-6 8h6zm6 0 5 8h-5z"/>',
   deck:'<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="1.9"/><path d="M12 2v8m0 4v8M2 12h8m4 0h8M5 5l5.5 5.5m3 3L19 19M5 19l5.5-5.5m3-3L19 5"/>',
   temple:'<path d="M2 21h20M4 18h16M6 17V9l2-5h3l2 5v8m-5-6h3M9.5 4V2m5.5 15v-4h6v4m-7-4 4-5 4 5"/>',
   court:'<path d="M2 6h20V3H2zM2 21h20M4 6v2h4V6M5 8v10m2-10v10M3 21v-3h6v3M16 6v2h4V6m-3 2v10m2-10v10m-4 3v-3h6v3"/>',
   wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 3v6m0 6v6m-9-9h6m6 0h6M6 6l4 4m4 4 4 4M6 18l4-4m4-4 4-4"/>',
   aerial:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5m-20 4 10 5 10-5"/>',
   close:'<path d="M6 6l12 12M6 18 18 6"/>',more:'<path d="m5 15 7-7 7 7"/>',
   tip:'<rect x="5" y="2.5" width="14" height="19" rx="7"/><path d="M12 6v4"/>',
   fleet:'<path d="M2 17h20l-3.5 4h-13zM12 2v15M3 14h6V5zm12-9v9h6z"/>',
   arrow:'<path d="M6 12h12m-5-5 5 5-5 5"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+shapes[k]+'</svg>';
const views=[['landfall','Landfall'],['escort','Ship'],['deck','Deck'],['temple','Temple'],['wheel','Wheel'],['aerial','Aerial'],['court','Court']];
const by=id=>document.getElementById(id);
function label(id,k,txt){
 const el=by(id);el.innerHTML=icon(k);el.setAttribute('aria-label',txt);el.title=txt
}
function soundscape(){
 const c=new (window.AudioContext||window.webkitAudioContext)(),master=c.createGain();
 master.gain.value=0;master.connect(c.destination);
 // Independent swells in each channel avoid an audible mono loop.
 for(let i=0;i<3;i++){
   const raw=c.createBuffer(1,c.sampleRate*(7+i*2),c.sampleRate),data=raw.getChannelData(0);
   for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
   const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain(),panner=c.createStereoPanner();
   src.buffer=raw;src.loop=true;
   filter.type=i===2?'lowpass':'bandpass';filter.frequency.value=[520,860,220][i];filter.Q.value=.48;
   panner.pan.value=[-.56,.52,0][i];gain.gain.value=[.087,.076,.28][i];
   const lfo=c.createOscillator(),amt=c.createGain();lfo.frequency.value=[.112,.154,.062][i];
   amt.gain.value=gain.gain.value*.59;lfo.connect(amt).connect(gain.gain);lfo.start();
   src.connect(filter).connect(gain).connect(panner).connect(master);src.start()
 }
 return on=>{if(on)c.resume().catch(()=>{});master.gain.setTargetAtTime(on?.67:0,c.currentTime,.22)}
}
export function install(S,{change,scrub,canvas,paint,size,save}){
 const menu=by('fleetBox'),nav=document.querySelector('.views'),notes=by('notes'),slider=by('progress');
 let playingBeforeNotes=false,audio=null,audible=false;
 let spokes='';
 for(let k=0;k<16;k++)spokes+='<g transform="rotate('+k*22.5+' 26 26)"><path d="M26 4v17"/>'+(k%2?'':'<circle cx="26" cy="12.7" r="2.2" fill="currentColor"/><path d="M24.3 5.1 26 2l1.7 3.1M24.7 18h2.6"/>')+'</g>';
 by('mark').innerHTML='<svg aria-hidden="true" viewBox="0 0 52 52"><circle cx="26" cy="26" r="23.7"/><circle cx="26" cy="26" r="21.4" stroke-width="1.6"/>'+spokes+'<circle cx="26" cy="26" r="5.2"/><circle cx="26" cy="26" r="3" fill="currentColor"/></svg>';
 for(let id of ['hide','show','book','camera'])by(id).innerHTML=icon(id);
 for(let id of ['closeNotes','closeFleet','closeCamera'])by(id).innerHTML=icon('close');
 by('tip').innerHTML=icon('tip')+'Drag to orbit &nbsp;·&nbsp; Scroll to zoom';
 by('fleet').innerHTML=icon('fleet')+'<span>Fleet · 7</span>'+icon('more');
 label('sound','mute','Turn on sea sounds');
 function full(){label('full',document.fullscreenElement?'small':'full',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')}
 full();if(!document.fullscreenEnabled)by('full').hidden=true;
 document.addEventListener('fullscreenchange',full);
 by('full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{by('full').hidden=true}};
 const sound=()=>{
   try{audio??=soundscape();audible=!audible;audio(audible);label('sound',audible?'sound':'mute',audible?'Turn off sea sounds':'Turn on sea sounds');by('sound').setAttribute('aria-pressed',audible)}catch{label('sound','mute','Audio unavailable')}
 };
 by('sound').onclick=sound;
 function clean(f){toggleCamera(false);S.hidden=f;by('show').hidden=!f;document.body.classList.toggle('clean',f);toggleFleet(false)}
 by('hide').onclick=()=>clean(true);by('show').onclick=()=>clean(false);
 const toggleCamera=on=>{
   if(on)toggleFleet(false);
   by('cameraBox').hidden=!on;
   by('camera').setAttribute('aria-expanded',on)
 };
 const toggleFleet=on=>{if(on)toggleCamera(false);menu.hidden=!on;by('fleet').setAttribute('aria-expanded',on)};
 if(S.photo8k){
   by('ultra').textContent='8K live';
   by('ultra').title='Reconstruct an 8K view in motion';
   by('ultra8').textContent='8K still';
   by('refineHint').textContent='8K still pauses the scene and renders every tile at full detail.'
 }
 function quality(){
   by('ultra8').setAttribute('aria-pressed',S.refine);by('ultra').setAttribute('aria-pressed',S.ultra&&!S.refine);by('smooth').setAttribute('aria-pressed',!S.ultra)
 }
 quality();
 by('camera').onclick=()=>toggleCamera(by('cameraBox').hidden);
 by('closeCamera').onclick=()=>toggleCamera(false);
 for(let id of ['ultra','smooth','ultra8'])by(id).onclick=()=>{
   S.ultra=id!=='smooth';S.refine=id==='ultra8';
   if(S.refine){S.playing=false;toggleCamera(false)}
   size();quality();refresh()
 };
 for(let k of [4,8])by('save'+k+'k').onclick=()=>{toggleCamera(false);save(k*960)};
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#camera,#cameraBox'))toggleCamera(false)});
 by('fleet').onclick=()=>toggleFleet(menu.hidden);by('closeFleet').onclick=()=>toggleFleet(false);
 canvas.addEventListener('pointerdown',()=>toggleFleet(false));
 by('book').onclick=()=>{toggleFleet(false);playingBeforeNotes=S.playing;S.playing=false;refresh();notes.returnValue='';notes.showModal()};
 by('closeNotes').onclick=()=>notes.close();
 notes.addEventListener('close',()=>{if(notes.returnValue!=='bookmark')S.playing=playingBeforeNotes;refresh()});
 notes.addEventListener('click',e=>{if(e.target===notes){const r=notes.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)notes.close()}});
 function go(view,i){toggleFleet(false);change(view,i);refresh()}
 const bs=views.map(([id,name],i)=>{
   const btn=document.createElement('button');btn.dataset.view=id;btn.innerHTML=icon(id)+name;btn.title=name+' ('+(i+1)+')';btn.onclick=()=>go(id);nav.appendChild(btn);return btn
 });
 const rows=ports.map(([name,area,tint],i)=>{
   const btn=document.createElement('button');
   btn.innerHTML='<span class="dot" style="--d:#'+tint.toString(16).padStart(6,'0')+'"></span><span>'+name+'<small>'+area+'</small></span><span class="seq">'+icon('arrow')+'</span>';
   btn.onclick=()=>{go(S.view==='deck'?'deck':'escort',i);by('fleet').focus({preventScroll:true})};
   by('ships').appendChild(btn);return btn
 });
 function play(){
   if(S.inspecting)by("endStudy").click();
   if(S.progress>=1){S.playing=true;scrub(0)}
   else S.playing=!S.playing;
   refresh()
 }
 by('play').onclick=play;
 slider.addEventListener('input',()=>{
   scrub(Number(slider.value)/10000);
   if(S.progress>=1)S.playing=false;
   refresh()
 });
 function progress(){
   const n=Math.round(S.progress*10000);slider.value=String(n);slider.style.setProperty('--p',(n/100)+'%');
   slider.setAttribute('aria-valuetext',Math.round(n/100)+' percent to anchorage')
 }
 function refresh(){
   quality();bs.forEach((b,i)=>b.setAttribute('aria-pressed',views[i][0]===S.view));
   rows.forEach((b,i)=>b.setAttribute('aria-current',S.index===i));
   by('foot').hidden=S.view!=='court';
   by('tip').innerHTML=icon('tip')+(S.view==='court'?'Drag to look · WASD to walk':'Drag to orbit &nbsp;·&nbsp; Scroll to zoom');
   const withShip=S.view==='escort'||S.view==='deck';
   by('origin').hidden=!withShip;
   by('origin').querySelector('b').textContent=ports[S.index][0];
   label('play',S.playing?'pause':S.progress===1?'replay':'play',S.playing?'Pause voyage':S.progress===1?'Replay voyage':'Play voyage');
   progress();paint()
 }
 document.addEventListener('keydown',e=>{
   if(S.game||S.busy||document.querySelector("dialog[open]")||e.target.tagName==="SELECT"||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.key==='Escape'){if(S.hidden)clean(false);toggleCamera(false);toggleFleet(false)}
   if(e.key.toLowerCase()==='h')clean(!S.hidden);
   if(e.key.toLowerCase()==='r')go(S.view);
   if(/^[1-7]$/.test(e.key))go(views[Number(e.key)-1][0]);
   if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||!e.target.matches(':focus-visible'))){e.preventDefault();play()}
 });
 document.addEventListener('visibilitychange',()=>{if(audio)audio(!document.hidden&&audible)});
 return {progress,refresh,gameSound(on){
   if(on!==audible)sound()
 }};
}
