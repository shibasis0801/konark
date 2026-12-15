// Where the game is shown. On a phone or tablet the page that was opened
// becomes a shell (the script at the top of page.html) that holds this
// document in a frame and keeps it in landscape, turning it a quarter when
// the device is held upright. On a desk nothing here changes anything.
//
// Every device opens at the highest settings it can make: Graphics · 8K,
// the original maps and every detail, as a desk does. The owner, 15 Dec
// 2026: "highest settings needs to be the default on all platforms". What
// follows only holds the hands' own way of playing, and the lighter ways a
// player can choose (Graphics · Auto, Picture · Light).
export const handheld=document.documentElement.classList.contains('handheld');
// The lighter picture: drawn straight to the screen, with no film pass.
// On a desk it is for a window as narrow as a phone. A phone or tablet
// takes it only when it cannot draw the full picture, when the player
// chooses it, or once it has shown on Auto that it cannot keep up with it
// (see weary below).
const floats=()=>{
 try{
   const gl=document.createElement('canvas').getContext('webgl2'),ok=!!gl?.getExtension('EXT_color_buffer_float');
   gl?.getExtension('WEBGL_lose_context')?.loseContext();
   return ok
 }catch{return false}
};
// v4 since 15 Dec 2026, when the highest settings became the default in the
// hands too: what a device was given before that is forgotten.
const tired='konark.v4.light';
const recall=()=>{try{return localStorage.getItem(tired)==='1'}catch{return false}};
// Whether the full picture can be drawn here at all.
export const able=!handheld||floats();
export const slim=handheld?recall()||!able:matchMedia('(max-width:700px)').matches;
// Room, and strength, for the full picture.
export const roomy=()=>handheld?!slim:innerWidth>700;
// Remember that this device could not hold the full picture, or forget it.
export function weary(on=true){try{on?localStorage.setItem(tired,'1'):localStorage.removeItem(tired)}catch{}}
// How far this device had to thin what it draws to keep its pace (see
// detail.js). Told a level, it keeps it; asked, it gives one step short of
// that, to open nearly there and still find out whether it can do better.
const lean='konark.v4.thin';
export function thinned(level){
 try{
   if(level===undefined)return Math.max(0,Math.min(3,(+localStorage.getItem(lean)||0)-1));
   localStorage.setItem(lean,level)
 }catch{}
 return 0
}
export const shell=(()=>{try{return parent!==self&&parent.konarkShell||null}catch{return null}})();
// Fullscreen belongs to the page that owns the screen.
export const owner=shell?parent.document:document;
export const android=/Android/i.test(navigator.userAgent);
// How far the picture is turned clockwise from the device's own upright.
export function turned(){
 const os=screen.orientation?.angle??(typeof orientation==='number'?orientation:0);
 return ((os+(shell?shell.angle():0))%360+360)%360
}
export async function fullscreen(on=!owner.fullscreenElement){
 try{
   if(!on){if(owner.fullscreenElement)await owner.exitFullscreen();return}
   // The shell also asks the system to hold the screen sideways.
   if(shell)await shell.immerse();
   else await document.documentElement.requestFullscreen()
 }catch{}
}
// The address the player sees, when the game changes its own.
export function mark(hash){
 history.replaceState(null,'',hash);
 try{if(shell)parent.history.replaceState(null,'',hash)}catch{}
}
if(shell)addEventListener('hashchange',()=>{try{parent.history.replaceState(null,'',location.hash||parent.location.pathname)}catch{}});
// A thumb held on the glass is play: no menu for it, and no zooming of the page.
// A drag in from the edge of the glass is the browser's way back to the page
// before, so the picture and the thumb pads keep their touches to themselves.
if(handheld){
 for(const kind of ['contextmenu','gesturestart','gesturechange'])document.addEventListener(kind,e=>e.preventDefault());
 document.addEventListener('touchstart',e=>{if(e.cancelable&&e.target.closest?.('canvas,#touchPad'))e.preventDefault()},{passive:false,capture:true})
}
// Keep the screen lit while the game is played without touching it.
let lock=null;
export async function awake(on){
 try{
   if(on&&!lock&&document.visibilityState==='visible'){
     lock=await navigator.wakeLock?.request('screen')||null;
     lock?.addEventListener('release',()=>{lock=null})
   }else if(!on&&lock){const held=lock;lock=null;await held.release()}
 }catch{lock=null}
}
// A short buzz where the device has one and no controller is doing it.
export function buzz(ms){try{if(handheld)navigator.vibrate?.(ms)}catch{}}
