// Carry the fractional remainder so e.g. a 144 Hz display can present
// a mix of two- and three-refresh intervals. Never queue backlogged frames.
export function cadence(){
 let next=-Infinity;
 return (now,hz)=>{
   if(now+.65<next)return false;
   const period=1000/hz;
   next=(now-next>=period?now:next)+period;
   return true
 }
}

// Use completed game frames, not the time JavaScript took to queue GL work.
// Ignore single spikes, e.g. a shader compile, a hidden tab or a save. The
// slow recovery and hold-off prevent a busy view cycling resolution.
export function pacing(steadyOutput=false){
 const scale=steadyOutput?[1,.92,.852,.80]:[1,.886,.776,.674,.587],up=[1,1.115,1.245,1.39,1.55,1.74,2];
 let ceiling=1,top=0;
 let level=0,last=-1,ms=0,count=0,miss=0,steady=0,allowRise=0,lastRise=-Infinity;
 function clear(){last=-1;ms=count=miss=steady=0}
 // Auto starts at the established budget, then earns additional pixels.
 // Do not sample above the physical display resolution or carry an old
 // resolution tier into a smaller window.
 function limit(value){
   ceiling=Math.min(2,Math.max(1,value));
   top=0;
   while(-top<up.length-1&&ceiling>up[-top]*1.055)top--;
   if(level<top)level=top
 }
 function sample(now){
   const dt=now-last;
   if(last<0||dt>240||dt<=0){clear();last=now;return false}
   last=now;ms+=Math.min(dt,68);count++;
   if(dt>23)miss++;
   if(ms<1080)return false;
   const fraction=miss/count,average=ms/count;
   count=miss=ms=0;
   if((fraction>.148&&average>17.6)||average>18.32){
     steady=0;
     if(level===scale.length-1)return false;
     level=Math.min(level+(average>39?2:1),scale.length-1);
     allowRise=now+(steadyOutput?(now-lastRise<3500?11400:2350):now-lastRise<4000?26000:6500);
   }else{
     steady=(average<16.97||fraction<.031&&average<17.45)?steady+1:0;
     if(level===top||steady<(steadyOutput?2:level<=0?3:5)||now<allowRise)return false;
     steady=0;lastRise=now;level--;allowRise=now+(steadyOutput?2300:level<0?3300:6200)
   }
   last=-1;
   return true
 }
 return {sample,clear,limit,get ratio(){return level<0?Math.min(ceiling,up[-level]):scale[level]}}
}
