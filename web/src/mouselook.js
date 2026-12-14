// Only game play owns the mouse. The title, menus and photo tools keep a
// normal cursor. A rejected lock leaves pointer capture available for drags.
export function mouseLook(canvas,{active,turn,interact,center,pause}){
 const id=name=>document.getElementById(name);
 const panel=id('lookOptions'),speed=id('sensitivity'),invert=id('invertY'),capture=id('captureMouse');
 const fine=matchMedia('(any-pointer: fine)'),key='konark.mouse.v1';
 const locked=()=>document.pointerLockElement===canvas;
 let held=false,wanted=false,drag=null,focus=false;
 try{
   const prefs=JSON.parse(localStorage.getItem(key));
   if(Number.isFinite(prefs?.speed))speed.value=prefs.speed;
   invert.checked=prefs?.invert===true;
   capture.checked=prefs?.capture!==false
 }catch{}
 capture.disabled=!canvas.requestPointerLock;
 if(capture.disabled)capture.checked=false;
 function show(){
   panel.hidden=!fine.matches;
   speed.style.setProperty('--p',100*(speed.valueAsNumber-speed.min)/(speed.max-speed.min)+'%');
   id('speedValue').textContent=speed.value+'%';
   id('voyage').dataset.mouse=held?'locked':!fine.matches?'touch':capture.checked?'free':'drag';
 }
 panel.addEventListener('input',()=>{
   show();
   try{localStorage.setItem(key,JSON.stringify({speed:+speed.value,invert:invert.checked,capture:capture.checked}))}catch{}
 });
 fine.addEventListener('change',show);show();
 function clear(){
    focus=false;
    if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    drag=null
 }
 function release(){
    // Mark an intentional exit before the asynchronous change notification.
    wanted=held=false;clear();show();
    if(locked())document.exitPointerLock()
 }
 function request(){
    if(!active()||!fine.matches||!capture.checked||locked()||wanted)return;
    wanted=true;
    // Some browsers use events alone, others return a promise as well.
    try{canvas.requestPointerLock()?.catch(failed)}catch{failed()}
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
    const scale=touch?2.05/Math.max(410,innerHeight):.00225*speed.valueAsNumber/100;
    turn(dx*scale,dy*scale*(!touch&&invert.checked?-1:1))
 }
 document.addEventListener('mousemove',e=>{
    if(locked()&&active())move(e.movementX,e.movementY,false)
 });
 canvas.addEventListener('pointerdown',e=>{
    if(!active())return;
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
    if(!drag||drag.id!==e.pointerId||locked()||!active())return;
    move(e.clientX-drag.x,e.clientY-drag.y,e.pointerType!=='mouse');
    drag.x=e.clientX;drag.y=e.clientY
 });
 function end(e){
    if(drag?.id===e.pointerId)drag=null
 }
 canvas.addEventListener('lostpointercapture',end);
 window.addEventListener('pointerup',e=>{end(e);if(e.button===2)focus=false});
 window.addEventListener('pointercancel',e=>{end(e);focus=false});
 // mouseup also fires when another mouse button remains held.
 window.addEventListener('mouseup',e=>{if(e.button===2)focus=false});
 canvas.addEventListener('contextmenu',e=>{if(active())e.preventDefault()});
 return {request,release,clear,focusing:()=>focus}
}
