import * as T from 'three';
import {grid,v,PI,TAU,sin,cos,smooth,dice,col} from './geometry.js';

// Local coordinates in metres. The surface code travels with the UVs so
// jewellery, hair and brocade share the wearer's draw and skeleton.
const gold=0xe9a544,pearl=0xffebbe;
function metal(b,draw){
 const start=b.size;
 draw();
 for(let j=start;j<b.size;j++)b.buf[11*j+9]+=256
}
function sheet(b,n,k,at,c,kind=0){
 const g=grid(n,k,(u,t)=>{
   const [x,y,z,s=u,h=t]=at(u,t);
   return [x,y,z,undefined,kind*64+s,h]
 });
 b.add(g,0,0,0,1,1,1,c,null,false);g.dispose()
}
function ring(b,x,y,z,rx,ry,thick,c,tilt=0,segments=24){
 const g=new T.TorusGeometry(1,thick/rx,7,segments);
 b.add(g,x,y,z,rx,ry,rx,c,[0,tilt,0],false);
 g.dispose()
}

// Curved panels sweep away from a central part. Hair roots sit lower at
// the temples and follow the ear down to the nape. Strand coordinates turn
// with the locks. A few narrow wisps stand free of the silhouette.
export function hairline(b,woman,grey,detail,phase){
 const tone=grey?0x46362d:woman?0x211613:0x281a13;
 const count=detail?54:26,depth=detail?30:15;
 const style=.5+.5*sin(phase*1.75);
 const cap=(side,u,t,lift=0)=>{
    const a=PI*u,temple=smooth(.38,1.19,a);
    const hairline=1.651+(woman?.006:-.005+.012*style)+.005*sin(6*a)+.0013*sin(31*a)-.065*temple
      -.017*Math.exp(-((a-1.25)**2)/.014)-.074*smooth(1.52,2.6,a);
    const low=Math.acos(Math.min(.999,(hairline-1.602)/.125));
    const p=low*(1-t);
    const sweep=a+.178*sin(a)*sin(PI*t)+.034*sin(a*2.3+4*t)*sin(a);
    const w=u-.44*t+.12*sin(PI*t)*cos(a);
    const ridge=(woman?.0032:.0017)*sin(38*w+sin(a*7+t*4))+.00087*cos(81*w);
    const part=woman?.0036*Math.exp(-u*u*1400)*sin(p):0;
    // Seat the edge into the scalp. Build volume through the crown.
    const root=Math.exp(-t*24);
    const r=lift+.004+ridge*sin(p)-part+.003*sin(PI*t)-root*(woman?.004:.006);
    const x=(.081+r)*sin(p)*sin(sweep);
    const z=-.015-(.116+r+.005*cos(a))*sin(p)*cos(sweep);
    return [side*x,1.602+(.118+r)*cos(p),z,4.02+.82*w,t]
 };
 const rng=dice(901);
 for(const side of [-1,1]){
   sheet(b,count,depth,(u,t)=>cap(side,u,t),tone,3);
   if(!detail)continue;
   for(let i=0;i<144;i++){
     const root=.008+.5*rng(),len=.17+.54*rng(),loose=rng()**3;
     const width=.00062+.0022*rng();
     sheet(b,1,10,(u,t)=>{
       const a=root+.01*sin(t*4+root*7)+width*(u-.5)*(1-.86*t);
       const p=cap(side,a,t*len,.00034+loose*.0038*sin(t*PI));
       p[1]-=.006*(1-t)**6*(.17+loose);
       p[3]-=2;
       return p
     },col(tone,.48+1.7*rng()),3)
   }
 }
 // The bun is wound in a spiral, with changing strand direction.
 if(woman||style>.35){
   sheet(b,detail?56:24,detail?20:10,(u,t)=>{
     const a=TAU*u,f=PI*t,r=(woman?.061:.044)+.0026*sin(a*5+f*6);
     return [r*sin(f)*cos(a),1.604+.86*r*cos(f),.089+r*sin(f)*sin(a),2.01+u+.19*t,t]
   },tone,3)
 }
}
function blossom(b,x,y,z,size,angle,full){
 const petals=full?7:4;
 for(let j=0;j<petals;j++){
   const a=angle+TAU*j/petals;
   const radius=size*.52;
   b.egg(x+radius*cos(a),y+radius*sin(a),z-.0013*cos(3*a),size*.64,size*.35,size*.44,
     j%2?0xffedd1:0xfff6df,[.24*sin(a),.31*cos(a),a],6)
 }
 b.egg(x,y,z-.003,size*.36,size*.36,size*.32,0xf4b24e,null,6)
}
export function braid(b){
 // Three locks take turns going over and under. The path turns from the
 // nape around the shoulder and down the front. Frame by arc length for
 // even spacing of the plait along the bend.
 const path=new T.CatmullRomCurve3([
   v(-.008,1.604,.116),v(-.078,1.539,.083),v(-.109,1.487,.016),
   v(-.135,1.437,-.057),v(-.126,1.35,-.147),v(-.128,1.244,-.192),
   v(-.121,1.139,-.164),v(-.102,1.055,-.171)
 ]);
 const N=114,frames=path.computeFrenetFrames(N,false);
 const at=(t,x,y)=>{
   const j=Math.round(t*N);
   return path.getPointAt(t).addScaledVector(frames.normals[j],x).addScaledVector(frames.binormals[j],y)
 };
 for(let j=0;j<3;j++){
   sheet(b,12,N,(u,t)=>{
     const q=t*TAU*4.26+TAU*j/3,a=TAU*u,r=.0155-.007*t;
     const p=at(t,r*(1.31*sin(q)+.92*cos(a)),r*(.803*sin(2*q)+.88*sin(a)));
     return [p.x,p.y,p.z,2.1+u*.264+t*.078,t]
   },[0x201512,0x291b15,0x171010][j],3)
 }
 for(let j=0;j<12;j++){
   const t=.305+j*.04386,p=path.getPointAt(t);
   blossom(b,p.x+.021*cos(j*.96),p.y,p.z-.024-.005*sin(j*.96),.0105-.0023*t,j*1.37,true)
 }
 metal(b,()=>{
   for(const y of [1.067,1.061,1.055])b.cyl(-.103,y,-.171,.017,.017,.0036,gold,20)
 })
 b.egg(-.097,1.032,-.172,.016,.031,.015,0x2b1a15,[0,0,-.183],16)
}

export function ornaments(b,detail){
 metal(b,()=>{
   for(const d of [-1,1]){
     const x=.077*d;
     b.egg(x,1.545,-.015,.007,.007,.005,gold,null,10);
     ring(b,x,1.533,-.016,.0095,.014,.0016,gold,d*.46);
     b.egg(x,1.517,-.016,.011,.006,.009,gold,null,12);
     for(let i=-2;i<=2;i++)b.egg(x+i*.004,1.511-.003*cos(i),-.021+.001*i*i,.0022,.0035,.0022,pearl,null,7)
   }
   if(detail){
     ring(b,.016,1.558,-.132,.0031,.0037,.00068,gold,-.53);
     b.egg(.018,1.559,-.133,.0012,.0012,.0012,pearl)
   }
 });
 // Pigment hugs the forehead. The centre follows its nod and eye turn.
 b.egg(0,1.633,-.1218,.0042,.0053,.0026,0xaa1615,null,16)
}

// A single continuous shoulder cloth. Give the soft folds a different
// phase at waist and shoulder. The end wraps back up from behind the hip.
export function sari(b,c,trim,detail){
 const n=detail?72:36;
 const front=(u,t,extra=0)=>{
   const w=u-.5,drop=.50*t;
   const x=-.114+.223*t+w*(.109+.052*t);
   const y=1.451-drop+.014*w+.021*w*sin(PI*t)-.018*smooth(.86,1,t);
   const swell=.030*Math.exp(-(((y-1.253)/.082)**2));
   const profile=.040+.113*smooth(0,.29,t)+swell-.055*smooth(.869,1,t);
   const bend=x*x*(.73+1.22*smooth(.31,.88,t)+2.1*smooth(.87,1,t));
   const pleat=(.0046+.002*sin(5*t))*sin(34*u+1.27*sin(t*5)+.39*sin(t*13+u*4))+.002*sin(61*u-t*7);
   return [x,y,-profile+bend+pleat-extra,u*.177,t*.553]
 };
 const cloth=(u,t,extra)=>{
   if(t<=.75)return front(u,1-t/.75,extra);
   const a=(t-.75)*TAU*2,base=front(u,0,extra);
   base[2]+=.108*(1-cos(a))*.5;
   base[1]+=.009*sin(a)-.064*smooth(1.64,PI,a);
   base[4]=-(t-.75)*.56;
   return base
 };
 sheet(b,n,detail?60:36,(u,t)=>cloth(u,t,0),c,5);
 for(const [lo,span] of [[0,.113],[.137,.017],[.847,.017],[.887,.113]]){
   sheet(b,detail?8:3,detail?60:36,(u,t)=>{
     const p=cloth(lo+u*span,t,.0016);
     return [...p.slice(0,3),u,p[4]]
   },trim,6)
 }
 // Two strings of varying bead sizes on a continuous cord. The pendant
 // lies on top of the folds instead of piercing them.
 metal(b,()=>{
   for(let j=0;j<(detail?2:1);j++){
     let last=null;
     for(let i=-11;i<=59;i++){
       const a=PI*i/48,s=Math.max(0,sin(a)),x=(.071+.008*j)*cos(a),y=1.46-(.11+.036*j)*s-.012*Math.max(0,-sin(a));
       const z=-.037-(.105+.033*j)*s**1.17-.022*s*s-.008*smooth(.005,.035,-x)+.145*Math.max(0,-sin(a));
       const p=v(x,y,z),r=i%4?.00185:.00344;
       if(last)b.beam(last,p,.00091,gold,.00091,5);
       b.egg(x,y,z,r,r*1.18,r,i%4?gold:pearl,null,7);
       last=p
     }
   }
   const y=detail?1.304:1.34,z=detail?-.202:-.170;
   ring(b,0,y,z,.012,.014,.0023,gold);
   b.egg(0,y,z,.009,.011,.003,gold,null,14);
   for(let i=-2;i<=2;i++)b.egg(i*.0048,y-.017+.0014*i*i,z,.002,.003,.002,pearl);
   b.egg(0,y,z-.0033,.0047,.006,.002,0x971724,null,10)
 })
}
