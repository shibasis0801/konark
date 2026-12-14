import {v,clamp,sin,cos} from './geometry.js';

// Explore the paved southern terrace along the wheels. The railing of the
// projecting staircase and the temple platform bound the accessible area.
export function walk(canvas,S,redraw){
 const pad=document.getElementById('foot'),kneel=document.getElementById('pavement');
 const keys=new Set();
 let yaw,pitch,x,z,low,lastPointer,counter=0,prior=.0;
 const held=()=>S.view==='court'&&!S.busy;
 function reset(){
   x=25.34;z=21.12;yaw=-.799;pitch=-.084;low=false;keys.clear();lastPointer=null;
   toggle(false);
 }
 function toggle(state){
   low=state;pitch=state?-.515:-.084;
   kneel.setAttribute('aria-pressed',String(low));
   kneel.querySelector('span').textContent=state?'Stand up':'Paving';
 }
 function move(forward,right){
   const tx=x+sin(yaw)*forward+cos(yaw)*right,tz=z-cos(yaw)*forward+sin(yaw)*right;
   const ok=(a,b)=>a>-38&&a<30&&b>17.74&&b<29.18&&(b>24.44||a<-25.6||a>-10.45)&&(b>26.04||a<7.51||a>16.51);
   if(ok(tx,z))x=tx;
   if(ok(x,tz))z=tz;
   redraw()
 }
 const bindings={w:'forward',s:'back',a:'left',d:'right',arrowup:'forward',arrowdown:'back',arrowleft:'left',arrowright:'right'};
 document.addEventListener('keydown',e=>{
   if(!held()||e.metaKey||e.ctrlKey||e.altKey||e.target.type==='range'||document.querySelector('dialog[open]'))return;
   const name=bindings[e.key.toLowerCase()];
   if(name){keys.add(name);redraw();e.preventDefault()}
   if(e.key.toLowerCase()==='c'&&!e.repeat){toggle(!low);redraw()}
 });
 document.addEventListener('keyup',e=>keys.delete(bindings[e.key.toLowerCase()]));
 window.addEventListener('blur',()=>{keys.clear();lastPointer=null});
 for(let btn of pad.querySelectorAll('[data-step]')){
   btn.addEventListener('pointerdown',e=>{
     btn.setPointerCapture(e.pointerId);
     keys.add(btn.dataset.step);redraw()
   });
   const stop=()=>keys.delete(btn.dataset.step);
   btn.addEventListener('lostpointercapture',stop);
   btn.addEventListener('pointerup',stop);
   btn.addEventListener('pointercancel',stop);
   btn.addEventListener('click',e=>{if(e.detail!==0)return;
     let a=btn.dataset.step;move(a==='forward'?.62:a==='back'?-.62:0,a==='left'?-.62:a==='right'?.62:0)
   });
 }
 kneel.addEventListener('click',()=>{if(held()){toggle(!low);redraw()}});
 canvas.addEventListener('pointerdown',e=>{
   if(!held())return;
   canvas.setPointerCapture(e.pointerId);
   lastPointer=[e.clientX,e.clientY,e.pointerId]
 });
 canvas.addEventListener('pointermove',e=>{
   if(!held()||lastPointer?.[2]!==e.pointerId)return;
   const k=1.62/Math.max(440,innerHeight);
   yaw+=(e.clientX-lastPointer[0])*k;
   pitch=clamp(pitch-(e.clientY-lastPointer[1])*k,-1.492,1.458);
   lastPointer=[e.clientX,e.clientY,e.pointerId];redraw()
 });
 canvas.addEventListener('lostpointercapture',()=>lastPointer=null);
 canvas.addEventListener('wheel',e=>{
   if(!held())return;
   move(-clamp(e.deltaY*(e.deltaMode?13:1),-160,160)*.0076,0);e.preventDefault()
 },{passive:false});
 const update=now=>{
   const speed=(low?1.77:3.21)*clamp((now-prior)/1000,.008,.087);
   prior=now;
   if(!held()||!keys.size)return false;
   let forward=Number(keys.has('forward'))-Number(keys.has('back')),
      right=Number(keys.has('right'))-Number(keys.has('left'));
   const d=speed/Math.max(1,Math.hypot(forward,right));
   move(forward*d,right*d);return true;
 };
 function view(mobile){
   let eye=v(x,low?5.625:6.647,z);
   const target=eye.clone().add(v(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)).multiplyScalar(6));
   return {eye,target,fov:(low?55:56)+13*mobile,min:.2,max:20}
 }
 reset();return {reset,update,view,kneel:()=>{toggle(true);redraw()}}
}
