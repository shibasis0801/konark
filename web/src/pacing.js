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

// The refresh rate of the display, from the spacing of animation frames.
// Measure a cluster of single refreshes. A few short callbacks after a
// delayed frame must not make a 120 Hz screen look like a faster display.
export function refreshRate(){
 const gaps=[];let last=-1,hz=60,confirmed=-Infinity,candidate=0;
 return {
   see(now,playing=false){
     const prev=last;last=now;
     const dt=now-prev;
     if(prev<0||dt<1.5||dt>70)return;
     gaps.push(dt);
     if(gaps.length<20)return;
     gaps.sort((a,b)=>a-b);
     const period=gaps[9],raw=1000/period;
     let matches=0;
     for(const gap of gaps)if(Math.abs(gap-period)<period*.05)matches++;
     gaps.length=0;
     if(matches<11){candidate=0;return}
     const common=[240,165,144,120,100,90,75,60,50].find(rate=>Math.abs(raw-rate)<rate*.05);
     const reading=common??Math.min(240,Math.round(raw));
     // Once calibrated, keep a fast display's clock for the voyage.
     // Loaded callbacks can be late or bunched together. A pause gives
     // the browser a chance to measure a different display reliably.
     if(playing&&(hz>=90||!common||reading<=hz)){candidate=0;return}
     // Require two consistent batches to switch away from a calibrated
     // rate. Ignore isolated bursts even while the menu is open.
     if(confirmed!==-Infinity&&reading!==hz&&candidate!==reading){candidate=reading;return}
     candidate=0;
     // Retain a measured high rate through short GPU stalls, but follow
     // a switch of screen after several seconds at the new refresh.
     if(hz>=90&&(reading<hz||!common)&&now-confirmed<3000)return;
     hz=reading;
     confirmed=now
   },
   get hz(){return hz}
 }
}

// When did the GPU finish a frame? A fence placed after the last command of
// the frame is read at a few marks either side of the time allowed. The
// answer arrives a frame or two later, without ever waiting on the GPU.
export function completion(gl){
 // Fractions of one frame period, counted from the moment the frame's
 // last command was issued. Past one period and a third, a queue is forming.
 const marks=[.7,.85,1,1.15,1.3,1.6],open=[],ready=[];
 const signalled=sync=>{
   const state=gl.clientWaitSync(sync,0,0);
   return state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED
 };
 function close(row,mark){
   if(row.closed)return;
   row.closed=true;
   for(const timer of row.timers)clearTimeout(timer);
   gl.deleteSync(row.sync);
   open.splice(open.indexOf(row),1);
   if(mark>=0)ready.push(mark)
 }
 return {
   marks,
   submit(period){
     while(open.length>3)close(open[0],marks.length);
     const sync=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
     if(!sync)return;
     gl.flush();
     const start=performance.now();
     const row={sync,timers:[],closed:false};
     open.push(row);
     marks.forEach((mark,k)=>row.timers.push(setTimeout(()=>{
       if(row.closed)return;
       if(signalled(row.sync))close(row,k);
       else if(k===marks.length-1)close(row,marks.length)
     },mark*period)))
   },
   collect(){const seen=ready.slice();ready.length=0;return seen},
   clear(){while(open.length)close(open[0],-1);ready.length=0}
 }
}

// Hold the frame rate by changing how many pixels are shaded.
//
// Dropped frames are the proof that the budget is exceeded: two in one
// second lower the sample count at once. The time at which the GPU finishes
// each frame (see completion above) gives warning before that. Frames that
// leave the GPU well inside one period leave room to shade more. Frames
// that take a period and a third are queueing, and the count comes down
// before any is dropped. A rise that fails is not tried again for a minute,
// then two, then four.
export function governor({min,max,start=1,step=1.075,crawl=false}){
 const ladder=[];
 for(let r=min;r<max*1.001;r*=step)ladder.push(r);
 const nearest=value=>ladder.reduce((best,r,i)=>Math.abs(r-value)<Math.abs(ladder[best]-value)?i:best,0);
 let level=nearest(start),top=ladder.length-1;
 let last=-1,ms=0,count=0,miss=0,seen=0,ignore=0,calm=0,queued=0,quiet=-1;
 let holdRise=0,lastRise=-Infinity,stuck=0,finish=0,roof=Infinity,roofUntil=0,backoff=0,slow=0;
 const tally=new Array(7).fill(0);
 function clear(){last=-1;ms=count=miss=seen=0;tally.fill(0)}
 // Do not shade beyond the physical display or carry a tier from a larger window.
 function limit(value){
   top=ladder.length-1;
   while(top>0&&ladder[top]>value*1.03)top--;
   if(level>top)level=top
 }
 // refresh: ms between refreshes of the display. A frame rate that does not
 // divide the refresh rate is presented in uneven steps, each a whole number
 // of refreshes, and only a step longer than the longest of those is a miss.
 function sample(now,period,marks,readings,refresh=period){
   period=Math.max(period,refresh);
   const late=(Math.ceil(period/refresh-.02)+.45)*refresh;
   if(quiet<0)quiet=now+2600;
   const dt=now-last;
   if(last<0||dt>15*period||dt<=0||now<quiet){
     // One long gap is a pause: a hidden page, an open menu. Where the caller
     // asks (crawl), four in a row are a device that cannot draw this picture
     // at any speed: give up every step at once, and after that count each
     // four more as a second spent stuck at the bottom.
     const crawling=crawl&&last>=0&&dt>15*period&&now>=quiet&&++slow>=4;
     if(!(crawl&&last>=0&&dt>15*period))slow=0;
     clear();last=now;if(readings)readings.length=0;
     if(!crawling)return false;
     slow=0;
     if(level===0){stuck++;return false}
     level=0;calm=queued=0;holdRise=now+5000;
     return true
   }
   last=now;slow=0;
   if(ignore>0){ignore--;return false}
   if(readings)for(const mark of readings){tally[mark]++;seen++}
   ms+=Math.min(dt,4*period);count++;
   if(dt>late)miss++;
   if(ms<1000)return false;
   const average=ms/count,dropped=miss,share=miss/count;
   // The mark by which four frames in five had finished.
   let done=-1;
   if(seen>=count*.5)for(let k=0,sum=0;k<tally.length;k++){
     sum+=tally[k];
     if(sum>=.8*seen){done=k;break}
   }
   ms=count=miss=seen=0;tally.fill(0);
   finish=done<0?0:done<marks.length?marks[done]*period:-marks[marks.length-1]*period;
   const before=level,ceiling=Math.min(top,now<roofUntil?roof:Infinity);
   const short=dropped>=2||average>1.06*period;
   // Still dropping frames with nothing left to give up.
   stuck=short&&level===0?stuck+1:0;
   queued=done>=5?queued+1:0;
   if(short||queued>=2){
     if(now-lastRise<8000&&level>0){
       // The last rise was a step too far for this view. Count it once,
       // however long the frames stay slow afterwards.
       backoff=Math.min(300000,backoff?backoff*2:60000);
       roof=level-1;roofUntil=now+backoff;lastRise=-Infinity
     }
     level=Math.max(0,level-(share>.35?2:1));
     calm=queued=0;holdRise=now+5000
   }else if(dropped){
     calm=0
   }else if(done>=4){
     calm=0
   }else{
     // One step adds about a tenth to the frame. Frames leaving the GPU
     // early are evidence enough after two seconds. Otherwise a browser
     // may only report completion once a frame, so wait for a long clean
     // spell and try a single step.
     calm+=done>=0&&done<=1?5:1;
     if(calm>=10&&now>holdRise&&level<ceiling){
       // A roof that lapsed a minute ago without trouble is forgotten.
       if(now>roofUntil+60000)backoff=0;
       level++;calm=0;lastRise=now;holdRise=now+2500
     }
   }
   if(level===before)return false;
   // Let a queue drain before judging the new size.
   ignore=4;last=-1;quiet=now+1200;
   return true
 }
 // finish: ms by which four frames in five were complete (negative: later than that; 0: unknown).
 return {sample,clear,limit,get ratio(){return ladder[level]},get stuck(){return stuck},get finish(){return finish},
   rest(){quiet=-1;stuck=0;clear()},
   set(value){level=Math.min(top,nearest(value));stuck=0;quiet=-1;clear()}}
}

// Hold the frame rate by drawing fewer things.
//
// A device in the hands runs out of time to issue a frame's draws long
// before it runs out of GPU, and shading fewer pixels gives none of that
// time back. This watches the share of each frame (at 60 a second) that the
// page spends issuing it. While that is well over half, or while frames are
// lost with no pixels left to give up, it asks for one step less to be drawn
// (0 to `most`, see detail.js). A long easy spell gives a step back, and a
// step given back too soon is not offered again for a minute, then two.
//
// A device that cannot issue the frame in time even at the last step shows
// every other refresh (`half`): thirty evenly spaced frames a second, and not
// whichever of sixty happen to be ready. It tries sixty again after a minute,
// and waits twice as long each time that fails. One that cannot reach even
// thirty is `lost`: nothing drawn here is within its reach.
export function thinning({start=0,most=3}={}){
 let level=Math.max(0,Math.min(most,start)),ms=0,spent=0,count=0,share=0,calm=0,hold=0,quiet=-1;
 let floor=0,floorUntil=0,backoff=0,eased=-Infinity,heavy=0,half=false,wait=0,retry=0,tried=-Infinity,sunk=0;
 return {
   // dt: ms since the frame before. cost: ms the page spent issuing that frame.
   // period: ms of one frame at 60 a second, on this display.
   // short: frames are being lost with the fewest samples already.
   sample(now,dt,cost,period,short){
     if(quiet<0)quiet=now+2600;
     if(now<quiet)return false;
     ms+=Math.min(dt,4*period);spent+=Math.min(cost,2.5*period);count++;
     if(ms<1000)return false;
     share=spent/count/period;ms=spent=count=0;
     const before=level,was=half;
     if(share>.55||short){
       calm=0;
       if(now>hold&&level<most){
         if(now-eased<12000){backoff=Math.min(300000,backoff?backoff*2:60000);floor=level+1;floorUntil=now+backoff}
         level=Math.min(most,level+(share>1?2:1));hold=now+2500
       }
     }else if(share>.33)calm=0;
     else if(++calm>=12&&now>hold&&level>(now<floorUntil?floor:0)){
       if(now>floorUntil+60000)backoff=0;
       level--;calm=0;hold=now+2500;eased=now
     }
     if(half){
       if(now>retry){half=false;heavy=0;tried=now}
     }else if(level===most&&now>hold&&share>1){
       if(++heavy>=4){half=true;wait=now-tried<20000?Math.min(300000,wait*2):60000;retry=now+wait}
     }else heavy=0;
     sunk=level===most&&now>hold&&share>2?sunk+1:0;
     return level!==before||half!==was
   },
   rest(){quiet=-1;ms=spent=count=0},
   get level(){return level},
   get half(){return half},
   get lost(){return sunk>=3},
   // The page's own work is what holds the frame back: fewer pixels would not help.
   get bound(){return share>.55},
   // The last step has had time to show.
   settled(now){return now>hold}
 }
}
