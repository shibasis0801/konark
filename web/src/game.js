import {starts,place,nearby,instruments} from './plan.js';
import * as T from 'three';
import {v,clamp,PI,sin,cos,mix,smooth} from './geometry.js';
import {ports} from './fleet.js';
import {navigation} from './navigation.js';
import {ground} from './harbour.js';
import {voices} from './sound.js';
import {mouseLook} from './mouselook.js';

const id=x=>document.getElementById(x);
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),touch=matchMedia('(pointer:coarse)');
const elapsed=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const wrap=a=>Math.atan2(sin(a),cos(a));
const copy=(node,txt)=>{if(node.textContent!==txt)node.textContent=txt};
const storeKey='konark.v3.best';
export function gameplay(S,api){
 const {ships,camera,canvas}=api,menu=id('pauseMenu'),root=id('voyage'),keys=new Set(),voice=voices();
 const nav=navigation(event),{g,sailing,target,distance}=nav;
 let phase='',useTimer=-1,bow=false,aim=0,pitch=0,focus=0,stick=null,stickX=0,stickY=0;
 let activeSound=true,initiated=false,lastAudio=false,twilight=null,zoom=1,braking=false,fast=false;
 let launching=false,blend=0,walkPitch=0,knelt=false,lower=0,best=null,reveal=false,tipStamp=0;
 const active=()=>S.game&&S.playing&&!menu.open&&!S.busy&&g.phase!=='ready'&&!reveal;
 const mouse=mouseLook(canvas,{active,turn:lookAround,interact:act,center,pause});
 const keyFor=i=>i?storeKey+'.'+i:storeKey;
 const results=ports.map((_,i)=>{try{return JSON.parse(localStorage.getItem(keyFor(i)))||null}catch{return null}});
 const dots=ports.map(()=>id('fleetDots').appendChild(document.createElement('i')));
 const tally=()=>results.filter(Boolean).length;
 const origin=()=>ports[g.ship][0];
 const from=i=>(i===2||i===6?'the ':'')+ports[i][0];
 function select(){
   S.index=g.ship;best=results[g.ship];
   copy(id('courseName'),origin());
   copy(id('fleetLog'),best?'Home  ·  '+best.score+' pts':'Returning from');
   dots.forEach((dot,i)=>{dot.className=(i===g.ship?'chosen ':'')+(results[i]?'safe':'')})
 }
 select();
 function next(){
   for(let n=1;n<ports.length;n++){
     const i=(g.ship+n)%ports.length;
     if(!results[i])return i
   }
   return (g.ship+1)%ports.length
 }
 function changeShip(n){
   if(S.busy||g.phase!=='ready')return;
   reset(false,(g.ship+n+ports.length)%ports.length);
   if(!reduced.matches)id('changeover').animate([{opacity:.42},{opacity:0}],{duration:430})
 }
 id('nextShip').onclick=()=>changeShip(1);id('prevShip').onclick=()=>changeShip(-1);
 const pins=Array.from({length:4},(_,i)=>{
    const div=document.createElement('div');div.className='pin'+(i?' optional':'');
    const title=document.createElement('b'),label=document.createElement('span');
    div.append(title,label);id('targets').appendChild(div);
    return {div,title,label}
 });
 id('sunMark').innerHTML=id('mark').innerHTML;
 const setSound=(force=false)=>{
   if(force)initiated=true;
   const state=!!(activeSound&&initiated&&S.playing&&S.game&&!document.hidden);
   if(lastAudio!==state){voice.on(state);lastAudio=state}
   id('gameSound').dataset.off=!activeSound;
   id('gameSound').setAttribute('aria-label',activeSound?'Turn sound off':'Turn sound on')
 };
 function notice(top,line='',time=4.4){
   copy(id('notify'),top);copy(id('tipLine'),line);
   id('updates').style.opacity='1';useTimer=g.run+time
 }
 function shade(){
    if(reduced.matches)return;
    id('changeover').animate([{opacity:.95},{opacity:.83,offset:.18},{opacity:0}],{duration:810,easing:'ease-out'})
 }
 function event(type,txt){
   if(activeSound)voice.cue(type);
   switch(type){
     case 'hoist':
       blend=reduced.matches?1:0;
       document.activeElement?.blur();mouse.request();
       notice('Home from '+from(g.ship),touch.matches?'Steer with the stick. Pass close to drifting cargo to recover it.':'A and D steer. Move the mouse to look. Sail close to cargo to collect it.',6.2);break;
     case 'conch':notice('The fleet answers','The lookouts are marking lost cargo.',2.76);break;
     case 'reef':notice('Sail lowered','Drift within 18 m of the pier and tie up.');break;
     case 'bump':notice(txt,'',2.21);break;
     case 'salvage':notice(txt+' recovered',g.cargo===3?'Every parcel is aboard. Make for the jetty.':g.cargo+' of 3 parcels aboard',3.4);break;
     case 'moor':
       S.view='foot';bow=false;aim=0;pitch=0;zoom=1;walkPitch=.107;knelt=false;lower=0;
       clear();shade();
       notice(g.cargo?'Your cargo is bound for the market':'Back on shore',touch.matches?'Walk with the stick. Drag to look around.':'WASD to walk · Mouse to look · Shift to run',4.7);break;
     case 'take':notice('“Welcome home from '+from(g.ship)+'.”','The lamp keeper hands you the flame. Take it up the steps.',4.35);break;
     case 'guide':notice(g.phase==='foot'?'Find the keeper at the gate':'Climb the central stair','Follow the gold diamond',2.25);break;
     case 'light':{
       const score=Math.round(400+g.cargo*150+Math.max(0,140-g.run)*3.5);
       const record=!best||score>best.score;
       if(record){
         best=results[g.ship]={score,cargo:g.cargo,time:g.time};
         try{localStorage.setItem(keyFor(g.ship),JSON.stringify(best))}catch{}
       }
       copy(id('again'),'Sail from '+from(next()));
       copy(id('victory').querySelector('b'),tally()===7?'All seven home':'Home at last');
       copy(id('winTop'),record?'New best  ·  '+score+' points':'Voyage complete  ·  '+score+' points');
       copy(id('victory').querySelector('p'),elapsed(g.time)+'  ·  '+g.cargo+' of 3 parcels saved  ·  '+tally()+' of 7 ships home');
       notice('The lamps catch, one by one','',2);reveal=true;clear();mouse.release();shade();break
     }
     case 'wish':
       launching=true;g.yaw=PI;walkPitch=-.284;clear();shade();
       notice('Boita Bandana','A light for every voyage',5);break;
     case 'home':notice('Home from '+from(g.ship),g.release===null?'Return through the south gate to float a little boat.':'Come back to the jetty to sail again.');break
   }
 }
 function clear(){
   keys.clear();braking=fast=false;mouse.clear();focus=0;stick=null;stickX=stickY=0;
   id('stick').firstElementChild.style.transform='none'
 }
 function enter(){
    if(menu.open)menu.close();clear();api.sound(false);api.enter();phase='';setSound();
    document.activeElement?.blur();mouse.request();api.paint()
 }
 function explore(key='hall',gesture=false){
    if(S.busy||!Object.hasOwn(starts,key))return false;
    if(menu.open)menu.close();
    clear();nav.reset(g.ship);
    const [x,z,yaw,angle]=starts[key];
    Object.assign(g,{x,z,yaw,exploring:true,phase:'lit',celebrate:12});
    reveal=launching=knelt=false;lower=0;zoom=1;walkPitch=angle;phase='';useTimer=-1;
    id('victory').hidden=true;root.classList.remove('finished');
    if(!S.game){api.sound(false);api.enter()}
    S.view='foot';S.playing=true;document.activeElement?.blur();
    setSound(gesture);
    if(gesture){history.replaceState(null,'','#'+key);mouse.request()}
    api.paint();return true
 }
 function leave(){
    if(S.busy)return;
    if(menu.open)menu.close();clear();mouse.release();api.leave();setSound()
 }
 function gallery(){
   leave();history.replaceState(null,'','#landfall')
 }
 function reset(start=false,ship=g.ship){
   if(g.exploring)history.replaceState(null,'','#play');
   if(menu.open)menu.close();clear();if(!start)mouse.release();nav.reset(ship);select();blend=0;useTimer=-1;phase='';tipStamp=0;
   aim=0;pitch=0;zoom=1;reveal=false;launching=false;bow=false;walkPitch=0;knelt=false;lower=0;
   S.view='sail';S.playing=true;id('victory').hidden=true;root.classList.remove('finished');
   if(start)act();api.paint()
 }
 function resume(){
   if(menu.open)menu.close();S.playing=true;clear();setSound(true);api.paint();
   document.activeElement?.blur();mouse.request()
 }
 function pause(){
   if(!S.game||menu.open||S.busy)return;
   S.playing=false;clear();mouse.release();setSound();
   id('walkTo').hidden=!g.exploring;
   copy(id('missionBrief'),g.exploring?'The western passage leads to the sanctum. The dance pavilion stands beyond the east steps. Cross the outer gates to visit the village.':'Bring the ship from '+from(g.ship)+' to the jetty. Recover the lost cargo for extra points. Ashore, carry the keeper’s flame up the south steps. A swift passage earns a time bonus.');
   copy(id('commands'),touch.matches?'Steer with the stick and drag to look. Hold Slow to drop sail, then push forward to hoist it. Tap the action when close.':'Move the mouse to look · Left click or E to interact\nHold right click to focus · Scroll to zoom · R resets the view\nA / D to steer · W / S to raise or lower sail · V for bow view\nWASD to walk · Shift to run · C to crouch · M for sound');
   copy(id('record'),best?origin()+'  ·  '+best.score+' points  /  '+elapsed(best.time)+'  /  '+best.cargo+' parcels':'');
   menu.showModal()
 }
 function free(){
   reveal=false;shade();id('victory').hidden=true;root.classList.remove('finished');
   g.yaw=PI;walkPitch=-.171;clear();document.activeElement?.blur();mouse.request();notice('One more wish','Find the pier to float a little boat, or stay and explore.',5.2)
 }
 function act(){
    if(!S.game||menu.open||S.busy)return;
    if(reveal){if(g.celebrate>1.8)free();return}
    if(launching){launching=false;phase='';shade();notice('Home waters','You can explore freely or set sail again.',3.8);return}
    setSound(true);
    const i=sailing()?-1:nearby(g);
    if(i>=0){
       if(g.ring&&g.run-g.ring.time<.29)return;
       g.ring={i,time:g.run};
       if(activeSound)voice.cue(instruments[i][2]);api.paint();return
    }
    if(g.exploring)return;
    if(g.phase==='lit'&&g.release!==null&&distance(target())<5.1){reset(true);shade();return}
    nav.action();api.paint()
 }
 function eye(){
    if(S.busy)return;
    if(sailing()){bow=!bow;aim=pitch=0;zoom=1;blend=1;id('switchEye').title=bow?'Chase view (V)':'Bow view (V)'}
    else knelt=!knelt;
    api.paint()
 }
 function mute(){activeSound=!activeSound;setSound(true)}
 id('gameSound').onclick=mute;
 id('explore').onclick=()=>explore('hall',true);
 id('walkTo').onchange=e=>{if(e.target.value)explore(e.target.value,true);e.target.value=''};
 id('begin').onclick=act;id('use').onclick=act;
 id('returnGame').onclick=()=>{if(S.busy)return;history.replaceState(null,'','#play');enter()};
 id('openGallery').onclick=id('gallery').onclick=gallery;
 id('dismissGame').onclick=id('resume').onclick=resume;id('pauseGame').onclick=pause;
 id('reset').onclick=()=>{reset(false);resume()};
 id('again').onclick=()=>reset(true,next());id('wander').onclick=free;
 id('switchEye').onclick=eye;id('expand').hidden=!document.fullscreenEnabled;
 id('expand').onclick=async()=>{try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());copy(id('expand'),document.fullscreenElement?'Windowed':'Fullscreen')}catch{}};
 id('timeOfDay').onclick=()=>{
   twilight=twilight===null?0:twilight===0?1:twilight===1?1.9:null;
   copy(id('timeOfDay'),'Light · '+(twilight===null?'Natural':twilight===0?'Daylight':twilight===1?'Sunset':'Dusk'));api.paint()
 };
 const graphics=id('resolution');
 for(const opt of Array.from(graphics.options)){
   if((opt.value==='8k'&&(!api.capable||touch.matches||api.maxSurface<7680))||(Number(opt.value)&&(touch.matches||Number(opt.value)>api.maxSurface))||(opt.value==='native'&&touch.matches))opt.remove()
 }
 graphics.value=S.quality;
 graphics.onchange=()=>{S.quality=graphics.value;api.size()};
 async function frame(w){
   if(S.busy)return;
   menu.close();await api.save(w);
   if(S.game&&!menu.open)menu.showModal()
 }
 id('gameCapture').onclick=()=>frame(7680);id('game4').onclick=()=>frame(3840);
 menu.addEventListener('cancel',e=>{e.preventDefault();resume()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.game&&g.phase!=='ready')pause();setSound()});
 window.addEventListener('blur',()=>{if(active())pause();else clear()});
 // Use the same physical movement cluster on different keyboard layouts.
 const binding=e=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
 const kd=e=>{
   if(!S.game||S.busy||e.altKey||e.ctrlKey||e.metaKey||menu.open)return;
   const k=binding(e);
   if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
   if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','c','v','r','m','escape',' ','enter','p'].includes(k))return;
   e.preventDefault();
   if(e.repeat)return;
   if(k==='escape'||k==='p'){pause();return}
   if(k==='m'){mute();return}
   if(k==='r'){if(active())center();return}
   if(k==='e'||k==='enter'||k===' '){act();return}
   if(g.phase==='ready'&&(k==='arrowleft'||k==='arrowright')){changeShip(k==='arrowleft'?-1:1);return}
   if(g.phase==='ready'&&['w','arrowup','a','d'].includes(k))act();
   if(k==='v'||k==='c'){if(active()&&!launching&&(sailing()?k==='v':k==='c'))eye();return}
   keys.add(k)
 };
 document.addEventListener('keydown',kd);
 document.addEventListener('keyup',e=>keys.delete(binding(e)));
 function center(){
   aim=pitch=0;zoom=1;walkPitch=0;api.paint()
 }
 function lookAround(dx,dy){
   if(launching)return;
   const gain=(sailing()&&!bow?1:Math.min(1,zoom))/(1+focus);
   dx*=gain;dy*=gain;
   if(sailing()){
     // Ship heading grows to port. In chase view, lowering the eye looks up.
     aim=wrap(aim-dx);
     pitch=bow?clamp(pitch-dy,-1.39,1.46):clamp(pitch+dy,-.414,.779)
   }else{
     g.yaw=wrap(g.yaw+dx);walkPitch=clamp(walkPitch-dy,-1.49,1.49)
   }
   api.paint()
 }
 canvas.addEventListener('wheel',e=>{
   if(!active()||launching||e.ctrlKey||e.metaKey)return;
   const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
   zoom=clamp(zoom*Math.exp(.001*units*e.deltaY),.46,1.22);e.preventDefault();api.paint()
 },{passive:false});
 const pad=id('stick');
 function steer(e){
   if(stick!==e.pointerId)return;
   const rect=pad.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;
   const d=Math.max(31,Math.hypot(dx,dy));
   stickX=dx/d;stickY=-dy/d;
   pad.firstElementChild.style.transform='translate('+(31*stickX)+'px,'+(-31*stickY)+'px)'
 }
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick=e.pointerId;steer(e)};
 pad.onpointermove=steer;
 pad.onlostpointercapture=()=>{stick=null;stickX=stickY=0;pad.firstElementChild.style.transform='none'};
 id('brake').onpointerdown=e=>{id('brake').setPointerCapture(e.pointerId);braking=fast=true};
 id('brake').onlostpointercapture=()=>{braking=fast=false};
 const down=k=>Number(keys.has(k));
 function step(dt,peers){
   lower=reduced.matches?Number(knelt):mix(lower,Number(knelt),1-Math.exp(-dt*18));
   const close=mouse.focusing()&&!launching?1:0;
   focus=reduced.matches?close:mix(focus,close,1-Math.exp(-dt*24));
   if(launching&&(keys.size||stick))act();
   if(g.phase==='sail')blend=clamp(blend+dt/1.48);
   const ship=sailing();
   const sides=down('d')-down('a')+stickX,arrows=down('arrowright')-down('arrowleft');
   nav.step(dt,{
       brake:braking,fast:fast||down('shift')>0,
       forward:reveal?0:clamp(stickY+down('w')+down('arrowup')-down('s')-down('arrowdown'),-1,1),
       turn:reveal?0:clamp(ship?-(arrows+sides):arrows,-1,1),
       strafe:reveal||ship?0:clamp(sides,-1,1)
   },peers);
   if(reveal&&g.celebrate>2.98){root.classList.add('finished');id('victory').hidden=false}
   if(g.phase==='sail'&&distance(target())<55&&!tipStamp){tipStamp=1;notice('Ease into the landing',touch.matches?'Hold Slow to reef the sail. Tie up beside the pier.':'Hold S to slow down. Press E to tie up by the pier.',4.3)}
   if(activeSound&&initiated)voice.step(g)
 }
 function view(mobile){
   let eye,look,fov;
   const aspect=camera.aspect,portrait=smooth(1.4,.48,aspect);
   if(sailing()){
      const anchor=ships[g.ship],a=g.yaw+aim,p=anchor.position;
      const nearShore=1-smooth(126,330,g.z);
      const alt=clamp(.503+pitch,.089,1.282);
      const follow=57.72*(.44+.56*zoom)*(1-.021*portrait);
      const heave=reduced.matches?0:p.y*.256;
      // Keep the sightline parallel to the course and look past the sails.
      const side=follow*(.23-.15*portrait),x=p.x-side*cos(a),z=p.z+side*sin(a);
      eye=v(x+sin(a)*follow*cos(alt),heave+.91+sin(alt)*follow,z+cos(a)*follow*cos(alt));
      look=v(x-28*sin(a),8.1+pitch*4+1.4*nearShore,z-28*cos(a));
      fov=48.4+12.9*portrait+g.speed*.169+5.32*nearShore;
      if(bow){
        eye=anchor.localToWorld(v(-1.88,5.06,-8.61));
        look=eye.clone().add(v(-sin(a)*cos(pitch),sin(pitch+.001),-cos(a)*cos(pitch)).multiplyScalar(81));
        fov=(62+portrait*16)*zoom
      }else if(blend<1){
         const heading=Math.atan2(g.course.x+18,g.course.z)-Math.atan2(90,389);
         const t=smooth(0,1,blend),b=aim-.151+.106*portrait+heading;
         const wide=84+3*portrait;
         const from=v(p.x+sin(b)*wide*cos(pitch),15.41+heave+sin(pitch)*(pitch<0?28:wide),p.z+cos(b)*wide*cos(pitch));
         const local=-25.3,h=heading+aim;
         const to=v(p.x+local*cos(h)-112*sin(h),11.14+6.52*portrait,p.z-112*cos(h)-local*sin(h));
         eye=from.lerp(eye,t);look=to.lerp(look,t);
         fov=mix(23.24+18.65*portrait,fov,t)
      }
   }else if(launching){
      const t=clamp((g.run-g.release)/16),e=smooth(0,1,t);
      eye=v(7.46-4.55*e,1.39+2.89*e,104.03+6.43*e);
      look=v(-2.03-18.4*e,3.105+3.23*e,121.77+14.18*e);
      fov=54+18*portrait
   }else if(reveal){
      const a=clamp(g.celebrate/13);
      eye=v(36.59+4.14*a,8.43+3.19*a,46.12+4.54*a);
      look=v(-2.3,23.39+2.14*a,7.05);
      fov=64+portrait*14
   }else{
      const bob=reduced.matches?0:.024*sin(g.stride*8.2),height=mix(1.624,.786,lower)+bob;
      eye=v(g.x,height+ground(g.x,g.z),g.z);
      look=eye.clone().add(v(sin(g.yaw)*cos(walkPitch),sin(walkPitch),-cos(g.yaw)*cos(walkPitch)).multiplyScalar(5.46));
      fov=(63+11*portrait)*zoom
   }
   if(focus>.001)fov=360/PI*Math.atan(Math.tan(fov*PI/360)/(1+focus));
   return {eye,target:look,fov,min:.12,max:1400}
 }
 function pin(i,coords,y,name,active){
   const {div,title,label}=pins[i],dist=distance(coords);
   if(!active||dist<2.4||!S.game){div.hidden=true;return}
   const p=v(coords[0],y,coords[1]).project(camera);
   if(p.z>1||p.z<0||Math.abs(p.x)>.968||p.y<-.66||p.y>.71){div.hidden=true;return}
   div.hidden=false;
   copy(title,name);copy(label,Math.round(dist)+' m');
   div.style.transform='translate('+Math.round(innerWidth*(1+p.x)/2)+'px,'+Math.round(innerHeight*(1-p.y)/2)+'px) translate(-50%,-100%)'
 }
 function hud(){
   const sea=sailing(),t=target(),d=distance(t),finish=g.phase==='lit',wish=finish&&g.release===null;
   root.classList.toggle('offering',launching);
   if(phase!==g.phase){
      phase=g.phase;root.dataset.stage=phase;
      copy(id('chapter'),sea?'I   ·   The homecoming':phase==='foot'?'II   ·   The south gate':!finish?'III   ·   The offering':'Konark   ·   Free roam');
      copy(id('goal'),sea?'Reach the jetty':phase==='foot'?'Meet the lamp keeper':!finish?'Light the temple lamps':wish?'Launch a little boat':'Explore the precinct');
      id('navGear').hidden=!sea;id('heading').hidden=finish&&!wish;
      id('keys').innerHTML=sea?'<span>Steer <kbd>A</kbd><kbd>D</kbd></span><span>Raise / lower sail <kbd>W</kbd><kbd>S</kbd></span><span>View <kbd>V</kbd> &nbsp; Recenter <kbd>R</kbd></span>':'<span>Move <kbd>WASD</kbd></span><span>Run <kbd>Shift</kbd> &nbsp; Crouch <kbd>C</kbd></span>';
      copy(id('brake'),sea?'Slow':'Run');id('switchEye').title=sea?'Change view (V)':'Crouch (C)';
      id('updates').style.opacity=useTimer>g.run?'1':'0';
   }
   if(g.phase==='ready')return;
   if(g.exploring){
     copy(id('goal'),place(g.x,g.z));copy(id('progressText'),'');copy(id('timeScore'),'');
     id('heading').hidden=id('sideMark').hidden=true;
     for(const pin of pins)pin.div.hidden=true;
     const i=nearby(g);id('use').hidden=i<0;
     if(i>=0){
        id('use').classList.add('urgent');
        copy(id('use').lastElementChild,instruments[i][2]==='bell'?'Ring bell':'Play drum')
     }
     return
   }
   if(g.run>useTimer)id('updates').style.opacity='0';
   copy(id('progressText'),(finish&&!wish?'':Math.round(d)+' m  ·  ')+g.cargo+' / 3 parcels');
   copy(id('timeScore'),elapsed(finish?g.time:g.run));
   // Steering compass stays relative to the bow. Off-screen prompts follow
   // the camera, even looking straight back toward the rest of the fleet.
   const relative=wrap(Math.atan2(t[0]-g.x,g.z-t[1])+(sea?g.yaw:-g.yaw));
   const bearing=sea?wrap(relative+aim):relative;
   id('bearing').style.left=(50+clamp(relative/.982,-1,1)*37)+'%';
   id('ticks').style.backgroundPosition=(sea?g.yaw:-g.yaw)*128+'px bottom';
   const label=sea||wish?'Jetty':phase==='foot'?'Keeper':'Lamp';
   const track=(!finish||wish)&&!launching;
   pin(0,t,sea?7.15:ground(...t)+2.115,label,track);
   const side=id('sideMark');
   side.hidden=!track||!pins[0].div.hidden||Math.abs(bearing)<.27||d<(sea?18:3.6);
   if(!side.hidden){
      const left=bearing<0;
      side.style.left=left?'var(--edge)':'auto';
      side.style.right=left?'auto':'var(--edge)';
      copy(side,left?'◂  '+label:label+'  ▸')
   }
   const parcels=g.parcels;
   for(let i=0;i<parcels.length;i++)pin(i+1,parcels[i],3.73,(g.run-g.lastCall<6?['Silk','Spices','Cotton'][i]:''),sea&&!g.found[i]&&(g.run-g.lastCall<6||distance(parcels[i])<136));
   let action,urgent=false;
   if(sea){
     copy(id('knots'),(g.speed*1.94384).toFixed(1));
     copy(id('sailText'),(g.brake?'Reefing':g.throttle===0?'Sail down':'Sail '+Math.round(g.power*100)+'%'));
     id('windNeedle').setAttribute('transform','rotate('+((g.yaw-g.wind)*180/PI)+')');
     if(nav.canDock()){action='Tie up & go ashore';urgent=true}
     else if(d<27)action='Lower sail';
     else action=g.run-g.lastCall<7?'Conch · '+Math.ceil(7-g.run+g.lastCall):'Sound conch'
   }else if(!finish){
     urgent=d<(phase==='foot'?3.67:2.49);
     action=!urgent?'Show way':phase==='foot'?'Take the flame':'Light the lamps'
   }else{
      urgent=d<5.1;action=launching?'Back to shore':urgent?(wish?'Float a boat':'Sail again'):'Find the fleet'
   }
   const i=sea?-1:nearby(g);
   if(i>=0&&!launching){urgent=true;action=instruments[i][2]==='bell'?'Ring bell':'Play drum'}
   id('use').classList.toggle('urgent',urgent);copy(id('use').lastElementChild,action);
   id('use').hidden=reveal;
 }
 function fixed(){
   // Leave the title still for reduced motion. Direct input still updates it.
   return reduced.matches&&g.phase==='ready'
 }
 return {g,sailing,enter,explore,leave,view,step,hud,light:()=>twilight??nav.level(),reduced:fixed}
}

