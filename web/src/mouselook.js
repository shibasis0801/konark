import {captureMouse} from './play-session.js';
// Only game play owns the mouse. The title, menus and photo tools keep a
// normal cursor. A rejected lock leaves pointer capture available for drags.
// A finger drags the view, two fingers pinch it nearer, and two quick taps
// level it.
import {handheld} from './stage.js';
export function mouseLook(canvas,{active,turn,interact,center,pause,pinch}){
 const id=name=>document.getElementById(name);
 const panel=id('lookOptions'),speed=id('sensitivity'),invert=id('invertY'),capture=id('captureMouse');
 const raw=id('rawMouse');
 const hand=id('handOptions'),quick=id('touchSpeed');
 const fine=matchMedia('(any-pointer: fine)'),key='konark.mouse.v1';
 const locked=()=>document.pointerLockElement===canvas;
 let held=false,wanted=false,drag=null,focus=false;
 // In the hands, the last thing used decides: a finger brings the thumb
 // controls and a mouse takes them away. What the device says it has
 // settles nothing: a phone with a pen has a fine pointer as well.
 let fingers=handheld;
 const touches=new Map();
 let span=0,pressed=0,strayed=0,tapped=-1e9,tapX=0,tapY=0;
 try{
   const prefs=JSON.parse(localStorage.getItem(key));
   if(Number.isFinite(prefs?.speed))speed.value=prefs.speed;
   if(Number.isFinite(prefs?.touch))quick.value=prefs.touch;
   invert.checked=prefs?.invert===true;
   raw.checked=prefs?.raw!==false;
   capture.checked=prefs?.capture!==false
 }catch{}
 capture.disabled=!canvas.requestPointerLock;
 if(capture.disabled)capture.checked=false;
 const byTouch=()=>handheld?fingers:!fine.matches;
 function show(){
   raw.disabled=capture.disabled||!capture.checked;
   panel.hidden=!fine.matches||byTouch();hand.hidden=!handheld;
   speed.style.setProperty('--p',100*(speed.valueAsNumber-speed.min)/(speed.max-speed.min)+'%');
   id('speedValue').textContent=speed.value+'%';
   quick.style.setProperty('--p',100*(quick.valueAsNumber-quick.min)/(quick.max-quick.min)+'%');
   id('touchSpeedValue').textContent=quick.value+'%';
   id('voyage').dataset.mouse=byTouch()?'touch':held?'locked':capture.checked?'free':'drag';
 }
 const keep=()=>{
   show();
   try{localStorage.setItem(key,JSON.stringify({speed:+speed.value,touch:+quick.value,invert:invert.checked,capture:capture.checked,raw:raw.checked}))}catch{}
 };
 panel.addEventListener('input',keep);quick.addEventListener('input',keep);
 fine.addEventListener('change',show);show();
 if(handheld)addEventListener('pointerdown',e=>{
   const now=e.pointerType!=='mouse';
   if(now===fingers)return;
   fingers=now;
   // A finger on the glass gives the mouse back.
   if(now&&(held||wanted))release();else show()
 },true);
 function clear(){
    focus=false;tapped=-1e9;
    if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    drag=null;
    for(const id of touches.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    touches.clear();span=0
 }
 function release(){
    // Mark an intentional exit before the asynchronous change notification.
    wanted=held=false;clear();show();
    if(locked())document.exitPointerLock()
 }
 function request(){
    // Thumbs never ask for the mouse. A phone with a pen has a fine pointer
    // too, and Chrome on Android grants the capture to a page that has no
    // mouse to move, which would leave the game waiting for one.
    if(!active()||byTouch()||!fine.matches||!capture.checked||locked()||wanted)return;
    wanted=true;
    // Some browsers use events alone, others return a promise as well.
    captureMouse(canvas,raw.checked,()=>wanted&&active(),failed)
 }
 function failed(){
   if(!locked()){wanted=false;id('captureHelp').textContent='Click to capture the mouse or drag to look';show()}
 }
 document.addEventListener('pointerlockerror',failed);
 document.addEventListener('pointerlockchange',()=>{
    if(locked()){
       if(!wanted||!active()){release();return}
       held=true;clear();show()
    }else if(held){
       // Escape can be consumed by the browser before keydown reaches us.
       held=wanted=false;clear();show();
       if(active())pause()
    }
 });
 // Pointer-lock deltas are distances, independent of frame rate, window
 // height and the current adaptive rendering resolution.
 function move(dx,dy,touch){
    if(!(dx||dy))return;
    const scale=touch?2.05/Math.max(410,innerHeight)*quick.valueAsNumber/100:.00225*speed.valueAsNumber/100;
    turn(dx*scale,dy*scale*(!touch&&invert.checked?-1:1))
 }
 document.addEventListener('mousemove',e=>{
    if(locked()&&active())move(e.movementX,e.movementY,false)
 });
 const apart=()=>{const [a,b]=[...touches.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0};
 canvas.addEventListener('pointerdown',e=>{
    if(!active())return;
    if(handheld&&e.pointerType!=='mouse'){
       if(touches.size>=2)return;
       touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
       canvas.setPointerCapture(e.pointerId);
       if(touches.size===1){pressed=e.timeStamp;strayed=0}else{span=apart();strayed=Infinity;tapped=-1e9}
       return
    }
    if(e.button===2){focus=true;return}
    if(e.button===1){center();e.preventDefault();return}
    if(e.button!==0)return;
    if(locked()){interact();return}
    if(drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType==='mouse')request()
 });
 canvas.addEventListener('pointermove',e=>{
    const finger=touches.get(e.pointerId);
    if(finger){
       const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
       finger.x=e.clientX;finger.y=e.clientY;
       if(!active())return;
       if(touches.size>1){
          // Fingers moving apart bring the view nearer.
          const now=apart();
          if(span>8&&now>8)pinch?.(now/span);
          span=now;return
       }
       strayed+=Math.abs(dx)+Math.abs(dy);
       move(dx,dy,true);return
    }
    if(!drag||drag.id!==e.pointerId||locked()||!active())return;
    move(e.clientX-drag.x,e.clientY-drag.y,e.pointerType!=='mouse');
    drag.x=e.clientX;drag.y=e.clientY
 });
 function end(e){
    if(drag?.id===e.pointerId)drag=null;
    if(!touches.delete(e.pointerId))return;
    span=0;
    // Even a stationary tap can span several long frames on a phone. Allow
    // the release to lag, but still reject a hold, a pinch or a drag.
    if(touches.size||e.type!=='pointerup'||strayed>14||e.timeStamp-pressed>390){tapped=-1e9;return}
    // Measure the gap between taps. The second finger may already be
    // down while a slow frame delays its release.
    if(pressed-tapped<400&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<40){tapped=-1e9;if(active())center()}
    else{tapped=e.timeStamp;tapX=e.clientX;tapY=e.clientY}
 }
 canvas.addEventListener('lostpointercapture',end);
 window.addEventListener('pointerup',e=>{end(e);if(e.button===2)focus=false});
 window.addEventListener('pointercancel',e=>{end(e);focus=false});
 // mouseup also fires when another mouse button remains held.
 window.addEventListener('mouseup',e=>{if(e.button===2)focus=false});
 canvas.addEventListener('contextmenu',e=>{if(active())e.preventDefault()});
 return {request,release,clear,focusing:()=>focus}
}
