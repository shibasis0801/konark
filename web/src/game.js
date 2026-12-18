import {story,begin,work,canWork,beat,crossing,directions,ferry} from './home.js';
import {starts,place,nearby,instruments,offerPrompt,offering} from './plan.js';
import * as T from 'three';
import {v,clamp,PI,sin,cos,mix,smooth} from './geometry.js';
import {ports} from './fleet.js';
import {navigation} from './navigation.js';
import {ground} from './harbour.js';
import {signalFleet} from './signals.js';
import {voices} from './sound.js';
import {mouseLook} from './mouselook.js';
import {handheld,able,shell,owner,android,fullscreen,mark,awake,buzz,weary} from './stage.js';
import {thumbs} from './touch.js';
import {motion} from './sensors.js';

const id=x=>document.getElementById(x);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const elapsed=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const wrap=a=>Math.atan2(sin(a),cos(a));
const copy=(node,txt)=>{if(node.textContent!==txt)node.textContent=txt};
const storeKey='konark.v3.best',checkKey='konark.v3.checkpoint',bindKey='konark.v3.keys';
// Actions that can be moved to another key. The arrows, Enter, Space, Esc and P stay where they are.
const actions=[['left','Steer or step left','a'],['right','Steer or step right','d'],['up','Raise sail or walk on','w'],['down','Lower sail or step back','s'],
 ['act','Interact','e'],['run','Run','shift'],['view','Bow view','v'],['crouch','Crouch','c'],['center','Recentre the view','r'],['mute','Sound','m']];
const defaults=Object.fromEntries(actions.map(([name,,key])=>[name,key]));
const assignable=k=>/^[a-z0-9]$/.test(k)||['shift','capslock','backspace',',','.','/',';','[',']','-','='].includes(k);
const keyName=k=>k.length===1?k.toUpperCase():k==='capslock'?'Caps':k[0].toUpperCase()+k.slice(1);
export function gameplay(S,api){
 const {ships,camera,canvas}=api,menu=id('pauseMenu'),root=id('voyage'),keys=new Set(),voice=voices();
 const guide=directions(),nav=navigation(event),{g,sailing,target,distance}=nav;
 const credits=id('gameCredits'),creditRoll=id('creditRoll'),tabs=Array.from(id('creditNav').children);
 let section=0;
 function readCredits(n){
   section=(n+tabs.length)%tabs.length;
   tabs.forEach((btn,i)=>{
     btn.setAttribute('aria-pressed',String(i===section));
     id(btn.getAttribute('aria-controls')).hidden=i!==section
   });
   creditRoll.scrollTop=0;
   tabs[section].scrollIntoView({block:'nearest',inline:'nearest'})
 }
 tabs.forEach((btn,i)=>btn.onclick=()=>readCredits(i));
 id('credits').onclick=()=>{credits.showModal();readCredits(0)};
 id('backCredits').onclick=()=>credits.close();
 credits.onclose=()=>{if(menu.open)id('credits').focus({preventScroll:true})};
 credits.addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();readCredits(section+(e.key==='ArrowRight'?1:-1));tabs[section].focus()
   }
   e.stopPropagation()
 });
 let phase='',showDirect=false,useTimer=-1,bow=false,aim=0,pitch=0,focus=0;
 let activeSound=true,initiated=false,lastAudio=false,twilight=null,zoom=1;
 let launching=false,blend=0,walkPitch=0,knelt=false,lower=0,best=null,reveal=false,tipStamp=0;
 let haste=0,pressing=false,vigil=false,asking=false,settled=0,stooped=null,windowed=false;
 let gustTip=false,skiffTip=false,greeted=false;
 let joypad=null,padUsed=false,padTurn=0,padMove=0,padSail=0,padSlow=false,padRun=false,padLoop=0,padStamp=0;
 const queue=[],padHeld=[];
 const active=()=>S.game&&S.playing&&!menu.open&&!S.busy&&g.phase!=='ready'&&!reveal;
 // Played with the thumbs, on the glass.
 const byTouch=()=>root.dataset.mouse==='touch';
 // Keys. What is stored is checked before use, since it may be older than this build.
 let bound={...defaults},inverse={},rebinding=null;
 try{
   const kept=JSON.parse(localStorage.getItem(bindKey));
   for(const [name] of actions)if(typeof kept?.[name]==='string'&&assignable(kept[name]))bound[name]=kept[name];
   if(new Set(Object.values(bound)).size!==actions.length)bound={...defaults}
 }catch{}
 const remap=()=>{inverse=Object.fromEntries(actions.map(([name,,key])=>[bound[name],key]))};
 remap();
 // The rest of the game reads the original letters, whatever key now sends them.
 const letters=Object.values(defaults);
 const canon=k=>Object.hasOwn(inverse,k)?inverse[k]:letters.includes(k)?null:k;
 const K=name=>keyName(bound[name]);
 // Checkpoints: the voyage as it stood at the last parcel, tow or landing.
 const kept=()=>{try{return JSON.parse(localStorage.getItem(checkKey))}catch{return null}};
 const offer=()=>{id('resumeVoyage').hidden=!kept()};
 function save(){
   if(g.exploring||(!['sail','foot','flame'].includes(g.phase)&&!story[g.part]))return;
   try{localStorage.setItem(checkKey,JSON.stringify(nav.snapshot()))}catch{}
   offer()
 }
 function forget(){try{localStorage.removeItem(checkKey)}catch{}offer()}
 const mouse=mouseLook(canvas,{active,turn:lookAround,interact:act,center,pause,pinch:by=>{if(!launching){zoom=clamp(zoom/by,.46,1.22);api.paint()}}});
 const thumb=thumbs({sea:sailing,jump:hop,crouch:()=>{if(active()&&!launching&&!sailing())eye()}});
 // The device's own turning looks around, and its tilt steers.
 const sense=motion({look:(right,up)=>{if(active()&&!launching)lookAround(right,-up)}});
 const keyFor=i=>i?storeKey+'.'+i:storeKey;
 const results=ports.map((_,i)=>{try{return JSON.parse(localStorage.getItem(keyFor(i)))||null}catch{return null}});
 const dots=ports.map(()=>id('fleetDots').appendChild(document.createElement('i')));
 const tally=()=>results.filter(Boolean).length;
 const origin=()=>ports[g.ship][0];
 const from=i=>(i===2||i===6?'the ':'')+ports[i][0];
 function select(){
   S.index=g.ship;best=results[g.ship];
   copy(id('courseName'),origin());
   copy(id('shipName'),g.course.name+'  ·  '+g.course.parcels[0][2]);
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
 const pins=Array.from({length:5},(_,i)=>{
    const div=document.createElement('div');div.className='pin'+(i?' optional':'');
    const title=document.createElement('b'),label=document.createElement('span');
    div.append(title,label);id('targets').appendChild(div);
    return {div,title,label}
 });
 id('sunMark').innerHTML=id('mark').innerHTML;
 id('creditMark').innerHTML=id('mark').innerHTML;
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
   if(type==='conch'){
     const right=camera.matrixWorld.elements;
     g.replies=signalFleet(g,ships,right[0],right[8])
   }
   if(activeSound)voice.cue(type,g.replies);
   switch(type){
     case 'hoist':
       blend=reduced.matches?1:0;
       document.activeElement?.blur();mouse.request();save();
       notice('Home from '+from(g.ship),byTouch()?(sense.live&&sense.steer?'Tilt to steer, or swing the oar with your left thumb.':'Swing the oar with your left thumb to steer.')+' Slide the sail lever to set your speed.':(padUsed?'Left stick steers. RT raises the sail and LT lowers it, as far as you choose.':K('left')+' and '+K('right')+' steer. Hold '+K('up')+' or '+K('down')+' to set how much sail she carries.'),6.2);
       queue.push({at:g.run+7.4,top:'Set your own pace',line:'More sail is more speed. Sail close to drifting cargo to recover it.',time:4.8});break;
     case 'conch':notice('The fleet answers','The lookouts are marking lost cargo.',2.76);break;
     case 'land':rumble(.3*clamp(g.thud/3.6),.2,80);break;
     case 'reef':notice('Sail lowered','Drift within 18 m of the pier and tie up.');break;
     case 'bump':notice(txt,'',2.21);rumble(clamp(.25+g.impact/9),.3,clamp(g.impact/8)*260+90);break;
     case 'salvage':notice(txt+' recovered',g.cargo===3?'Every parcel is aboard. Make for the jetty.':g.cargo+' of 3 parcels aboard',3.4);rumble(0,.45,90);save();break;
     case 'spill':notice(txt+' went over the side','It is afloat astern. Come about to recover it.',5.2);rumble(1,.7,420);break;
     case 'tow':notice('Line aboard','The skiff is in tow. She will slow you, so bring her in to the jetty.',5);rumble(.3,.5,160);save();break;
     case 'part':notice('The tow line has parted','The skiff is adrift astern. Come about and pass another line.',5.2);rumble(1,.7,420);break;
     case 'moor':
       S.view='foot';bow=false;aim=0;pitch=0;zoom=1;walkPitch=.107;knelt=false;lower=0;
       clear();shade();rumble(.5,.3,220);
       notice(['Made fast','A steady landing','A clean landing · the crew cheer'][g.landing],byTouch()?'Your left thumb walks, and runs past the ring. Drag to look'+(sense.live&&sense.look?', or turn the device.':'.'):(padUsed?'Left stick to walk · Right stick to look · RT to run · A to jump':K('up')+K('left')+K('down')+K('right')+' to walk · Mouse to look · '+K('run')+' to run · Space to jump'),4.7);
       queue.push({at:g.run+4.9,top:g.rescued?'The fisher is home':'Tapoi is waiting',line:'Join her on the pier, or walk straight to the lamp keeper at the south gate.',time:4.6});
       save();break;
     case 'take':notice('“Welcome home from '+from(g.ship)+'.”','The lamp keeper hands you the flame. Take it up the steps.',4.35);save();break;
     case 'guide':notice(g.phase==='foot'?'Find the keeper at the gate':'Climb the central stair','Follow the gold diamond',2.25);break;
     case 'light':{
       clear();shade();aim=pitch=0;g.yaw=PI;walkPitch=-.16;
       notice('The lamps catch, one by one','Tapoi is binding a little boat for the fleet. Meet her at the boat shed.',5);
       save();break
     }
     case 'wish':{
       const score=Math.round(400+g.cargo*150+Math.max(0,100-g.ashore)*3.5+[0,50,110][g.landing]+(g.rescued?220:0));
       const record=g.ashore>0&&(!best||score>best.score);
       forget();
       if(record){
         best=results[g.ship]={score,cargo:g.cargo,time:g.run,rescued:g.rescued};
         try{localStorage.setItem(keyFor(g.ship),JSON.stringify(best))}catch{}
       }
       copy(id('again'),'Sail from '+from(next()));
       copy(id('victory').querySelector('b'),tally()===7?'All seven home':'Home at last');
       copy(id('winTop'),g.ashore===0?'Bali Jatra':(record?'New best':'Voyage complete')+'  ·  '+score+' points');
       copy(id('victory').querySelector('p'),g.ashore===0?'The seven sails are bound for open water.':elapsed(g.run)+'  ·  '+g.cargo+' of 3 parcels saved'+(g.rescued?'  ·  a fisher brought home':'')+(g.landing===2?'  ·  a clean landing':'')+'  ·  '+tally()+' of 7 ships home');
        launching=true;g.yaw=PI;walkPitch=-.284;clear();shade();
       aim=pitch=0;
       notice('Kartika Purnima','“The wind has turned. Come home to me again.”',6.4);
       queue.push({at:g.run+6.8,top:'Bali Jatra',line:'Seven sails on the morning tide. A little boat for each of them.',time:6.3});break
     }
     case 'home':notice('Home from '+from(g.ship),g.release===null?'Return through the south gate to float a little boat.':'Come back to the jetty to sail again.');break
   }
 }
 function clear(){
   keys.clear();mouse.clear();thumb.clear();focus=0;padTurn=padMove=padSail=0;padSlow=padRun=false
 }
 function enter(){
    if(menu.open)menu.close();clear();api.sound(false);api.enter();phase='';setSound();
    document.activeElement?.blur();mouse.request();api.paint()
 }
 function explore(key='hall',gesture=false){
    if(S.busy||!Object.hasOwn(starts,key))return false;
    if(menu.open)menu.close();
    const carrying=g.phase==='lit'&&g.carrying,offered=g.phase==='lit'&&g.offered!==null;
    clear();nav.reset(g.ship);
    g.carrying=carrying;g.offered=offered?-10:null;
    const [x,z,yaw,angle]=starts[key];
    Object.assign(g,{x,z,yaw,exploring:key!=='tapoi',phase:key==='tapoi'?'foot':'lit',celebrate:key==='tapoi'?0:12});
    queue.length=0;
    if(key==='tapoi')begin(g);
    reveal=launching=knelt=false;lower=0;zoom=1;walkPitch=angle;phase='';useTimer=-1;
    if(carrying&&key==='hall'){
      g.yaw=Math.atan2(offering[0]-x,z-offering[1]);walkPitch=-.325
    }
    id('victory').hidden=true;root.classList.remove('finished');
    if(!S.game){api.sound(false);api.enter()}
    S.view='foot';S.playing=true;document.activeElement?.blur();
    setSound(gesture);
    if(key==='tapoi')notice('The seventh sail','Your sister has waited on this shore all through the rains.',4.6);
    if(gesture){mark('#'+key);mouse.request()}
    api.paint();return true
 }
 function leave(){
    if(S.busy)return;
    if(menu.open)menu.close();clear();mouse.release();api.leave();setSound()
 }
 function gallery(){
   leave();mark('#landfall')
 }
 function reset(start=false,ship=g.ship){
   if(g.exploring)mark('#play');
   if(menu.open)menu.close();clear();if(!start)mouse.release();nav.reset(ship);select();blend=0;useTimer=-1;phase='';tipStamp=0;
   gustTip=skiffTip=greeted=false;queue.length=0;forget();
   aim=0;pitch=0;zoom=1;reveal=false;launching=false;bow=false;walkPitch=0;knelt=false;lower=0;
   S.view='sail';S.playing=true;id('victory').hidden=true;root.classList.remove('finished');
   if(start)act();api.paint()
 }
 // Put the voyage back as it stood at the last parcel, tow or landing.
 function recall(){
   const data=kept();
   if(!data||S.busy||!S.game)return;
   if(menu.open)menu.close();
   clear();
   if(!nav.restore(data)){forget();return}
   select();blend=1;useTimer=-1;phase='';tipStamp=1;gustTip=skiffTip=true;greeted=false;queue.length=0;
   aim=pitch=0;zoom=1;reveal=launching=bow=knelt=false;lower=0;walkPitch=g.phase==='sail'?0:.107;
   S.view=g.phase==='sail'?'sail':'foot';S.playing=true;id('victory').hidden=true;root.classList.remove('finished');
   setSound(true);shade();
   notice('Back at the last checkpoint',story[g.part]?.goal??(g.phase==='sail'?g.cargo+' of 3 parcels aboard'+(g.skiff.state==='tow'?' · skiff in tow':''):g.phase==='foot'?'Find the keeper at the gate.':'Carry the flame up the south steps.'),4.4);
   document.activeElement?.blur();mouse.request();api.paint()
 }
 function resume(){
   if(menu.open)menu.close();S.playing=true;clear();setSound(true);api.paint();
   document.activeElement?.blur();mouse.request()
 }
 function pause(){
   if(!S.game||menu.open||S.busy)return;
   S.playing=false;clear();mouse.release();setSound();
   if(story[g.part])save();
   id('shortcut').hidden=!story[g.part]||g.part>=10||g.part===2;
   id('walkTo').hidden=!g.exploring||handheld;
   if(handheld)id('walkList').hidden=!g.exploring;
   id('flipScreen').hidden=!shell||shell.angle()===0||sense.live;showSense();
   copy(picture,'Picture · '+(api.light()?'Light':'Full'));
   for(const show of steps)show();
   id('checkpoint').hidden=g.exploring||g.phase==='ready'||!kept();
   rebinding=null;id('keyMap').hidden=true;id('controls').setAttribute('aria-expanded','false');
   copy(id('missionBrief'),g.exploring?'The western passage leads to the sanctum. The dance pavilion stands beyond the east steps. Cross the outer gates to visit the village.':'Bring the ship from '+from(g.ship)+' to the jetty. Recover the lost cargo, and throw a line to the fisher adrift if you can spare the time. Dark, ruffled water marks a gust. Come alongside slowly: a hard knock sends cargo over the side. Ashore, meet Tapoi on the pier or walk directly to the lamp keeper.');
   commandText();
   copy(id('record'),best?origin()+'  ·  '+best.score+' points  /  '+elapsed(best.time)+'  /  '+best.cargo+' parcels':'');
   if(fluid?.isConnected){
     const hz=api.refresh();
     fluid.hidden=fluid.disabled=hz<=60&&S.quality!=='fluid';
     copy(fluid,'Graphics · '+Math.max(60,hz)+' fps')
   }
   if(story[g.part]){
     const part=story[g.part];
     copy(id('missionBrief'),part.goal+'. '+(g.part===2?'Push forward for a steady stroke, or pull in time with the blades for speed':beat(g)?.hint||'Follow the gold marker through the gates and doorways')+'.'+' Progress saved.');
   }else if(g.phase==='lit'&&g.offered===null){
     id('missionBrief').textContent+=g.carrying?' Leave the carved elephant on the right-hand stand inside the great hall.':' In the shore market, a wooden elephant waits to be carried to the temple.'
   }
   menu.showModal()
 }
 function free(){
   reveal=launching=false;phase='';queue.length=0;shade();
   id('victory').hidden=true;root.classList.remove('finished');
   g.yaw=PI;walkPitch=-.171;clear();document.activeElement?.blur();mouse.request();
   notice('Home waters','Stay to watch the fleet depart, or sail again.',4.3)
 }
 function act(){
    if(!S.game||menu.open||S.busy)return;
    if(reveal||launching){free();return}
    setSound(true);
    if(story[g.part]&&canWork(g)){
      const part=g.part,out=work(g);
      if(!out)return;
      if(out.done){nav.action();api.paint();return}
      if(activeSound)voice.cue(out.cue);
      if(part===8)g.ring={i:2,time:g.run};
      if(part===9)g.ring={i:1,time:g.run};
      if(out.advance){
        queue.length=0;
        if(g.part===2){clear();shade();aim=pitch=0;g.vx=g.vz=g.air=g.lift=0;knelt=false}
        if(part===9){g.yaw=PI/2;walkPitch=-.042;shade()}
        if(part===6)g.poured=g.run;
        notice(part===0||part===10?'Tapoi':part===9?'Light the temple lamps':story[g.part].goal,out.line,4.5);
        rumble(.21,.37,185);save()
      }else{
        rumble(out.good?.22:.08,out.good?.42:.12,73);
        if(g.part!==2)save()
      }
      api.paint();return
    }
    if(g.phase==='foot'&&g.part<=1&&distance(target())<3.67||g.part===10&&distance(target())<5.1){
      queue.length=0;nav.action();api.paint();return
    }
    if(offerPrompt(g)){
      if(g.carrying){
        g.carrying=false;g.offered=g.run;g.ring={i:0,time:g.run};
        if(activeSound)voice.cue('bell');
        rumble(.24,.48,235);
        notice('For a safe return','The lamps are lit. Your elephant will stay here in the great hall.',5.4)
      }else{
        g.carrying=true;rumble(.09,.21,105);
        if(activeSound)voice.cue('salvage');
        notice('A gift for the temple','Take the south steps. Leave the carving on the right inside the great hall.',6.5)
      }
      api.paint();return
    }
    const i=sailing()?-1:nearby(g);
    if(i>=0){
       if(g.ring&&g.run-g.ring.time<.29)return;
       g.ring={i,time:g.run};
       if(activeSound)voice.cue(instruments[i][2]);api.paint();return
    }
    if(g.exploring)return;
    if(story[g.part]&&!showDirect){notice(story[g.part].goal,'Follow the gold marker. It turns at gates and stairs.',3);return}
    if(g.phase==='lit'&&g.release!==null&&distance(target())<5.1){reset(true);shade();return}
    nav.action();api.paint()
 }
 function eye(){
    if(S.busy)return;
    if(sailing()){bow=!bow;aim=pitch=0;zoom=1;blend=1;id('switchEye').title=bow?'Chase view (V)':'Bow view (V)'}
    else knelt=!knelt;
    api.paint()
 }
 // A jump on foot. From a crouch the same key stands the walker up first.
 function hop(){
    if(!active()||launching||sailing()||g.part===2)return;
    if(knelt){knelt=false;api.paint();return}
    nav.jump()
 }
 function mute(){activeSound=!activeSound;setSound(true)}
 // A tap that starts or resumes play is the moment a phone may be asked for
 // its sense of movement, and for a screen held on its side.
 function showSense(){
   const look=id('motionLook'),steer=id('tiltSteer');
   look.parentElement.hidden=steer.parentElement.hidden=!sense.offered;
   look.checked=sense.look&&!sense.refused;steer.checked=sense.steer&&!sense.refused;
   look.disabled=steer.disabled=sense.refused
 }
 function engage(){
   if(!handheld)return;
   // The system's question may take the window's attention for a moment.
   asking=true;settled=performance.now()+1500;
   sense.ask().then(()=>{asking=false;settled=performance.now()+700;showSense();phase=''});
   // Once the player has left fullscreen it is theirs to ask for again.
   if(android&&!windowed&&owner.fullscreenEnabled&&!owner.fullscreenElement)fullscreen(true)
 }
 const tapped=act=>e=>{engage();return act(e)};
 id('gameSound').onclick=mute;
 id('explore').onclick=tapped(()=>explore('hall',true));
 id('walkTo').onchange=e=>{if(e.target.value)explore(e.target.value,true);e.target.value=''};
 id('begin').onclick=tapped(act);id('use').onclick=act;
 id('returnGame').onclick=tapped(()=>{if(S.busy)return;mark('#play');enter()});
 id('openGallery').onclick=id('gallery').onclick=gallery;
 id('dismissGame').onclick=id('resume').onclick=tapped(resume);id('pauseGame').onclick=pause;
 id('reset').onclick=()=>{reset(false);resume()};
 id('resumeVoyage').onclick=id('checkpoint').onclick=tapped(recall);offer();
 id('again').onclick=tapped(()=>reset(true,next()));id('wander').onclick=free;
 id('shortcut').onclick=()=>{
   g.part=-1;phase='';queue.length=0;resume();save();
   notice('Meet the lamp keeper','The gold marker leads to the south gate.',3)
 };
 for(const [name,field] of [['motionLook','look'],['tiltSteer','steer']])id(name).onchange=e=>{
   sense[field]=e.target.checked;sense.save();
   if(e.target.checked)sense.ask().then(showSense)
 };
 showSense();
 id('flipScreen').onclick=()=>shell?.flip();
 // The full picture or the light one. The choice takes a fresh start to apply.
 const picture=id('pictureMode');
 picture.hidden=!handheld||!able;
 picture.onclick=()=>{save();weary(!api.light());location.reload()};
 const steps=[];
 if(handheld){
   // The system would draw a list its own way up, which is not the picture's
   // when that is turned. Step through the choices instead.
   for(const list of document.querySelectorAll('select:not(#walkTo)')){
     const step=document.createElement('button');
     step.type='button';step.id=list.id+'Step';
     const show=()=>copy(step,list.selectedOptions[0]?.textContent??'');
     step.onclick=()=>{
       const open=Array.from(list.options).filter(o=>!o.disabled&&!o.hidden);
       if(!open.length)return;
       list.value=open[(open.indexOf(list.selectedOptions[0])+1)%open.length].value;
       list.dispatchEvent(new Event('change',{bubbles:true}));show()
     };
     list.addEventListener('change',show);list.hidden=true;list.after(step);steps.push(show);
     new MutationObserver(show).observe(list,{childList:true,subtree:true,characterData:true});show()
   }
   // Places to walk to, as buttons.
   const places=document.createElement('div');
   places.id='walkList';places.hidden=true;
   for(const o of Array.from(id('walkTo').options).filter(o=>o.value)){
     const go=document.createElement('button');
     go.type='button';copy(go,o.textContent);go.onclick=tapped(()=>explore(o.value,true));places.append(go)
   }
   id('walkTo').after(places)
 }
 id('switchEye').onclick=eye;id('expand').hidden=!owner.fullscreenEnabled;
 id('expand').onclick=async()=>{await fullscreen();copy(id('expand'),owner.fullscreenElement?'Windowed':'Fullscreen')};
 owner.addEventListener('fullscreenchange',()=>{
   if(!owner.fullscreenElement)windowed=true;
   copy(id('expand'),owner.fullscreenElement?'Windowed':'Fullscreen')
 });
 id('timeOfDay').onclick=()=>{
   twilight=twilight===null?0:twilight===0?1:twilight===1?1.9:null;
   copy(id('timeOfDay'),'Light · '+(twilight===null?'Natural':twilight===0?'Daylight':twilight===1?'Sunset':'Dusk'));api.paint()
 };
 const graphics=id('resolution');
 for(const opt of Array.from(graphics.options)){
   // Every device is offered every choice it can draw, the hands too.
   if(opt.value==='7680'){
     if(api.maxSurface<7680)opt.textContent='Maximum · Fixed';
   }else if((opt.value==='8k'&&(!api.capable||api.maxSurface<7680))||Number(opt.value)>api.maxSurface)opt.remove()
 }
 graphics.value=S.quality;
 graphics.onchange=()=>{S.quality=graphics.value;api.size()};
 // The fast mode is offered once a display quicker than 60 Hz is measured.
 const fluid=Array.from(graphics.options).find(opt=>opt.value==='fluid');
 if(fluid&&!api.capable)fluid.remove();
 try{S.showRate=localStorage.getItem('konark.rate')==='1'}catch{}
 const rate=id('showRate');
 const rateLabel=()=>{copy(rate,'Frame rate · '+(S.showRate?'Shown':'Hidden'));rate.setAttribute('aria-pressed',S.showRate);id('frameRate').hidden=!S.showRate};
 rate.onclick=()=>{S.showRate=!S.showRate;try{localStorage.setItem('konark.rate',S.showRate?'1':'0')}catch{}rateLabel()};
 rateLabel();
 async function frame(w){
   if(S.busy)return;
   menu.close();await api.save(w);
   if(S.game&&!menu.open)menu.showModal()
 }
 id('gameCapture').onclick=()=>frame(7680);id('game4').onclick=()=>frame(3840);
 menu.addEventListener('cancel',e=>{
   e.preventDefault();
   if(rebinding){rebinding=null;keyRows();return}
   resume()
 });
 // Controls: one row for each action. Choose a row, then press the new key.
 const keyMap=id('keyMap');
 function commandText(){
   copy(id('commands'),byTouch()?'At sea: '+(sense.live&&sense.steer?'tilt the device or swing the oar':'swing the oar with your left thumb')+' to steer, and slide the lever to set the sail. Hold it at the bottom to stop.\nOn foot: the left thumb walks, and runs past the ring. Drag to look'+(sense.live&&sense.look?' or turn the device':'')+', pinch to zoom, tap twice to level the view.':'Move the mouse to look · Left click or '+K('act')+' to interact\nHold right click to focus · Scroll to zoom · '+K('center')+' resets the view\n'+K('left')+' / '+K('right')+' to steer · hold '+K('up')+' / '+K('down')+' to raise or lower the sail, as far as you choose · '+K('view')+' for bow view\n'+K('up')+K('left')+K('down')+K('right')+' to walk · '+K('run')+' to run · Space to jump · '+K('crouch')+' to crouch · '+K('mute')+' for sound\nController: left stick to steer and walk · right stick to look · RT and LT for the sail · A to interact');
 }
 function labels(){
   commandText();
   copy(id('use').querySelector('kbd'),padUsed?'A':K('act'));
   id('lockHelp').innerHTML='<span>Sound <kbd>'+K('mute')+'</kbd></span><span>Pause <kbd>Esc</kbd></span>';
   phase=''
 }
 function keyRows(focus=''){
   keyMap.replaceChildren(...actions.map(([name,label])=>{
     const row=document.createElement('button'),what=document.createElement('span'),key=document.createElement('kbd');
     row.type='button';row.dataset.action=name;
     copy(what,label);copy(key,rebinding===name?'Press a key':K(name));row.append(what,key);
     row.setAttribute('aria-label',label+': '+K(name)+'. Activate to change.');
     row.onclick=()=>{rebinding=rebinding===name?null:name;keyRows(name)};
     return row
   }));
   const restore=document.createElement('button');
   restore.type='button';restore.id='keyDefaults';copy(restore,'Restore the original keys');
   restore.onclick=()=>{bound={...defaults};rebinding=null;remap();try{localStorage.removeItem(bindKey)}catch{}labels();keyRows()};
   keyMap.append(restore);
   if(focus)keyMap.querySelector('[data-action='+focus+']')?.focus()
 }
 id('controls').onclick=()=>{
   keyMap.hidden=!keyMap.hidden;rebinding=null;
   id('controls').setAttribute('aria-expanded',String(!keyMap.hidden));
   if(!keyMap.hidden)keyRows()
 };
 document.addEventListener('keydown',e=>{
   if(!rebinding)return;
   e.preventDefault();e.stopPropagation();
   const k=/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase(),name=rebinding;
   rebinding=null;
   if(assignable(k)){
     // A key already in use changes places with the one it replaces.
     const other=actions.find(([n])=>n!==name&&bound[n]===k);
     if(other)bound[other[0]]=bound[name];
     bound[name]=k;remap();clear();
     try{localStorage.setItem(bindKey,JSON.stringify(bound))}catch{}
     labels()
   }
   keyRows(name)
 },true);
 labels();
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.game&&g.phase!=='ready')pause();setSound()});
 window.addEventListener('blur',()=>{
   // Not for the moment the system asks its question, or the screen turns.
   if(asking||performance.now()<settled)return;
   if(active())pause();else clear()
 });
 // Use the same physical movement cluster on different keyboard layouts.
 const binding=e=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
 const kd=e=>{
   if(!S.game||S.busy||e.altKey||e.ctrlKey||e.metaKey||menu.open)return;
   const k=canon(binding(e));
   if(k===null)return;
   if(padUsed){padUsed=false;labels()}
   if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
   if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','c','v','r','m','escape',' ','enter','p'].includes(k))return;
   e.preventDefault();
   if(e.repeat)return;
   if(k==='escape'||k==='p'){pause();return}
   if(k==='m'){mute();return}
   if(k==='r'){if(active())center();return}
   if(k===' '&&active()&&!launching&&!sailing()){hop();return}
   if(k==='e'||k==='enter'||k===' '){act();return}
   if(g.phase==='ready'&&(k==='arrowleft'||k==='arrowright')){changeShip(k==='arrowleft'?-1:1);return}
   if(g.phase==='ready'&&['w','arrowup','a','d'].includes(k))act();
   if(k==='v'||k==='c'){if(active()&&!launching&&(sailing()?k==='v':k==='c'))eye();return}
   keys.add(k)
 };
 document.addEventListener('keydown',kd);
 document.addEventListener('keyup',e=>keys.delete(canon(binding(e))));
 // Controller, in the standard layout: left stick to steer and walk, right
 // stick to look, triggers for the sail, A to act, X for the view, Y to
 // recentre, Start to pause. It is read once a frame while one is connected.
 const dead=n=>Math.abs(n)<.17?0:(n-Math.sign(n)*.17)/.83;
 function rumble(strong,weak,ms){
   if(reduced.matches)return;
   if(!padUsed){if(byTouch())buzz(Math.round(8+ms*.35*Math.max(strong,weak)));return}
   try{joypad?.vibrationActuator?.playEffect?.('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:strong,weakMagnitude:weak})?.catch?.(()=>{})}catch{}
 }
 function focusStep(n){
   const scope=menu.open?menu:!id('victory').hidden?id('victory'):g.phase==='ready'?id('intro'):null;
   if(!scope)return;
   const list=Array.from(scope.querySelectorAll('button,select,input')).filter(el=>!el.disabled&&el.offsetParent!==null);
   if(!list.length)return;
   const i=list.indexOf(document.activeElement);
   list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length].focus()
 }
 function padPoll(now){
   padLoop=requestAnimationFrame(padPoll);
   joypad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected&&p.mapping==='standard')||null;
   if(!joypad){padTurn=padMove=padSail=0;padSlow=padRun=false;return}
   const dt=Math.min(.05,Math.max(0,(now-padStamp)/1000));padStamp=now;
   const down=i=>!!joypad.buttons[i]?.pressed,value=i=>joypad.buttons[i]?.value||0,tap={};
   for(const i of [0,1,2,3,8,9,12,13,14,15]){const on=down(i);tap[i]=on&&!padHeld[i];padHeld[i]=on}
   const lx=dead(joypad.axes[0]||0),ly=dead(joypad.axes[1]||0),rx=dead(joypad.axes[2]||0),ry=dead(joypad.axes[3]||0);
   if(!padUsed&&(lx||ly||rx||ry||value(6)>.2||value(7)>.2||Object.values(tap).some(Boolean))){padUsed=true;labels()}
   padTurn=padMove=padSail=0;padSlow=padRun=false;
   if(!S.game||S.busy||!padUsed)return;
   if(credits.open){
     if(tap[9]||tap[1]||tap[0])credits.close();
     else if(tap[14]||tap[15])readCredits(section+(tap[15]?1:-1));
     else creditRoll.scrollTop+=dt*(ly+ry+Number(down(13))-Number(down(12)))*490;
     return
   }
   if(menu.open){
     const el=document.activeElement;
     if(tap[9]||tap[1])resume();
     else if(tap[12]||tap[13])focusStep(tap[12]?-1:1);
     else if((tap[14]||tap[15])&&el?.tagName==='SELECT'){
       el.selectedIndex=(el.selectedIndex+(tap[15]?1:el.options.length-1))%el.options.length;
       el.dispatchEvent(new Event('change',{bubbles:true}))
     }else if((tap[14]||tap[15])&&el?.type==='range'){
       if(tap[15])el.stepUp();else el.stepDown();
       el.dispatchEvent(new Event('input',{bubbles:true}))
     }else if(tap[0]&&menu.contains(el))el.click();
     return
   }
   if(tap[9]){if(g.phase==='ready')act();else pause();return}
   if(!id('victory').hidden){
     if(tap[12]||tap[13])focusStep(tap[12]?-1:1);
     else if(tap[0])(id('victory').contains(document.activeElement)?document.activeElement:id('wander')).click();
     else if(tap[1])id('wander').click();
     return
   }
   if(g.phase==='ready'){
     if(tap[14])changeShip(-1);
     if(tap[15])changeShip(1);
     if(tap[12]||tap[13])focusStep(tap[12]?-1:1);
     if(tap[0]){const el=document.activeElement;if(id('intro').contains(el)&&el!==id('begin'))el.click();else act()}
     return
   }
   // On foot A jumps, unless something within reach is waiting to be used.
   if(tap[0]){if(active()&&!launching&&!sailing()&&!pressing)hop();else act()}
   if(tap[12]&&active()&&!sailing())act();
   if(tap[2]&&active()&&!launching)eye();
   if(tap[3]&&active())center();
   if(tap[8])mute();
   padTurn=lx;padMove=-ly;padSail=value(7)-value(6);padSlow=down(1);padRun=value(7)>.3||down(10)||down(1);
   if(active()&&(rx||ry))lookAround(rx*2.6*dt,ry*1.9*dt)
 }
 const padsOn=()=>Array.from(navigator.getGamepads?.()||[]).some(p=>p&&p.connected);
 addEventListener('gamepadconnected',()=>{if(!padLoop)padLoop=requestAnimationFrame(padPoll)});
 addEventListener('gamepaddisconnected',()=>{
   if(padsOn())return;
   cancelAnimationFrame(padLoop);padLoop=0;joypad=null;padTurn=padMove=padSail=0;padSlow=padRun=false;
   if(padUsed){padUsed=false;labels()}
 });
 if(padsOn())padLoop=requestAnimationFrame(padPoll);
 function center(){
   aim=pitch=0;zoom=1;walkPitch=0;api.paint()
 }
 function lookAround(dx,dy){
   if(launching)return;
   const gain=(sailing()&&!bow?1:Math.min(1,zoom))/(1+focus);
   dx*=gain;dy*=gain;
   if(g.part===2){aim=wrap(aim-dx);pitch=clamp(pitch-dy,-.65,.33)}
   else if(sailing()){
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
 const down=k=>Number(keys.has(k));
 function step(dt,peers){
   lower=reduced.matches?Number(knelt):mix(lower,Number(knelt),1-Math.exp(-dt*18));
   const close=mouse.focusing()&&!launching?1:0;
   focus=reduced.matches?close:mix(focus,close,1-Math.exp(-dt*24));
   if(launching&&!reveal&&(keys.size||thumb.held||padMove||padTurn))act();
   if(g.phase==='sail')blend=clamp(blend+dt/1.48);
   const ship=sailing();
   // Tilt steers the ship while it is under way and no thumb is on the oar.
   const afloat=ship&&g.phase==='sail'&&byTouch();
   sense.steering=afloat;sense.looking=byTouch()&&!(afloat&&sense.steer);
   const sides=down('d')-down('a')+thumb.x+padTurn+(afloat&&!thumb.held?sense.tilt:0),arrows=down('arrowright')-down('arrowleft');
   const quick=thumb.run||down('shift')>0||(!ship&&padRun);
   // Running stands the walker up.
   if(!ship&&quick&&knelt)knelt=false;
   const going=!ship&&!reveal&&quick&&(thumb.y||down('w')||down('arrowup')||down('s')||down('arrowdown')||padMove||sides)?1:0;
   haste=reduced.matches?0:mix(haste,going,1-Math.exp(-dt*5.5));
   if(g.part===2){
     g.run+=dt;
     aim=wrap(aim-dt*1.57*clamp(arrows+sides,-1,1));
     // Forward joins the crew at a steady pace. Timing a stroke by hand
     // gives more impulse, even while the stick is held forward.
     const pull=clamp(thumb.y+padMove+down('w')+down('arrowup'));
     if(crossing(g,dt,pull)){
        clear();shade();aim=pitch=0;walkPitch=-.02;
        notice('Khalkattapatna',story[2].line,5);save()
     }
   }else nav.step(dt,{
       brake:ship&&padSlow,fast:quick,low:knelt,set:ship?thumb.set:null,
       forward:reveal?0:clamp(thumb.y+down('w')+down('arrowup')-down('s')-down('arrowdown')+(ship?padSail:padMove),-1,1),
       turn:reveal?0:clamp(ship?-(arrows+sides):arrows,-1,1),
       strafe:reveal||ship?0:clamp(sides,-1,1)
   },peers);
   if(g.part===8&&canWork(g)){
     const b=beat(g);
     if(b.beat!==g.pulse){g.pulse=b.beat;if(activeSound)voice.cue('pulse')}
   }
   if(queue.length&&g.run>=queue[0].at){const next=queue.shift();notice(next.top,next.line,next.time)}
   if(g.phase==='sail'&&g.run>useTimer+.6){
     // Each of these is said once a voyage, and never over another message.
     const s=g.skiff,off=Math.hypot(s.x-g.x,s.z-g.z);
     if(!skiffTip&&s.state==='adrift'&&off<175&&g.run>7){
       skiffTip=true;
       notice('A fisher is adrift to '+(wrap(Math.atan2(s.x-g.x,g.z-s.z)+g.yaw)<0?'port':'starboard'),'A red cloth on an oar. Pass close to throw a line, or sail on for the tide.',5.6)
     }else if(!gustTip&&g.gust>.6&&g.run>12){
       gustTip=true;notice('A gust fills the sail','Dark, ruffled water marks stronger wind. Steer through it for speed.',4.6)
     }
   }
   if(g.phase==='foot'&&g.rescued&&!greeted&&Math.hypot(g.x-16,g.z-82.8)<6.6){
     greeted=true;if(activeSound)voice.cue('salvage');
     notice('“You brought him home.”','His family will float a lamp for your next voyage.',5.4)
   }
   if(launching&&!reveal&&g.run-g.release>15){reveal=true;clear();mouse.release();root.classList.add('finished');id('victory').hidden=false}
   if(g.phase==='sail'&&distance(target())<55&&!tipStamp){tipStamp=1;notice('Ease into the landing',byTouch()?'Slide the sail lever down to slow her. Tie up beside the pier.':'Hold '+K('down')+' to slow down. Press '+K('act')+' to tie up by the pier.',4.3)}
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
   }else if(g.part===2){
      const boat=ferry(g),a=boat.yaw+aim,high=.377-pitch;
      const boom=(8.67+portrait*2)*zoom;
      eye=v(boat.x+sin(a+.54)*boom*cos(high),1.1+boom*sin(high),boat.z+cos(a+.54)*boom*cos(high));
      look=v(boat.x-1.87*sin(a),1.03,boat.z-1.87*cos(a));
      fov=59+17*portrait
   }else if(launching){
      const age=g.run-g.release,e=smooth(0,14,age),lift=smooth(5,27,age);
      eye=v(7.46-5.55*e-13*lift,1.39+2.89*e+17*lift,104.03+6.43*e+2*lift);
      look=v(-2.03+9*e,2.32+4.1*e,121.77+25*e+24*lift);
      fov=54+18*portrait+13*lift
   }else{
      // Knees give as both feet come down, more after a longer fall.
      const sink=(g.run-g.landed)*13,give=reduced.matches||sink>7?0:.085*clamp(g.thud/3.6)*sink*Math.exp(1-sink);
      const bob=reduced.matches||g.air>0?0:(.024+.011*haste)*sin(g.stride*8.2),height=mix(1.624,.786,lower)+bob+g.air-give;
      eye=v(g.x,height+ground(g.x,g.z),g.z);
      const tilt=g.gaze??walkPitch;
      look=eye.clone().add(v(sin(g.yaw)*cos(tilt),sin(tilt),-cos(g.yaw)*cos(tilt)).multiplyScalar(5.46));
      fov=(63+11*portrait+2.4*haste)*zoom
   }
   if(focus>.001)fov=360/PI*Math.atan(Math.tan(fov*PI/360)/(1+focus));
   // A collision jolts the view for half a second, in proportion to its force.
   const since=g.run-g.lastImpact;
   if(sailing()&&since<.55&&g.impact>1.2&&!reduced.matches){
     const k=(1-since/.55)**2*Math.min(1,g.impact/8)*(bow?.16:.8);
     eye.x+=k*sin(since*61);eye.y+=.6*k*sin(since*83+1);look.y+=1.4*k*sin(since*47)
   }
   return {eye,target:look,fov,min:.12,max:1400}
 }
 function pin(i,coords,y,name,active){
   const {div,title,label}=pins[i],dist=distance(coords);
   if(!active||dist<(!i&&!sailing()?.64:2.4)||!S.game){div.hidden=true;return}
   const p=v(coords[0],y,coords[1]).project(camera);
   if(p.z>1||p.z<0||Math.abs(p.x)>.968||p.y<-.66||p.y>.71){div.hidden=true;return}
   div.hidden=false;
   copy(title,name);copy(label,Math.round(dist)+' m');
   div.style.transform='translate('+Math.round(innerWidth*(1+p.x)/2)+'px,'+Math.round(innerHeight*(1-p.y)/2)+'px) translate(-50%,-100%)'
 }
 function hud(){
   const boat=g.part===2,shortcut=g.part>=0&&(g.part<=1&&g.z<87||g.part===10&&distance(target())<5.1);
   const part=shortcut?null:story[g.part],ready=canWork(g);
   const sea=sailing(),dest=part?.point||target(),finish=g.phase==='lit',wish=finish&&g.release===null;
   const guided=part||g.phase==='flame'||g.phase==='foot';
   const t=guided&&!ready?guide(g.x,g.z,dest,g.run):dest,d=distance(dest);
   root.classList.toggle('offering',launching);root.classList.toggle('aloft',g.air>0);root.classList.toggle('afloat',sea);
   if(stooped!==knelt){stooped=knelt;id('duck').setAttribute('aria-pressed',String(knelt))}
   // Keep the screen lit while the voyage is under way.
   const under=S.game&&S.playing&&g.phase!=='ready'&&!menu.open;
   if(under!==vigil){vigil=under;if(handheld)awake(under)}
   if(phase!==g.phase||showDirect!==shortcut){
      showDirect=shortcut;
      phase=g.phase;root.dataset.stage=phase;
      copy(id('chapter'),g.exploring?'Konark':'The homecoming');
      copy(id('goal'),sea?'Reach the jetty':phase==='foot'?'Meet the lamp keeper':!finish?'Light the temple lamps':wish?'Launch a little boat':'Explore the precinct');
      id('navGear').hidden=!sea;id('heading').hidden=finish&&!wish;
      // Key names come from a fixed list of plain keys, so they are safe to place in markup.
      id('keys').innerHTML=padUsed?(sea?'<span>Steer <kbd>L</kbd></span><span>Raise / lower sail <kbd>RT</kbd><kbd>LT</kbd></span><span>Look <kbd>R</kbd> &nbsp; View <kbd>X</kbd></span>':'<span>Move <kbd>L</kbd> &nbsp; Look <kbd>R</kbd></span><span>Jump <kbd>A</kbd> &nbsp; Run <kbd>RT</kbd> &nbsp; Crouch <kbd>X</kbd></span>')
        :(sea?'<span>Steer <kbd>'+K('left')+'</kbd><kbd>'+K('right')+'</kbd></span><span>Raise / lower sail <kbd>'+K('up')+'</kbd><kbd>'+K('down')+'</kbd></span><span>View <kbd>'+K('view')+'</kbd> &nbsp; Recenter <kbd>'+K('center')+'</kbd></span>':'<span>Move <kbd>'+K('up')+K('left')+K('down')+K('right')+'</kbd></span><span>Jump <kbd>Space</kbd> &nbsp; Run <kbd>'+K('run')+'</kbd> &nbsp; Crouch <kbd>'+K('crouch')+'</kbd></span>');
      id('switchEye').title=sea?'Change view ('+K('view')+')':'Crouch ('+K('crouch')+')';
      id('leap').hidden=id('duck').hidden=sea;
      id('updates').style.opacity=useTimer>g.run?'1':'0';
   }
   const rhythm=ready&&beat(g),bar=id('pulse');
   bar.hidden=!rhythm;root.classList.toggle('atWork',!!rhythm);
   if(rhythm){
     bar.style.setProperty('--zone',rhythm.width*100+'%');
     bar.style.setProperty('--needle',50+rhythm.needle*49+'%');
     bar.classList.toggle('gold',rhythm.hit);
     copy(id('rhythm'),rhythm.hint);
     copy(id('measures'),boat?Math.floor(100*g.row)+'%':g.hits+' / '+rhythm.count)
   }
   if(g.phase==='ready')return;
   if(g.exploring){
     if(g.run>useTimer)id('updates').style.opacity='0';
     copy(id('goal'),place(g.x,g.z));copy(id('progressText'),g.carrying?'Gift to the great hall · '+Math.ceil(distance(offering))+' m':'');copy(id('timeScore'),'');
     id('heading').hidden=id('sideMark').hidden=true;
     for(const pin of pins)pin.div.hidden=true;
     const i=nearby(g),gift=offerPrompt(g);
     pressing=i>=0||!!gift;id('use').hidden=!pressing;
     if(pressing){
        id('use').classList.add('urgent');
        copy(id('use').querySelector('kbd'),padUsed?'A':K('act'));
        copy(id('use').lastElementChild,gift||(instruments[i][2]==='bell'?'Ring bell':'Play drum'))
     }
     return
   }
   if(g.run>useTimer)id('updates').style.opacity='0';
   if(!part)copy(id('progressText'),(finish&&!wish?'':Math.round(d)+' m  ·  ')+g.cargo+' / 3 parcels'+(g.skiff.state==='tow'?'  ·  skiff in tow':g.rescued?'  ·  fisher home':''));
   copy(id('timeScore'),part||finish&&!wish?'':elapsed(finish?g.time:g.run));
   if(part){
      copy(id('goal'),part.goal);
      copy(id('progressText'),boat?'Khalkattapatna  ·  '+Math.round((1-g.row)*37)+' m':place(g.x,g.z)+'  ·  '+Math.round(d)+' m'+(g.rescued&&g.part===0?'  ·  fisher home':''));
      id('heading').hidden=ready;id('leap').hidden=id('duck').hidden=boat
   }else if(finish&&!wish){
      copy(id('chapter'),'Bali Jatra   ·   Free roam');copy(id('goal'),place(g.x,g.z));copy(id('progressText'),'');
      id('heading').hidden=true
   }
   // Steering compass stays relative to the bow. Off-screen prompts follow
   // the camera, even looking straight back toward the rest of the fleet.
   const relative=wrap(Math.atan2(t[0]-g.x,g.z-t[1])+(sea?g.yaw:-g.yaw));
   const bearing=sea?wrap(relative+aim):relative;
   id('bearing').style.left=(50+clamp(relative/.982,-1,1)*37)+'%';
   id('ticks').style.backgroundPosition=(sea?g.yaw:-g.yaw)*128+'px bottom';
   const label=t!==dest?'Path':part?part.label:sea||wish?'Jetty':phase==='foot'?'Keeper':'Lamp';
   const track=(!finish||wish)&&!launching&&!ready;
   pin(0,t,sea?7.15:ground(...t)+2.115,label,track);
   const side=id('sideMark');
   side.hidden=!track||!pins[0].div.hidden||Math.abs(bearing)<.27||d<(sea?18:.72);
   if(!side.hidden){
      const left=bearing<0;
      side.style.left=left?'var(--edge)':'auto';
      side.style.right=left?'auto':'var(--edge-r)';
      copy(side,left?'◂  '+label:label+'  ▸')
   }
   const parcels=g.parcels;
   for(let i=0;i<parcels.length;i++)pin(i+1,parcels[i],3.73,(g.run-g.lastCall<6?parcels[i][2].split(' of ').pop():''),sea&&!g.found[i]&&(g.run-g.lastCall<6||distance(parcels[i])<136));
   const adrift=[g.skiff.x,g.skiff.z];
   pin(4,adrift,4.4,g.run-g.lastCall<6||distance(adrift)<90?'Fisher adrift':'',sea&&g.phase==='sail'&&g.skiff.state==='adrift'&&(g.run-g.lastCall<6||distance(adrift)<175));
   let action,urgent=false;
   if(sea){
     copy(id('knots'),(g.speed*1.94384).toFixed(1));
     // The mark is the sail that has been asked for. The bar is what is drawing.
     const set=Math.round(g.throttle*100);
     copy(id('sailText'),g.throttle===0?'Sail down':(g.brake?'Reefing · ':g.rowing?'Oars · ':g.gust>.55?'Gust · sail ':'Sail ')+set+'%');
     id('sailDraw').style.width=Math.round(g.power*100)+'%';id('sailSet').style.left=set+'%';
     thumb.show(g.throttle,g.power);
     id('windNeedle').setAttribute('transform','rotate('+((g.yaw-g.wind)*180/PI)+')');
     if(nav.canTow()){action='Throw a line';urgent=true}
     else if(nav.canDock()){action='Tie up & go ashore';urgent=true}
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
   const gift=offerPrompt(g);
   if(gift&&!launching){urgent=true;action=gift}
   if(part){if(ready){urgent=true;action=part.verb}else if(i<0&&!gift){urgent=false;action='Show way'}}
   id('use').classList.toggle('urgent',urgent);copy(id('use').lastElementChild,action);
   // With a controller on foot, A is the jump until something is in reach.
   pressing=urgent;
   copy(id('use').querySelector('kbd'),padUsed?(sea||urgent?'A':'▲'):K('act'));
   id('use').hidden=reveal;
 }
 function fixed(){
   // Leave the title still for reduced motion. Direct input still updates it.
   return reduced.matches&&g.phase==='ready'
 }
 return {g,sailing,enter,explore,leave,view,step,hud,tell:notice,light:()=>twilight??nav.level(),reduced:fixed}
}
