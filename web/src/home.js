// The seven brothers belong to the story of Tapoi. This family, its cargo
// and the short walk between river port and temple are inventions for play.
import {allowed,floorRise} from './plan.js';
import {clamp,smooth,sin,cos,PI} from './geometry.js';
import * as T from 'three';

export const sister=[12.92,102.9],well=[68,34],kitchen=[79,37],pillar=[87,0],quay=[-14.5,86.9];
export const story=[
 // Goal, map label, interaction, standing point, radius, cue, next line
 ['Find your sister','Tapoi','Greet Tapoi',sister,2.7,'take','“I knew your sail by the red thread. Help me bring the last load ashore?”'],
 ['Meet the boatmen','River boat','Step aboard',[11.5,105.6],2.8,'tow','“Pull with us, brother!”'],
 ['Row to the brick quay','Quay','Pull the oar',[-14.5,94],0,'oar','The landing is clear. The merchant is ready to weigh your cargo.'],
 ['Weigh the cargo','Scales','Set the weight',quay,2.7,'salvage','“A whole bowl, all that way. Take it to the potter beyond the east gate.”'],
 ['Visit the potter','Potter','Trade the bowl',[140.4,-5.55],2.35,'take','“See how green the glaze is? Here, fill this jar for the temple cooks.”'],
 ['Draw water','Well','Haul the rope',well,2.62,'water','The jar is full. Steam rises above the kitchen fires.'],
 ['Bring water to the cooks','Kitchen','Pour the water',[79,39.54],2.43,'water','“Stay for the first rice. Then take these flowers to Aruna.”'],
 ['Carry jasmine to Aruna','Aruna','Lay the flowers',pillar,3.03,'bell','The musicians are calling you from the dance pavilion. Answer on the drum.'],
 ['Answer the drum','Drum','Strike the drum',[55,1],2.76,'beat','One last bell. Cross the chariot steps and follow the passage west.'],
 ['Ring the inner bell','Bell','Ring the bell',[-11.14,1.14],2.2,'bell','Take the flame through the great hall to the lamps on the south stairs.'],
 ['Bind a little boat','Boat shed','Bind the stems',[-17.3,71.34],2.87,'take','“A scrap of your sail, a little oil. Let her go with the tide.”'],
 ['Return to the jetty','Jetty','Sail the offering',[12,105],4.8,'wish','']
].map(([goal,label,verb,point,radius,cue,line])=>({goal,label,verb,point,radius,cue,line}));
// The work is optional. A generous window widens as the player learns it.
// In the boat even an offbeat stroke advances the hull. There is no fail timer.
const jobs={
 2:[.74,1,'Pull as the blades dip'],
 3:[1.38,2,'Set each weight when the beam is level'],
 5:[1.04,2,'Pull as the knot reaches the mark'],
 8:[.79,3,'Match the pulse of the drum'],
 10:[1.25,2,'Tighten the binding in the gold band']
};
export function beat(g){
 const job=jobs[g.part];
 if(!job)return null;
 const [period,count,hint]=job;
 const t=(g.run-g.began)/period;
 const needle=sin((t-.5)*PI);
 const width=Math.min(.92,.51+g.misses*.14);
 return {hint,count,needle,width,hit:Math.abs(needle)<=width,beat:Math.floor(t)}
}
export function canWork(g){
 const a=story[g.part];
 return !!a&&(g.part===2||Math.hypot(g.x-a.point[0],g.z-a.point[1])<=a.radius)
}
export function begin(g,part=0){
 Object.assign(g,{part,began:g.run,misses:0,hits:0,lastBeat:-1,struck:-20,pulse:-1,row:0,pull:0});
}
export function work(g){
 if(!canWork(g))return;
 const a=story[g.part],b=beat(g);
 if(g.run-g.struck<.24)return;
 g.struck=g.run;
 if(b){
   const good=b.hit&&b.beat!==g.lastBeat;
   if(g.part===2){
     g.pull=Math.min(.19,g.pull+(good?.101:.051));g.lastBeat=b.beat;
     return {cue:'oar',good}
   }
   if(good){g.hits++;g.lastBeat=b.beat}
   else g.misses++;
   if(g.hits<b.count)return {cue:good?a.cue:'tap',good}
 }
 if(g.part===11)return {done:true,cue:'wish'};
 if(g.part===7)g.garland=true;
 if(g.part===9){
   g.gift=g.run;g.phase='flame';g.part=-1;
 }else begin(g,g.part+1);
 return {advance:true,cue:a.cue,line:a.line}
}
// The rowers keep a little way on the boat while the player looks around.
export function crossing(g,dt,steady=0){
 g.pull*=Math.exp(-dt*1.42);
 g.row=clamp(g.row+dt*(.054+.043*steady+g.pull));
 if(g.row<1)return false;
 begin(g,3);
 g.crossed=true;g.x=-14.5;g.z=93.85;g.yaw=0;
 return true
}
// One track is sampled by the shuttle, passengers, blades and chase camera.
// A looping approach brings the high stern parallel to the landing.
const fairway=new T.CatmullRomCurve3([[8.42,105.3],[7.76,111.91],[2,115],[-8,114.6],[-11.72,110.67],[-11.76,102.15],[-11.7,95.4]].map(([x,z])=>new T.Vector3(x,0,z)));
export function ferry(g){
 const u=g?.part===2?g.row:g?.crossed?1:0;
 const p=fairway.getPointAt(u),d=fairway.getTangentAt(u);
 return {x:p.x,z:p.z,yaw:Math.atan2(-d.x,-d.z),u}
}
// At Kartika the wind changes. Ships weigh anchor in turn, then fan out
// along separate tracks. Keep the departing formation close to the beach.
export function departure(slot,age){
 const t=Math.max(0,age-1.6*slot),swing=smooth(0,7,t);
 const a=PI+[.04,-.24,-.087,.17,-.4,-.6,.49][slot];
 const distance=106*(1-Math.exp(-(Math.max(0,t-4)**1.45)*.0076));
 return {a,swing,distance,hoist:smooth(.8,8,t),wake:smooth(3,9,t)*(1-smooth(25,52,t))}
}

// Route the gold marker through doors and around the precinct. Build a
// walkable grid once and cache one reverse breadth-first tree per destination.
// Smooth by testing actual foot clearance, including both sides of steps.
const step=.65,W=615,H=258;
const X=i=>i%W*step-192,Z=i=>Math.floor(i/W)*step-55;
const cell=(x,z)=>Math.round((x+192)/step)+W*Math.round((z+55)/step);
function clear(x,z,u,w){
 const n=Math.ceil(Math.hypot(x-u,z-w)/.19);
 let y=floorRise(x,z);
 for(let j=1;j<=n;j++){
   const a=x+(u-x)*j/n,b=z+(w-z)*j/n;
   if(!allowed(a,b))return false;
   const h=floorRise(a,b);if(Math.abs(h-y)>.21)return false;y=h
 }
 return true
}
export function directions(){
 const mask=new Uint8Array(W*H),prev=new Int32Array(W*H),q=new Int32Array(W*H),heights=new Float32Array(W*H);
 let goal,link,near,stamp=-10,filled=0,last;
 // Fill the static grid in short idle slices while the ship is at sea.
 function fill(end){
    for(;filled<end;filled++){
      const x=X(filled),z=Z(filled);
      if(allowed(x,z)){mask[filled]=1;heights[filled]=floorRise(x,z)}
    }
 }
 function warm(){
    if(filled===mask.length)return;
    fill(Math.min(mask.length,filled+4000));
    if(filled<mask.length)setTimeout(warm,24)
 }
 if(typeof window!=='undefined')setTimeout(warm,120);
 function route(point){
   fill(mask.length);goal=point;prev.fill(-1);
   let dist=Infinity,start;
   const c=cell(...point);
   for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
      const k=c+j*W+i;if(!mask[k])continue;
      const d=(X(k)-point[0])**2+(Z(k)-point[1])**2;
      if(d<dist){dist=d;start=k}
   }
   q[0]=start;prev[start]=start;
   let head=0,tail=1;
   while(head<tail){
     const p=q[head++];
     for(let j=0;j<4;j++){
       const i=p+(j===0?-1:j===1?1:j===2?W:-W);
       if(mask[i]&&prev[i]===-1&&(Math.abs(heights[i]-heights[p])<.18||clear(X(p),Z(p),X(i),Z(i)))){
         prev[i]=p;q[tail++]=i
       }
     }
   }
 }
 return (x,z,point,t)=>{
   if(last===point&&t>=stamp&&t-stamp<.18&&near&&Math.hypot(x-link[0],z-link[1])>.53&&Math.hypot(x-near[0],z-near[1])<1.5)return link;
   near=[x,z];stamp=t;last=point;
   const [a,b]=point;
   if(Math.hypot(x-a,z-b)<3.1||clear(x,z,a,b))return link=point;
   if(goal!==point)route(point);
   const c=cell(x,z);let p=-1,best=Infinity;
   for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
     const k=c+i+j*W,d=(x-X(k))**2+(z-Z(k))**2;
     if(d<best&&prev[k]>=0&&clear(x,z,X(k),Z(k))){p=k;best=d}
   }
   if(p<0)return link=point;
   // Probe around corners too. A small obstruction near one sample can
   // leave a longer unobstructed sight line to a later point on the path.
   let bestPoint=p,skip=0;
   for(let j=0;p!==prev[p]&&j<500;j++){
     p=prev[p];
     if(j>10&&p!==prev[p]&&++skip<5)continue;
     skip=0;
     if(clear(x,z,X(p),Z(p)))bestPoint=p;
     if(j>28&&Math.hypot(X(bestPoint)-X(p),Z(bestPoint)-Z(p))>14)break
   }
   return link=[X(bestPoint),Z(bestPoint)]
 }
}
