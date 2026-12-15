import * as T from 'three';
import {Batch,v,at,dice,col,grid,cos,sin,PI,TAU} from './geometry.js';
import {homes} from './plan.js';
import {huts} from './moorings.js';
import {height} from './coast.js';
import {palette} from './roomlight.js';
import {strew} from './props.js';
import {turn} from './rooms.js';

const cane=0xbc8344,wood=0x995a2c,cream=0xfce5be,red=0x94372a,teal=0x165461;
const sides=[-1,1],r=dice(26583);
function jar(b,x,y,z,s,c){
 turn(b,x,y,z,[[0,0],[.18,.003],[.189,.024],[.21,.044],[.264,.118],[.302,.222],[.307,.288],[.289,.362],[.239,.417],[.156,.449],[.121,.467],[.116,.522],[.142,.546],[.146,.571],[.107,.575],[.099,.51],[.102,.481],[.125,.423],[0,.361]],c,24,s);
 for(const [h,w] of [[.079,.236],[.39,.267],[.404,.252],[.523,.119]])b.cyl(x,y+s*h,z,s*(w+.006),s*w,s*.013,col(cream,.68),24);
 b.cyl(x,y+.458*s,z,.114*s,.117*s,.013*s,0x221711,18)
}
function basket(b,x,y,z,s){
 b.cyl(x,y+.162*s,z,.217*s,.313*s,.321*s,0x81502c,24);
 for(let j=0;j<17;j++){
   const w=(.219+j*.00561)*s;
   b.cyl(x,y+(.017+j*.019)*s,z,w+.007,w+.011,.015*s,j===14||j===2?red:col(cane,.74+r()*.4),26)
 }
 for(let j=0;j<28;j++){
   const a=j*TAU/28;
   b.beam(v(x+.221*s*sin(a),y,z+.221*s*cos(a)),v(x+.321*s*sin(a),y+.328*s,z+.321*s*cos(a)),s*.007,cane,s*.007,4)
 }
 for(let j=0;j<37;j++){
   const a=j*2.399,k=.242*Math.sqrt(j/37);
   b.egg(x+s*k*sin(a),y+s*(.406-k*.23),z+s*k*cos(a),.051*s,.043*s,.053*s,col(j%2?0x8f8432:0xe9a62c,.66+r()*.6),[a,0,0],6)
 }
}
function rope(b,x,y,z,radius,n){
 for(let i=0;i<n;i++){
   const R=radius*(.83+.145*r());
   const g=new T.TorusGeometry(R,.015,5,23);
   b.add(g,x+r()*.04,y+.024*i,z+r()*.035,1,1,1,col(0xe1b66c,.74+.43*r()),[PI/2+.039*cos(i),.082*sin(i),0]);g.dispose()
 }
}
function loom(b,cloth,z,fabric){
 const post=(x,y,z)=>v(x,y,z);
 for(const s of sides){
   b.box(s*.831,1.076,z,.109,2.154,.116,wood);
   b.beam(v(s*.83,.034,z+.4),v(s*.83,1.2,z),.044,wood);
   b.box(s*.832,.068,z+.102,.211,.109,.691,wood)
 }
 for(const h of [.23,.77,1.13,2.03])b.beam(post(-.966,h,z+.07),post(.966,h,z+.07),.053,cane,.057,10);
 for(let i=0;i<81;i++){
    const x=(i-40)*.0174;
    cloth.beam(v(x,.766,z+.11),v(x,2.06,z+.077),.0031,i%8?cream:fabric,.0031,3)
 }
 for(let i=0;i<7;i++)b.beam(v(-.706,.82+i*.04,z+.14),v(.706,.819+i*.04,z+.14),.007,wood,.007,4);
 for(let i=0;i<46;i++)cloth.box(0,.225+i*.012,z+.132,1.381,.012,.024,i%17<2?cream:i%17<4?red:fabric);
 for(let j=0;j<15;j++){
   const x=(j-7)*.084;
   for(const s of sides)cloth.box(x+.018*s,.539,z+.146,.017,.054,.006,cream,[0,0,s*.649])
 }
 for(let j=0;j<7;j++){
   const x=(j-3)*.192,c=[red,teal,0xf19b32,cream][j%4];
   b.cyl(x,.129,z+.396,.017,.017,.235,cane,7);
   cloth.cyl(x,.102,z+.396,.066,.071,.166,c,16)
 }
}
function net(b,x,z,w){
 const p=(t,u)=>v(x+(t-.5)*w+u*.19,2.13-u*1.89-.19*sin(t*PI),z+.045*sin(6*t+4*u)+.227*u);
 for(let i=0;i<19;i++)for(let j=0;j<16;j++){
   const a=i/19,q=j/16;
   b.beam(p(a,q),p(a+.053,q+.0625),.004,cream,.004,3);
   b.beam(p(a+.053,q),p(a,q+.0625),.003,cane,.003,3)
 }
 for(let j=0;j<10;j++)b.egg(...p(j/9,0).toArray(),.062,.053,.058,red,null,7)
}
// Dried palm leaf, bleached by a season of sun.
const straw=f=>new T.Color(f,f*.93,f*.8);
function roofCourse(b,y,lower,upper,h,c,along=1.8){
 const g=new T.CylinderGeometry(upper,lower,h,28,1,true);
 b.add(g,0,y,0,1,1,1,c,null,false,9.5,along);g.dispose()
}
function furniture(parent,m,clock,fire,x,z,R,kind,serial){
 const room=at(parent,x,5.168,z);
 room.selectInstances=c=>room.visible=(c.position.x-x)**2+(c.position.z-z)**2<31**2;
 const paint=palette(m,x,5.168,z,5);
 const b=new Batch(1.79),cloth=new Batch(.71),clay=new Batch(1.21);
 // A hand-smoothed earthen floor and the plastered inside of each wall.
 const lining=new Batch(1.705);
 const disk=new T.CircleGeometry(R+.08,48);
 const earth=new Batch(2.4);
 earth.add(disk,0,.004,0,1,1,1,0xffebce,[-PI/2,0,0]);disk.dispose();
 earth.put(room,paint.surface('laterite',2.87,.47),false);
 const shades=new Batch(1.6);
 for(let j=1;j<14;j++){
   const a=j*TAU/14,w=R*Math.tan(PI/14)*2;
   const window=j===3||j===10;
   lining.frame(0,0,0,a);
   for(const [y,h] of window?[[.755,.613],[2.24,.46]]:[[1.421,1.857]])
     lining.box(0,y,R-.1,w,h,.043,0xffe6bd);
   for(let k=0;k<4;k++)lining.box(0,.141+k*.077,R-.11,w,.058,.048,k%3?0xaa4722:0x8f2e12);
   if(window){
     shades.frame(0,0,0,a);
     shades.box(0,1.823,R-.119,w*.96,.341,.039,0xffe4bf);
     continue
   }
   for(let i=0;i<11;i++){
     const X=(i-5)*w/11;
     lining.box(X,.635,R-.127,.074,.073,.012,i%2?0xcc7640:0x903922,[0,0,.79])
   }
 }
 // Tied rafters and concentric split-bamboo purlins, open to the peak.
 for(let j=0;j<7;j++){
   const a=j/7;
   const ring=new T.TorusGeometry((1-a)*R*.962,.031,5,28);
   b.add(ring,0,2.846+2.344*a,0,1,1,1,wood,[PI/2,0,0]);ring.dispose()
 }
 lining.put(room,paint.plaster,false);
 shades.put(room,paint.surface('bamboo',1.93,.75),false);
 const colour=[teal,red,0x7c5029,0x215855,0xbb6919][serial%5];
 // Interlocking cane on a rope-bound cot. Bundles of cloth sit at the head.
 const cx=-R+.877;
 for(const s of sides)for(const t of sides){
   b.cyl(cx+s*.449,.213,t*1.04,.059,.044,.449,wood,9);
   b.cyl(cx+s*.449,.378,t*1.04,.061,.061,.073,cane,10)
 }
 for(const s of sides){
   b.box(cx+s*.447,.371,0,.072,.093,2.14,wood);
   b.box(cx,.376,s*1.029,.924,.092,.074,wood)
 }
 for(let i=0;i<56;i++)cloth.box(cx,.411,-1+i*.036,.91,.019,.028,i%9===0?red:cane);
 for(let i=0;i<21;i++)cloth.box(cx-.417+i*.0416,.414,0,.025,.018,2.05,cream);
 cloth.box(cx,.452,.38,.857,.061,1.272,colour);
 for(const s of sides)for(const t of [0,.044,.069])cloth.box(cx,.485,.38+s*(.54-t),.858,.009,.019,t===0?red:cream);
 cloth.egg(cx,.515,-.684,.413,.083,.23,0xe4bc89,[0,.09,0],14);
 // Woven mat and small boundary stripes.
 for(let j=0;j<69;j++){
   const tone=j===5||j===63?red:j<8||j>60?colour:col(0xddaf78,.65+r()*.37);
   cloth.box(0,.015,(j-34)*.031,1.423,.012,.0296,tone);
 }
 for(const s of sides)for(let j=0;j<42;j++){
   const x=(j-20.5)*.033;
   cloth.beam(v(x,.011,s*1.06),v(x+.012,.006,s*(1.107+r()*.059)),.0046,cane,.0046,4)
 }
 for(const s of sides){
   b.box(R-.56,.47,s*.856,.077,.94,.092,cane);
   b.box(R-.903,.473,s*.856,.076,.94,.097,wood)
 }
 for(const y of [.267,.945])for(let j=0;j<5;j++)b.box(R-.902+j*.099,y,0,.093,.068,1.98,wood);
 const wares=[];
 for(let j=0;j<4;j++){
   const size=.441+.197*r(),tint=col(0xc25928,.68+.68*r());
   if(j===0)jar(clay,R-.708,.976,.84,size,tint);
   else wares.push({kind:j===1?'ewer':j===2?'cup':kind===1?'jar':'elephant',
     x:R-.708,y:.979,z:.84-j*.411,turn:j===3?-.34:-PI*.5,span:j===1?.44:j===2?.266:.259})
 }
 wares.push({kind:'skillet',x:R-.719,y:.301,z:.73,span:.37,turn:-.03},
    {kind:'spoon',x:R-.701,y:.98,z:-.822,span:.254,turn:.33});
 strew(room,m,wares,{cell:0,near:4,mid:10,far:20,material:paint.goods(),shadow:false});
 basket(clay,R-.712,.298,.23,.766);jar(clay,R-.751,.302,-.427,.781,0xa25334);
 const back=-R+.566;
 if(kind===0)loom(b,cloth,back,colour);
 if(kind===1){
    for(const h of [.41,.964,1.52])for(let j=0;j<6;j++){
      if(!j)b.box(0,h,back,2.41,.059,.386,wood);
      jar(clay,(j-2.5)*.386,h+.033,back,.419+r()*.246,j%3===0?0x763922:0xc15b32)
    }
    for(const s of sides)b.box(1.156*s,.79,back-.176,.071,1.58,.071,wood)
 }
 if(kind===2){
    b.box(0,2.196,back,2.38,.074,.121,wood);
    for(const s of sides)b.box(s*1.122,1.106,back,.08,2.212,.081,cane);
    net(cloth,0,back,2.02);rope(cloth,1,.039,back+.667,.279,11)
 }
 jar(clay,-1.481,.007,back+.887,1.14,0xc16838);
 jar(clay,-1.132,.007,back+1.225,.624,0xab4c2e);
 basket(clay,1.42,.013,-1.277,.947);
 const lx=1.86,lz=-1.44;
 b.cyl(lx,.473,lz,.055,.047,.946,wood,8);
 b.cyl(lx,.91,lz,.131,.141,.057,cane,14);
 turn(clay,lx,.95,lz,[[0,0],[.113,0],[.176,.094],[.159,.112],[.131,.067],[0,.041]],0xa54d24,18);
 fire(room,[[lx,1.073,lz,.662]],clock,{value:1});
 b.put(room,m.rail,false);cloth.put(room,paint.tint,false);clay.put(room,paint.terracotta,false)
}

export function village(parent,m,clock,fire){
 const walls=new Batch(2.84),woodwork=new Batch(1.55),roof=new Batch(1.07);
 for(const [i,[x,z,R,kind]] of homes.entries()){
   const y=5.168,step=TAU/14,side=R*Math.tan(step*.5),ochre=[0xf9ce91,0xfde2b7,0xdea66d][i%3];
   walls.frame(x,y,z);roof.frame(x,y,z);
   walls.cyl(0,-.144,0,R+.233,R+.128,.282,col(0xdda475,.87),28);
   // One open facet faces the shore. Two high lattice windows let light in.
   for(let j=0;j<14;j++){
     const a=j*step;
     walls.frame(x,y,z,a);woodwork.frame(x,y,z,a);
     const window=j===3||j===10;
     const span=2*side+.047;
     if(j!==0){
       const h=window?1.073:2.871;
       walls.box(0,h/2,R,span,h,.181,ochre);
       for(const [l,H,c] of [[.152,.302,0xad5534],[.343,.036,cream],[.417,.046,red],[.467,.019,red],[2.378,.079,0x935331],[2.468,.025,red]])walls.box(0,l,R,span+.018,H,.205,c);
       if(window){
          walls.box(0,2.45,R,span,.901,.184,ochre);
          for(const s of sides)walls.box(s*(side-.104),1.53,R,.232,.971,.195,ochre);
          for(let t=-3;t<=3;t++)woodwork.box(t*(side-.21)/4,1.541,R,.035,.965,.047,wood);
          for(const h of [1.083,1.98])woodwork.box(0,h,R,span,.076,.267,cane)
       }
     }else{
       const gap=.837;
       walls.box(0,2.56,R,span,.586,.192,ochre);
       for(const s of sides){
         if(side>gap)walls.box((gap+side)*.5*s,1.126,R,side-gap+.046,2.29,.186,ochre);
         woodwork.cyl(s*gap,1.24,R,.081,.062,2.48,cane,9);
         for(let j=0;j<4;j++)woodwork.cyl(s*gap,2.133+j*.027,R,.081,.081,.023,cream,12)
       }
       woodwork.box(0,2.274,R,span+.12,.135,.251,wood);
       walls.box(0,-.084,R+.279,1.91,.156,.704,0xbb8660)
     }
     woodwork.cyl(side-.015,1.396,R-.109,.075,.063,2.82,wood,8);
     woodwork.beam(v(0,5.366,0),v(0,2.341,R*1.227),.056,cane,.081,8);
     woodwork.beam(v(-side,2.764,R-.134),v(side,2.764,R-.134),.068,wood,.063,7)
   }
   roofCourse(roof,3.957,R*1.235,.131,3.114,straw(.7),2.6);
   for(let j=0;j<6;j++){
      const h=j/6;
      roofCourse(roof,2.552+j*.508,R*1.247*(1-h)+.084,R*1.247*(1-h-.166667)+.055,.558,straw(.8+r()*.37),.5)
   }
   roof.cyl(0,5.601,0,.33,.131,.373,straw(.95),14);
   for(let k=0;k<134;k++){
      const a=k*TAU/134,d=R*1.25,b=a+.059;
      roof.face(v(cos(a)*d,2.328,sin(a)*d),v(cos(b)*d,2.328,sin(b)*d),
        v(cos(b)*(d+.132),2.072+r()*.131,sin(b)*(d+.132)),v(cos(a)*(d+.156),2.031+r()*.159,sin(a)*(d+.156)),straw(.7+r()*.5))
   }
   furniture(parent,m,clock,fire,x,z,R,kind,i)
 }
 walls.put(parent,m.rock);woodwork.put(parent,m.rail);roof.put(parent,m.thatch);
 for(const [x,z,w,d] of huts){
    const node=at(parent,x,height(x,z)+.047,z),b=new Batch(1.26),cargo=new Batch(.72);
    node.selectInstances=c=>node.visible=(c.position.x-x)**2+(c.position.z-z)**2<55**2;
    for(const s of sides){
      const X=s*(w-.995);
      for(const t of sides)for(const j of sides)b.box(X+t*.493,.143,-.326+j*.313,.093,1.321,.091,wood);
      for(let j=0;j<5;j++)b.box(X,.799,j*.181-.689,1.33,.081,.174,cane);
      if(s>0){basket(cargo,X+.263,.843,-.302,1.031);jar(cargo,X-.37,.844,-.52,.694,0xa7562f)}
      else{rope(cargo,X-.1,.872,-.32,.271,10);jar(cargo,X+.39,.834,-.17,.551,0xc26831)}
      for(let j=0;j<3;j++)b.beam(v(X-.881+s*.084*j,0,-d+.223),v(X+.328+s*.184*j,2.746,-d+.112),.035,cane,.022,7)
    }
    for(let j=0;j<5;j++)b.beam(v(-2.326,.58+j*.119,-d+.18),v(2.395,.612+j*.116,-d+.154),.053,col(cane,.54+j*.091),.037,8);
    const paint=palette(m,x,height(x,z)+.047,z,5);
    for(const s of sides){
      const A=(w-.99)*s;
      b.beam(v(A,1.764,-.47),v(A,3.6,-.32),.012,cane);
      turn(cargo,A,1.661,-.47,[[0,0],[.058,.012],[.16,.103],[.159,.124],[0,.073]],0xd1873f,18);
      for(const j of sides)b.beam(v(A,2.161,-.449),v(A+j*.142,1.784,-.469),.008,cane)
    }
    fire(node,sides.map(s=>[s*(w-.99),1.795,-.41,.65]),clock,{value:1});
    net(cargo,0,-d+.367,2.45);
    b.put(node,paint.surface('saltwood',3.4,.91));cargo.put(node,paint.tint,false);
    strew(node,m,[{kind:'shaft',x:w-1.44,y:.03,z:-d+.28,roll:.34,turn:.18},
      {kind:'shaft',x:w-1.32,y:.03,z:-d+.29,roll:.19,turn:.33},
      {kind:'skillet',x:-w+.657,y:.844,z:-.639,span:.37,turn:1.35}],
      {near:5,mid:14,far:25,material:paint.goods(),cell:0})
 }
}
