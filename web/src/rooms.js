import * as T from 'three';
import {at,v,mesh,grid,Batch,dice,col,PI,TAU,mix,clamp,cos,sin} from './geometry.js';
import {field} from './field.js';
import {strew} from './props.js';
import {stonePanels} from './stone-depth.js';
import {cutStone} from './flags.js';
import {flowers} from './life.js';
import {palette,dust,votive} from './roomlight.js';
import {shrines,instruments,bays,offering} from './plan.js';
import {incense} from './incense.js';

const gold=0xc88737,rim=0xf4bc62,coal=0x423832,cream=0xffecd1,iron=0x382e26,ash=0x7f8182,earth=0xb98762;
const sides=[-1,1];
const r=dice(63081);
const rand=(base=cream,q=1)=>col(base,q*(.81+.31*r()));

// A few joint profiles, used throughout the interior, are lathed at real scale.
export function turn(b,x,y,z,profile,c,count=24,scale=1){
 const g=new T.LatheGeometry(profile.map(([rad,h])=>new T.Vector2(rad,h)),count);
 b.add(g,x,y,z,scale,scale,scale,c,null,false);g.dispose()
}
function hoop(b,x,y,z,rad,t,c,vertical=false,n=42){
 const g=new T.TorusGeometry(rad,t,7,n);
 b.add(g,x,y,z,1,1,1,c,vertical?null:[PI/2,0,0],false);g.dispose()
}
function lotus(b,x,y,z,size,c,up=false){
 const f=up?1:-1;
 for(let j=0;j<2;j++){
   const n=j?12:20;
   for(let i=0;i<n;i++){
     const a=i*TAU/n+j*.21,R=size*(j?.296:.641);
     b.egg(x+R*sin(a),y+size*f*(j?.073:.026),z+R*cos(a),size*(j?.104:.11),size*.066,size*(j?.219:.33),rand(c),[0,a,0],8)
   }
 }
 b.cyl(x,y+.112*size*f,z,size*.18,size*.179,size*.14,c,24);
 hoop(b,x,y,z,size*.995,size*.029,c);
 hoop(b,x,y,z,size*1.046,size*.014,c);
}
function pointLamp(room,x,y,z,s=1,small=false){
 const {bronze:b,points}=room;
 if(!small){
   turn(b,x,y,z,[[0,0],[.285,.001],[.294,.042],[.274,.068],[.171,.139],[.13,.15],[.128,.214],[.085,.257],[.047,.32],[.048,.79],[.114,.846],[.159,.906],[.151,.962],[.085,.985],[.082,1.024],[.246,1.047],[.31,1.099],[.296,1.134],[.229,1.101],[0,1.08]],gold,24,s);
   for(const [h,r,t] of [[.071,.26,.012],[.185,.129,.012],[.372,.067,.021],[.723,.066,.017],[.929,.153,.01],[1.107,.307,.012]])hoop(b,x,y+h*s,z,r*s,t*s,rim,false,24);
   turn(b,x,y+s*1.085,z,[[.092,0],[.047,.063],[.079,.116],[.048,.163],[.012,.211],[0,.25]],rim,16,s);
   for(let k=0;k<5;k++){
     const a=TAU*k/5,X=x+s*.264*sin(a),Z=z+s*.264*cos(a);
     b.egg(X,y+1.114*s,Z,.042*s,.024*s,.072*s,0x402419,[0,a,0],6);
     points.push([X,y+s*1.151,Z,.55*s])
   }
 }else{
   turn(b,x,y,z,[[0,.002],[.057,.002],[.09,.018],[.119,.072],[.121,.085],[.105,.088],[.088,.05],[0,.036]],0xce7034,16,s);
   b.cyl(x,y+s*.071,z,.103*s,.1*s,.012*s,0x673617,16);
   points.push([x,y+.107*s,z+.068*s,.45*s])
 }
}
// UVs stay in the source photograph. Displacement and silhouette are geometry.
function relief(batch,key,x,y,z,w,h,uv,depth,tint,nx,ny){
 const sample=field(key);
 const g=grid(nx,ny,(u,t)=>{
    if(key==='surya'&&t>.816){
       const f=(t-.816)/.184;
       u=.5+(u-.5)*Math.sqrt(1-f*f*.978)
    }
    const U=mix(uv[0],uv[2],u),V=1-mix(uv[3],uv[1],t);
    const k=clamp(Math.min(u,1-u,t,1-t)*24);
    const lift=depth*k*(.19*Math.sqrt(sin(u*PI))+.89*sample(U,V));
    return [(u-.5)*w,(t-.5)*h,lift,null,U,V]
 });
 batch.add(g,x,y,z,1,1,1,tint,null,false);g.dispose()
}

const slabs=[];
function flags(room,x0,x1,z0,z1,scale=1,drain=false){
 const {joints,stone}=room;
 const nz=Math.round((z1-z0)/(.84*scale));
 for(let j=0;j<nz;j++){
   const a=mix(z0,z1,j/nz),b=mix(z0,z1,(j+1)/nz);
   let x=x0;
   while(x<x1){
     let end=x+scale*(.92+.73*r());
     if(end>x1-.55*scale)end=x1;
     const X=(x+end)/2,Z=(a+b)/2,gap=.005+r()*.005;
     const y=(drain?.003*Z+.002*Math.abs(X):0)+(r()-.5)*.003;
     const t=new T.Matrix4().makeScale(end-x-gap,1,b-a-gap);
     if(drain){t.elements[9]=.003*(b-a);t.elements[1]=.002*Math.sign(X)*(end-x)}
     t.setPosition(X,y,Z);
     joints[~~(r()*4)].push([t,rand(drain?0x98acac:0xe4d6bf,drain?1.31:1.32)]);
     x=end
   }
 }
 stone.frame().box((x0+x1)/2,-.049,(z0+z1)/2,x1-x0,.049,z1-z0,0x433b34);
 if(drain){
   for(const s of sides)stone.box(.113*s,-.002,-4.42,.044,.042,1.18,ash);
   stone.box(0,-.009,-4.42,.184,.024,1.18,0x232423);
   stone.box(0,.069,-4.985,.28,.162,.062,0x211c17)
 }
}
function lay(room){
 for(let j=0;j<4;j++){
   const list=room.joints[j];if(!list.length)continue;
   if(!slabs[j]){
     // A coarser tessellation retains the chipped returns on every side.
     const g=cutStone(900+j),idx=[],rows=[0,1,2,3,5,10,16,21,23,24,25,26],cols=[0,1,2,3,5,10,17,23,28,30,31,32,33];
     for(let i=1;i<rows.length;i++)for(let k=1;k<cols.length;k++){
       const p=rows[i-1]*34+cols[k-1],q=rows[i]*34+cols[k-1],d=cols[k]-cols[k-1];
       idx.push(p,p+d,q,p+d,q+d,q)
     }
     g.setIndex(idx);slabs[j]=g
   }
   const mesh=new T.InstancedMesh(slabs[j],room.paint.floor,list.length);
   list.forEach(([transform,tint],i)=>{mesh.setMatrixAt(i,transform);mesh.setColorAt(i,tint)});
   mesh.receiveShadow=true;room.parent.add(mesh)
 }
}
function chamber(world,m,x,y,z,type,range,cull){
 const parent=at(world,x,y,z),paint=palette(m,x,y,z,type);
 // Resolve close opaque walls before the landscape and distant sculpture.
 parent.renderOrder=-6;
 const room={parent,paint,type,points:[],joints:[[],[],[],[]],stone:new Batch(3.29),plaster:new Batch(2.49),bronze:new Batch(.79),tint:new Batch(1.3),carvings:{}};
 parent.selectInstances=c=>{
   const p=c.position;
   const near=(p.x-x)**2+(p.z-z)**2<range*range;
   parent.visible=near&&(!cull||cull(p));
 };
 return room
}
function finish(o,fire,clock){
 lay(o);
 for(const k of ['stone','plaster','bronze','tint'])if(o[k].size)o[k].put(o.parent,o.paint[k],false);
 for(const [key,b] of Object.entries(o.carvings))b.put(o.parent,o.paint.carving(key),false);
 if(o.points.length)fire(o.parent,o.points,clock,{value:1})
}
const panel=(room,key)=>room.carvings[key]??=new Batch();

// The wall finish is deliberately spare above the triple moulding.
function chamberWall(room,x,z,angle,span,h,opening,head){
 const b=room.stone.frame(x,0,z,angle),w=room.plaster.frame(x,0,z,angle);
 const half=span/2;
 const pieces=opening?[[-half,-opening],[opening,half]]:[[-half,half]];
 for(const [l,u] of pieces){
   const X=(l+u)/2,W=u-l;
   w.box(X,h/2,0,W+.014,h,.36,rand(cream,1.13));
   for(const [Y,H,D,C] of [[.108,.216,.19,0xba9f7f],[.242,.063,.166,0xf3d8b7],[.294,.048,.081,cream],[1.447,.047,.054,cream],[1.512,.066,.077,cream],[1.582,.036,.045,cream],[h-.37,.19,.16,cream],[h-.158,.24,.27,cream]])
     b.box(X,Y,.18+D/2,W,H,D,rand(C));
 }
 if(opening){
   w.box(0,(h+head)/2,0,2*opening+.05,h-head+.02,.36,cream);
   for(const s of sides)for(let i=0;i<4;i++){
     const k=opening+.076+i*.114;
     b.box(s*k,head/2,.19,.134,head,.32-i*.046,rand(i===1?ash:0xb2adaa));
     b.box(0,head+.048+i*.115,.19,k*2+.113,.13,.32-i*.046,rand(0x968f7e))
   }
   const reliefs=panel(room,'procession').frame(x,0,z,angle);
   relief(reliefs,'procession',0,head+.7,.21,2*opening+.97,.441,[.037,.743,.717,.868],.074,col(cream,1.28),48,9);
   b.box(0,head+.944,.24,2*opening+1.27,.14,.67,cream)
 }
 b.frame();w.frame()
}
function corbel(room,half,bottom,step,n){
 const b=room.stone;
 let end=half;
 for(let i=0;i<n;i++){
   const y=bottom+i*step;
   const d=(half-.98)/n;
   for(let k=0;k<4;k++){
     b.frame(0,0,0,k*PI/2);
     b.box(0,y+step*.5,end-d*.5,2*end+.06,step+.025,d+.19,rand(cream,.91));
     b.box(0,y+.052,end-d,2*end,.103,.15,rand(cream,.68));
   }
   end-=d
 }
 b.frame().box(0,bottom+n*step,0,2.4,.41,2.4,coal);
 lotus(b,0,bottom+n*step-.237,0,.77,cream)
}
function corridor(room,x,z,a,len,w,head){
 const b=room.stone.frame(x,0,z,a),metal=room.bronze.frame(x,0,z,a);

 const rows=12;
 for(const s of sides){
   b.box(s*(w+.45),head*.5,len/2,.75,head,len,0x4b3d32);
   for(let j=0;j<rows;j++){
     let l=0;
     while(l<len){
       let span=1.22+r()*.71;
       if(l+span+.5>len)span=len-l;
       b.box(s*(w+.168),head*(j+.5)/rows,l+span/2,.34+.031*r(),head/rows-.007,span-.009,rand(j===0?earth:0xc0ac93));
       l+=span
     }
   }
   for(const [y,h,d] of [[.082,.164,.104],[.208,.088,.073],[1.53,.074,.048],[head-.33,.19,.21],[head-.131,.181,.341]])b.box(s*(w-d/2),y,len/2,d,h,len,rand());
 }
 b.box(0,head+.148,len/2,2*w+.32,.44,len+.08,0x8b7560);
 for(let j=0;j<=Math.round(len/2.12);j++){
   const z=j*len/Math.round(len/2.12);
   metal.box(0,head-.263,z,w*2,.211,.24,iron);
   for(const s of sides)metal.box(0,head-.263+s*.108,z,w*2,.037,.296,0x6c5944);
 }
 b.frame();metal.frame()
}
function column(room,x,z){
 const b=room.stone.frame(x,0,z),plaque=panel(room,'gallery'),belt=panel(room,'procession');
 for(const [a,h,rad,n,c] of [[0,.27,1.29,4,.71],[.27,.19,1.32,4,1.16],[.46,.35,1.2,4,.88],[.81,.16,1.28,4,1.12],[.97,.31,1.14,8,.86],[1.28,.23,1.2,8,1],[1.51,5.7,1.04,8,.71],[7.21,.19,1.13,8,.96],[7.4,.49,1.19,8,1],[7.89,.22,1.26,8,1.12],[8.11,.57,1.34,8,.81],[8.68,.17,1.52,8,.99],[8.85,.27,1.59,4,.86],[9.12,.56,1.69,4,1.11],[9.68,.48,1.82,4,1.06]]){
   if(n===4)b.box(0,a+h/2,0,rad*2,h,rad*2,rand(cream,c));
   else b.cyl(0,a+h/2,0,rad,rad,h,rand(cream,c),n,[0,PI/8,0])
 }
 for(let k=0;k<8;k++){
   const a=k*PI/4;
   b.frame(x,0,z,a);plaque.frame(x,0,z,a);belt.frame(x,0,z,a);
   for(const s of sides)b.cyl(s*.384,4.32,.944,.047,.045,5.65,rand(),8);
   for(const y of [1.57,3.58,5.16,7.16,7.39,7.92,8.04])b.box(0,y,1.012,.861,.063,.206,rand(cream,.89));
   for(let h=0;h<3;h++){
     const base=[1.63,3.64,5.22][h],end=[3.52,5.1,7.11][h];
     const u=.028+((h+k)%5)*.183;
     relief(plaque,'gallery',0,(base+end)/2,.962,.722,end-base,[u,.18,u+.175,.942],.163,col(cream,1.44),12,24)
   }
   relief(belt,'procession',0,7.65,1.119,.911,.432,[.07,.32,.32,.63],.081,col(cream,1.17),12,7);
   b.egg(0,8.379,1.143,.361,.339,.29,rand(cream),[.47,0,0],10)
 }
 b.frame();
}
function greatHall(room,clock){
 const b=room.stone;
 flags(room,-9.18,9.18,-9.18,9.18,1.22);
 for(let k=0;k<4;k++){
   const a=k*PI/2,d=k===3?15.93:7.27;
   chamberWall(room,9.32*sin(a),9.32*cos(a),a+PI,18.7,10.55,1.642,5.903);
   corridor(room,9.08*sin(a),9.08*cos(a),a,d,1.657,5.91);
   if(k%2===1)flags(room,k===1?9.18:-25.02,k===1?16.19:-9.18,-1.71,1.71);
   else flags(room,-1.71,1.71,k===0?9.18:-16.25,k===0?16.25:-9.18);
 }
 for(const i of sides)for(const j of sides){
   column(room,i*3.8,j*3.8);
   pointLamp(room,i*2.12,0,j*7.92,1.043);
   pointLamp(room,i*2.13,0,j*3.8,.953);
   for(let k=0;k<3;k++)pointLamp(room,i*(2.71+k*.388),.025,j*5.23,.85,true);
 }
 for(const s of sides){
   b.box(3.8*s,10.36,0,1.21,.96,18.32,rand());
   b.box(0,10.26,3.8*s,18.32,.91,1.26,rand());
   for(let k=0;k<2;k++){
     const x=k===0?-13.53:-21.47;
     b.box(x,1.44,s*1.463,.57,.194,.5,rand());
     b.box(x,1.31,s*1.533,.32,.22,.31,rand());
     pointLamp(room,x,1.54,s*1.341,1.3,true)
   }
 }
 for(const s of sides){
   room.tint.frame();
   flowers(room.tint,0,7.121,s*3.79,5.51,1.183,58);
   flowers(room.tint,0,6.991,s*3.79,5.51,1.42,68);
   room.tint.frame(0,0,0,PI/2);
   flowers(room.tint,0,7.13,s*3.79,5.512,1.296,62)
 }
 room.tint.frame();
 corbel(room,9.28,10.54,.424,14);
 dust(room.parent,0,.27,10.7,3.1,5.74,7.77,clock);
 dust(room.parent,9.43,.18,0,9.26,5.86,3,clock)
}

// The comparison figure has lost its wrists. Carve the missing sections in
// the round. The stem passes between the thumb and the curled fingertips.
function lotuses(room,s){
 const {stone:b,bronze:m,tint:t}=room;
 const wrist=v(.599*s,3.934,.749),elbow=v(.463*s,3.688,.393);
 const arm=col(0xe3e3e9,1.34);
 b.egg(elbow.x,elbow.y,elbow.z,.112,.123,.133,arm,null,15);
 const axis=wrist.clone().sub(elbow).normalize(),u=v(1,0,0).cross(axis).normalize(),w=u.clone().cross(axis);
 const forearm=grid(32,24,(i,k)=>{
    const a=i*TAU,p=elbow.clone().lerp(wrist,k),r=.103+.026*sin(k*PI)-.037*k;
    return p.addScaledVector(u,r*cos(a)).addScaledVector(w,r*sin(a)).toArray()
 });
 b.add(forearm,0,0,0,1,1,1,arm);forearm.dispose();
 for(const [a,h,R] of [[.55,.61,.116],[.618,.737,.124],[.739,.814,.111],[.842,.908,.093]]){
    m.beam(elbow.clone().lerp(wrist,a),elbow.clone().lerp(wrist,h),R,gold,R*.966,20)
 }
 b.egg(.601*s,4.014,.751,.081,.108,.089,arm,[0,0,-.16*s],17);
 for(let j=0;j<4;j++){
    b.egg(.603*s,3.962+.04*j,.816,.069+j*.004,.024,.032,arm,[0,-s*.131,s*.11],12);
    if(j===2)m.egg(.644*s,4.046,.836,.012,.023,.012,rim)
 }
 b.egg(.545*s,4.061,.819,.029,.063,.034,arm,[0,0,-s*.57],13);
 m.beam(v(.579*s,3.851,.816),v(.61*s,4.088,.809),.013,0xb78d52,.013,12);
 m.beam(v(.61*s,4.088,.809),v(.672*s,4.399,.696),.014,0xa58241,.019,10);
 const cap=v(.672*s,4.399,.696);
 for(let j=0;j<3;j++){
   const n=12-j*3;
   for(let k=0;k<n;k++){
     const a=k*TAU/n+.364*j,d=.113-.033*j;
     const petal=grid(6,8,(u,h)=>{
       const bend=.026*sin(h*PI),d1=h*d*1.81-bend;
       const w=(u-.5)*.093*sin(PI*h)**.66;
       return [d1*sin(a)+w*cos(a),h*(.066+.048*j)+bend+.013*cos(u*TAU),d1*cos(a)-w*sin(a)]
     });
     t.add(petal,...cap.toArray(),1,1,1,rand([0xad574a,0xe58c72,0xffd8ac][j],1.16));petal.dispose()
   }
 }
 m.egg(cap.x,cap.y+.102,cap.z,.061,.04,.064,rim);
 // Neck torque and strings of worked beads across each shoulder.
 for(let j=0;j<30;j++){
   const a=j/29;
   m.egg(s*(.255*a),4.31-.208*sin((1-a)*PI/2),.596-.115*a*a,.018,.023,.021,j%3?rim:gold,null,9);
 }
}

function sanctuary(room,clock){
 const {stone:b,bronze:metal,tint}=room;
 flags(room,-5,5,-5,5,1,true);
 for(let i=0;i<4;i++){
   const a=i*PI/2;
   chamberWall(room,5.18*sin(a),5.18*cos(a),a+PI,10.45,8.46,i===1?1.635:0,5.91)
 }
 corbel(room,5.1,8.42,.56,10);
 // East-facing simhasana. Width is measured across the north/south axis.
 const orientation=[-1.63,0,0,PI/2];
 for(const f of [metal,b,tint])f.frame(...orientation);
 for(const [y0,h,w,d,q] of [[0,.167,3.8,2.2,.79],[.167,.065,3.76,2.12,1.19],[.232,.103,3.59,1.98,.97],[.335,.436,3.47,1.9,.78],[.771,.109,3.62,2,1],[.88,.064,3.68,2.06,1.16],[.944,.137,3.62,2.03,.74],[1.081,.119,3.8,2.2,1.16]])
    b.box(0,y0+h/2,0,w,h,d,rand(0x849295,q));
 const band=panel(room,'elephants').frame(...orientation);
 relief(band,'elephants',0,.554,.954,3.467,.426,[.055,.069,.982,.165],.105,col(cream,1.07),112,17);
 for(const s of sides){
   band.frame(-1.63,0,0,s<0?0:PI);
   relief(band,'elephants',0,.554,1.739,1.91,.419,[.108,.072,.682,.162],.097,col(cream,1.1),62,16)
 }
 // A lost image interpreted from the outer Surya, surrounded by a metal
 // aureole with spun edges, relief petals and a fringe of alternating rays.
 b.box(0,2.849,-.214,2.285,3.299,.47,0x435252);
 b.cyl(0,4.457,-.219,1.143,1.143,.455,0x555b57,64,[PI/2,0,0]);
 for(const [R,T] of [[1.044,.028],[.932,.033],[.84,.022]]){
   hoop(metal,0,4.635,.044,R,T,gold,true,70)
 }
 const icon=panel(room,'surya').frame(...orientation);
 relief(icon,'surya',0,3.217,.022,2.315,4.03,[151/1600,30/2188,1445/1600,2137/2188],.696,col(0xe2ebf3,1.82),177,281);
 for(const [rad,t,c] of [[1.33,.074,0x854a1b],[1.435,.039,rim],[1.64,.058,gold],[1.705,.024,rim],[1.765,.044,gold]])hoop(metal,0,4.23,-.251,rad,t,c,true,112);
 for(let j=0;j<72;j++){
    const a=TAU*j/72,C=cos(a),S=sin(a);
    metal.egg(1.54*C,4.23+1.54*S,-.236,.138,.062,.069,rand(rim),[0,0,a]);
    metal.egg(1.865*C,4.23+1.865*S,-.282,j%2?.208:.138,.055,.041,rand(gold),[0,0,a],8);
    metal.egg(1.765*C,4.23+1.765*S,-.189,.034,.034,.04,rim,null,6)
 }
 for(const s of sides){
   lotuses(room,s);
   for(const [x,w,h,z] of [[1.174,.095,3.31,-.147],[1.29,.146,3.42,-.293],[1.404,.104,3.18,-.337]]){
     b.box(x*s,1.18+h/2,z,w,h,.37,rand(ash));
     metal.box(x*s,1.18+h/2,z+.191,w*.264,h,.024,rand(gold));
   }
   for(let j=0;j<46;j++){
     const t=j/45,a=.832+sin(t*4.6)*.059+.13*t;
     tint.egg(a*s,4.83-t*3.47,.457+.072*sin(t*3.3),.061,.066,.064,j%9<3?0xffd98d:j%8<5?0xf69a12:0xab250e)
   }
   for(let j=0;j<5;j++)turn(metal,s*(1.512+.031*j),1.2,.47-.267*j,[[0,0],[.096,.002],[.074,.046],[.035,.061],[.043,.138],[.126,.165],[.127,.189],[0,.172]],rand(gold),20);
 }
 flowers(tint,0,1.04,1.053,3.59,.265,58,.038);
 for(let j=0;j<154;j++){
   const x=(r()-.5)*3.4,z=.763+.262*r(),a=r()*PI;
   tint.egg(x,1.223+.057*r(),z,.028+.038*r(),.022,.026,rand([0xff9114,0xff5423,0xffcb44,0xffe9b6][j%4]),[.1,a,a*.36],6);
 }
 for(let j=0;j<14;j++){
   const X=(r()-.5)*3.41;
   turn(metal,X,1.2,.79,[[0,0],[.03,0],[.066,.09],[.067,.103],[.054,.111],[0,.078]],gold,12,.72+.53*r())
 }
 b.frame();metal.frame();tint.frame();
 for(const s of sides){
   pointLamp(room,.2,.008,1.78*s,1.244);
   pointLamp(room,-3.77,.005,3.89*s,.987);
   pointLamp(room,-.64,1.212,.66*s,1.04,true);
   for(let j=0;j<6;j++)pointLamp(room,-.313,.005,s*(.164+.319*j),.913,true);
   // Three chains meet at the hook above each suspended lamp.
   metal.beam(v(1.66,8.67,1.93*s),v(1.66,4.22,1.93*s),.018,0x7d542d);
   for(let j=0;j<3;j++){
     const a=j*TAU/3;metal.beam(v(1.66,4.22,1.93*s),v(1.66+.194*cos(a),3.318,1.93*s+.194*sin(a)),.011,rim)
   }
   for(let j=0;j<12;j++)hoop(metal,1.66,4.36+.292*j,1.93*s,.045,.012,gold,true,12);
   pointLamp(room,1.66,3.181,1.93*s,1.73,true)
 }
 incense(room.parent,[[.2,1.445,1.78,.84],[.2,1.445,-1.78,.84]],clock,{value:1});
 dust(room.parent,.962,.31,.12,4.06,6.292,4.34,clock)
}

function pavilion(room,m){
 const {stone:b,bronze:metal,tint}=room;
 for(let k=0;k<2;k++){
   const a=k*PI/2;
   b.frame(0,0,0,a);tint.frame(0,0,0,a);
   for(const j of bays){
     b.box(0,6.12,j,19.49,.67,.88,rand(0xd6b58d));
     for(const [w,h,y] of [[1.23,.14,6.38],[.77,.13,5.758],[.53,.18,5.671],[.23,.087,5.578]])b.box(0,y,j,19.28,h,w,rand());
     flowers(tint,0,5.58,j,4.14,.872,45);
   }
 }
 b.frame();tint.frame();
 for(const x of [-5.15,0,5.15])for(const z of [-5.15,0,5.15]){
   const a=(!x&&!z);
   for(let j=0;j<4;j++){
     b.frame(x,0,z,PI*j/2);
     for(let k=0;k<3;k++)b.box(0,6.043+.119*k,1.945-.193*k,4.231-k*.29,.186,.296,rand());
   }
   b.frame();lotus(b,x,6.41,z,a?1.39:1.05,a?0xf5da9c:0xd4ae83)
 }
 // Fine white rice-paste loops around the centre of the dancing floor.
 for(let j=0;j<24;j++){
   const a=TAU*j/24;
   tint.frame(0,0,0,a);
   for(const s of sides)for(let k=0;k<10;k++){
     const line=t=>v(s*.134*sin(t*PI),.013,.71+.809*t);
     tint.beam(line(k/10),line((k+1)/10),.0092,0xf7e1b9,.0092,4)
   }
 }
 tint.frame();
 for(const radius of [.633,.673,1.552,1.633,1.683])hoop(tint,0,.013,0,radius,.009,0xeedeae,false,96);
 // A laced barrel drum on a low carved stand, alongside small hand cymbals.
 const drum=at(room.parent,-5,.498,1,PI*.06),skin=new Batch(),wood=new Batch();
 for(const s of sides){
    b.box(-5+s*.325,.168,1,.11,.318,.671,earth);
    b.box(-5+s*.325,.28,1,.21,.07,.67,cream)
 }
 const shell=new T.LatheGeometry([[.227,-.61],[.254,-.548],[.317,-.27],[.354,0],[.316,.265],[.218,.621]].map(([a,b])=>new T.Vector2(a,b)),36);
 wood.add(shell,0,0,0,1,1,1,0xe18a3b,[0,0,PI/2],false);shell.dispose();
 for(let j=0;j<24;j++){
   const a=j*TAU/24;
   const line=(x,r,u)=>v(x,r*cos(u),r*sin(u));
   for(const s of sides){
     skin.beam(line(0,.358,a),line(s*.343,.316,a+.096),.0087,0xebbc77);
     skin.beam(line(s*.343,.316,a+.096),line(s*.59,.25,a),.0087,0xeed0a7)
   }
 }
 for(const s of sides){
   skin.cyl(.603*s,0,0,.244,.244,.052,0xf5d29d,32,[0,0,PI/2]);
   skin.cyl(.631*s,0,0,.127,.127,.009,0x2e1c16,32,[0,0,PI/2]);
   turn(metal,-4.52+.36*s,.016,1.483,[[.168,0],[.093,.028],[.066,.059],[0,.071]],rim)
 }
 skin.put(drum,room.paint.tint,false);wood.put(drum,m.rail,false);
 for(const i of sides)for(const j of sides)pointLamp(room,i*5.17,.019,j*6.74,1.11)
 return drum
}

// Retain the two smaller temples' existing outer dimensions. The west room
// and the porch have independent clear heights connected by a roofed passage.
function minor(room,world,m,x,y,z,s){
 const brick=s<.6,b=room.stone,metal=room.bronze,tint=room.tint;
 const facade=new Batch(2.54),exterior=at(world,x,y,z);
 function wall(X,Z,a,width,top,open,depth){
    const left=-width/2,right=width/2;
    const opening=1.55,under=brick?3.885:3.54;
    facade.frame(X*s,0,Z*s,a,s);
    b.frame(X*s,0,Z*s,a,s);
    const pieces=open?[[left,-opening,0,top],[opening,right,0,top],[-opening,opening,under,top]]:[[left,right,0,top]];
    for(const [l,u,lo,hi] of pieces){
      facade.box((l+u)/2,(lo+hi)/2,-depth/2,u-l,hi-lo,depth,brick?0x92492b:0xffefdd);
      const n=Math.ceil((hi-lo)/(brick?.276:.64));
      for(let j=0;j<n;j++){
        const H=(hi-lo)/n;
        let p=l;
        while(p<u){
          const w=brick?.717:1.426;
          let e=p+w*(.77+r()*.35);
          if(e>u-w*.5)e=u;
          const W=e-p-.018;
          if(brick||open&&a===PI/2)facade.box((p+e)/2,lo+(j+.5)*H,.018,W,H-.026,.072,rand(brick?0xed8148:0xf6e8d5));
          b.box((p+e)/2,lo+(j+.5)*H,-depth-.015,W,H-.021,.061,rand(brick?0xe89063:cream));
          p=e
        }
      }
    }
    if(open){
      for(const sign of sides)for(let i=0;i<3;i++){
        const X=sign*(1.623+i*.156);
        facade.box(X,under*.5,.147-i*.044,.143,under,.27,rand(brick?earth:cream));
        b.box(X,under*.5,-depth-.104,.143,under,.18,rand());
      }
      facade.box(0,under+.121,.12,4.017,.223,.442,rand(brick?earth:cream));
    }
 }
 for(const [dx,width,depth,h] of [[0,10,10,6.45],[10,8.2,8.91,4.212]]){
   for(let i=0;i<4;i++){
     const a=PI*i/2;
     wall(dx+sin(a)*width/2,cos(a)*depth/2,a,i%2?depth:width,h,i===1||i===3&&dx>0,.61)
   }
   b.frame(dx*s,0,0,0,s);
   b.box(0,h,0,width,.112,depth,rand());
   for(let k=0;k<4;k++){
     b.frame(dx*s,0,0,k*PI/2,s);
     for(let j=0;j<3;j++)b.box(0,h-.098-j*.118,(k%2?width:depth)*.5-1.03+j*.169,(k%2?depth:width)-1,.165,.284,rand())
   }
   b.frame(dx*s,0,0,0,s);lotus(b,0,h-.111,0,1.12,cream)
 }
 for(const sign of sides)facade.frame(0,0,0,0,s).box(5.45,2.1,sign*1.898,1.04,4.203,.707,rand(brick?earth:cream));
 facade.box(5.44,4.026,0,1.025,.353,4.466,rand(brick?earth:cream));
 facade.put(exterior,m.rock);
 flags(room,-4.47*s,4.48*s,-4.46*s,4.46*s,.914*s);
 flags(room,4.48*s,6.58*s,-1.648*s,1.648*s,s);
 flags(room,6.58*s,13.53*s,-3.94*s,3.94*s,.948*s);
 flags(room,13.53*s,14.75*s,-1.61*s,1.61*s,s);
 for(const a of [b,metal,tint])a.frame(-1.75*s,0,0,PI/2,s);
 for(const [Y,w,h] of [[.136,3.32,.272],[.337,3,.136],[.637,2.821,.464],[.912,3.02,.104],[1.04,3.191,.151]])b.box(0,Y,0,w,h,w*.64,rand(brick?earth:ash));
 if(!brick){
   // A carved solar disc, leaving the lost image's identity open.
   for(const [rad,t] of [[1.27,.102],[1.13,.031],[.91,.073],[.34,.044]])hoop(metal,0,2.669,0,rad,t,gold,true,64);
   for(let j=0;j<32;j++){
      const a=TAU*j/32;
      metal.egg(.721*cos(a),2.669+.721*sin(a),.012,.367,.073,.089,rand(rim),[0,0,a],9);
      metal.egg(1.315*cos(a),2.669+1.315*sin(a),.022,.172,.073,.054,rand(gold),[0,0,a])
   }
   metal.egg(0,2.669,.022,.37,.37,.184,rand(rim),null,32);
   for(const sign of sides)b.cyl(sign*.791,1.457,0,.071,.054,.781,ash,12)
 }else{
   b.cyl(0,1.274,0,.69,.522,.34,ash,24);
   lotus(b,0,1.45,0,.741,cream,true);
   turn(metal,0,1.63,0,[[.377,0],[.316,.171],[.549,.531],[.461,.913],[.219,1.007],[.216,1.234],[.359,1.339],[.353,1.41],[.201,1.39]],rim,42);
   for(let i=0;i<13;i++){
     const a=i*TAU/13;
     tint.egg(.177*sin(a),3.239,.17*cos(a),.136,.372,.079,0x478045,[.59,a,0],10)
   }
   tint.egg(0,3.329,0,.306,.449,.306,0x7e3a16,null,12)
 }
 flowers(tint,0,1.024,1.038,3.21,.47,43);
 for(const a of [b,metal,tint])a.frame();
 for(const sign of sides){
   for(const X of [.08,11.27])pointLamp(room,X*s,.004,sign*1.76*s,s);
   for(let j=0;j<4;j++)pointLamp(room,-.47*s,.01,sign*(.29+.351*j)*s,s,true)
 }
}
function bell(room,i,height,ceiling,size){
 const [X,Z]=instruments[i],x=X-room.parent.position.x,z=Z-room.parent.position.z;
 const hinge=at(room.parent,x,height,z),b=new Batch(1);
 const chain=room.bronze;
 chain.beam(v(x,ceiling,z),v(x,height,z),.014,gold);
 for(let j=0;j<7;j++)hoop(chain,x,height+.09+.118*j,z,.053,.011,rim,j%2===1,12);
 turn(b,0,0,0,[[.31,-.614],[.317,-.573],[.284,-.562],[.231,-.484],[.197,-.261],[.169,-.157],[.099,-.103],[.037,-.095],[.032,-.063],[.064,-.052],[.047,-.021],[0,0]],0xc68a45,48);
 for(const [h,r] of [[-.573,.313],[-.523,.254],[-.263,.199],[-.204,.187]])hoop(b,0,h,0,r,.012,rim);
 b.cyl(0,-.391,0,.014,.014,.64,0x746147);
 b.egg(0,-.69,0,.057,.089,.057,0x614231);
 for(let j=0;j<24;j++){
   const a=j*TAU/24;
   b.egg(.213*sin(a),-.37,.213*cos(a),.023,.096,.021,rand(rim),[0,a,.09],7)
 }
 b.put(hinge,room.paint.bronze,false);hinge.scale.setScalar(size);
 return hinge
}
export function interiors(world,m,clock,fire){
 const pivots=[];
 // Exact doorway/sector visibility culling prevents walled-off interior
 // chambers from burning GPU cycles while outdoors, at sea or in the market.
 const hall=chamber(world,m,12,9.768,0,1,62,p=>{
   if(p.x>-26&&p.x<31&&Math.abs(p.z)<18.5&&p.y<26)return true;
   if(p.z>=18.5)return p.z<42&&Math.abs(p.x-12)<4.2+(p.z-16)*.88;
   if(p.z<=-18.5)return p.z>-42&&Math.abs(p.x-12)<4.2+(-16-p.z)*.88;
   if(p.x>=31)return p.x<68&&Math.abs(p.z)<4.5+(p.x-28)*.88;
   return false
 });
 greatHall(hall,clock);
 hall.stone.frame();
 stonePanels(hall);
 const gifts=[];
 for(const side of [-1,1]){
   const x=side*(offering[0]-12),z=offering[1];
   hall.stone.frame().box(x,.273,z,1.38,.541,.66,0xc99772);
   hall.stone.box(x,.55,z,1.49,.09,.754,0xe5c7a5);
   gifts.push({kind:'ewer',x:x+.462*side,y:.595,z,span:.71,turn:side*.81},
     {kind:'cup',x:x-.395*side,y:.595,z:z+.092,span:.289},
     {kind:'jar',x:x-.412*side,y:.595,z:z-.15,span:.247,turn:.18});
 }
 gifts.push({kind:'elephant',x:-3.28,y:.595,z:offering[1],span:.289,turn:-.45});
 const plinth=at(hall.parent,offering[0]-12,.595,offering[1]),token=at(plinth);
 strew(token,m,[{kind:'elephant',x:0,y:0,z:0,span:.18,turn:-.57}],{far:24,material:hall.paint.goods(),shadow:false});
 const wicks=[];
 for(let j=0;j<5;j++){
    const x=(j-2)*.133,z=.203+.028*Math.cos(j*PI/2);
    hall.bronze.frame().cyl(offering[0]-12+x,.612,offering[1]+z,.05,.031,.034,0xb17b36,14);
    wicks.push([x,.043,z,.27,Math.abs(j-2)*.236])
 }
 fire(plinth,wicks,clock,votive);
 strew(hall.parent,m,gifts,{near:6,mid:17,far:32,cell:0,shadow:false,material:hall.paint.goods()});
 pivots[0]=bell(hall,0,2.89,10.5,1.28);
 pivots[1]=bell(hall,1,2.48,5.96,.86);
 finish(hall,fire,clock);
 // The inner sanctuary opens only eastward into the enclosed corridor of the Great Hall.
 const sanctum=chamber(world,m,-18,9.768,0,2,48,p=>p.x>-26&&p.x<27&&Math.abs(p.z)<11.5&&p.y>7.2&&p.y<23);
 sanctuary(sanctum,clock);finish(sanctum,fire,clock);
 const dance=chamber(world,m,60,8.578,0,4,85);
 pivots[2]=pavilion(dance,m);
 finish(dance,fire,clock);
 for(const [x,z,s] of shrines){
   const y=5.059+1.8*s,minorRoom=chamber(world,m,x,y,z,s>.6?2.7:3.1,48,p=>p.x>x-9);
   minor(minorRoom,world,m,x,y,z,s);
   const i=s>.6?3:4;
   pivots[i]=bell(minorRoom,i,i===3?2.34:2.035,4.19*s,.77*s);
   finish(minorRoom,fire,clock)
 }
 return g=>{
   token.visible=g?.offered!=null;
   votive.value=token.visible?g.run-g.offered:-1;
   for(let i=0;i<pivots.length;i++){
     const t=g?.ring?.i===i?g.run-g.ring.time:100;
     pivots[i].rotation.z=i===2?.057*sin(t*34)*Math.exp(-t*4):.521*sin(t*5.12)*Math.exp(-t*1.36);
   }
 }
}
