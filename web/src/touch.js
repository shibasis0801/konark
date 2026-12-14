// Thumbs. At sea the left thumb holds the steering oar, which swings from
// side to side, and the right sets the sail on a lever that stays where it
// is left. On foot the left thumb walks from wherever it lands, and runs by
// pushing past the ring.
import {clamp} from './geometry.js';
import {buzz} from './stage.js';
const id=name=>document.getElementById(name);
export function thumbs({sea,jump,crouch}){
 const pad=id('stick'),knob=pad.firstElementChild,zone=id('walkZone'),lever=id('sailLever');
 // x: steer or step to the right. y: walk on. set: the sail, while the lever is held.
 const state={x:0,y:0,run:false,held:false,set:null,clear,show};
 let finger=null,origin=null,grip=null,shownSet=-1,shownDraw=-1;
 const reach=()=>pad.offsetWidth*.3;
 const place=(dx,dy)=>{knob.style.transform=dx||dy?'translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px)':'none'};
 const seat=()=>{const half=pad.offsetWidth/2;pad.style.left=(origin.x-half)+'px';pad.style.top=(origin.y-half)+'px';pad.style.bottom='auto'};
 function rest(){
   finger=origin=null;state.x=state.y=0;state.run=state.held=false;
   pad.classList.remove('held','fast');pad.style.left=pad.style.top=pad.style.bottom='';place(0,0)
 }
 function push(e){
   if(finger!==e.pointerId)return;
   const r=reach();
   let dx=e.clientX-origin.x,dy=e.clientY-origin.y;
   if(sea()){
     // The oar swings. It does not push.
     const x=clamp(dx/r,-1,1);
     state.x=Math.abs(x)<.12?0:x;state.y=0;state.run=false;place(x*r,0);return
   }
   let d=Math.hypot(dx,dy);
   // A thumb that wanders far carries the stick along with it.
   const leash=r*1.9;
   if(d>leash){const k=(d-leash)/d;origin.x+=dx*k;origin.y+=dy*k;dx-=dx*k;dy-=dy*k;d=leash;seat()}
   const still=d<r*.2,far=Math.max(r,d);
   state.x=still?0:dx/far;state.y=still?0:-dy/far;
   const run=d>r*1.32;
   if(run!==state.run){state.run=run;pad.classList.toggle('fast',run);if(run)buzz(8)}
   const k=Math.min(1,r/Math.max(d,1e-6));place(dx*k,dy*k)
 }
 function down(e,floating){
   if(finger!==null)return;
   e.currentTarget.setPointerCapture(e.pointerId);finger=e.pointerId;state.held=true;pad.classList.add('held');
   if(floating){
     const m=pad.offsetWidth/2+6;
     origin={x:clamp(e.clientX,m,innerWidth-m),y:clamp(e.clientY,m,innerHeight-m)};seat()
   }else{const b=pad.getBoundingClientRect();origin={x:b.left+b.width/2,y:b.top+b.height/2}}
   push(e)
 }
 pad.onpointerdown=e=>down(e,false);zone.onpointerdown=e=>down(e,true);
 pad.onpointermove=zone.onpointermove=push;
 pad.onlostpointercapture=zone.onlostpointercapture=e=>{if(e.pointerId===finger)rest()};
 // The sail lever. The knob is the sail that is asked for. Top is all of it.
 function haul(e){
   if(grip!==e.pointerId)return;
   const b=lever.getBoundingClientRect(),room=b.height-b.width;
   const at=clamp((b.bottom-b.width/2-e.clientY)/Math.max(1,room));
   const set=at>.965?1:at<.035?0:at;
   if((set===0||set===1)&&set!==state.set)buzz(10);
   state.set=set;lever.style.setProperty('--set',set.toFixed(3))
 }
 lever.onpointerdown=e=>{
   if(grip!==null)return;
   lever.setPointerCapture(e.pointerId);grip=e.pointerId;lever.classList.add('held');haul(e)
 };
 lever.onpointermove=haul;
 lever.onlostpointercapture=e=>{
   if(e.pointerId!==grip)return;
   grip=null;state.set=null;shownSet=-1;lever.classList.remove('held')
 };
 // Jump and crouch answer the touch, not its release.
 const press=(name,act)=>{id(name).onpointerdown=e=>{e.preventDefault();buzz(8);act()}};
 press('leap',jump);press('duck',crouch);
 for(const node of [pad,zone,lever,id('leap'),id('duck')])node.oncontextmenu=e=>e.preventDefault();
 function clear(){
   if(finger!==null){
     for(const node of [pad,zone])if(node.hasPointerCapture(finger))node.releasePointerCapture(finger)
   }
   rest();
   if(grip!==null&&lever.hasPointerCapture(grip))lever.releasePointerCapture(grip);
   grip=null;state.set=null;lever.classList.remove('held')
 }
 // The lever follows the sail when something else sets it.
 function show(set,draw){
   const s=Math.round(set*200),p=Math.round(draw*200);
   if(grip===null&&s!==shownSet){shownSet=s;lever.style.setProperty('--set',(s/200).toFixed(3));lever.setAttribute('aria-valuenow',Math.round(set*100))}
   if(p!==shownDraw){shownDraw=p;lever.style.setProperty('--draw',(p/200).toFixed(3))}
 }
 return state
}
