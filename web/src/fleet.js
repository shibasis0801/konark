import {salute} from './signals.js';
import {translucent} from './thin.js';
import {outfit,printSail} from './shipwright.js';
import {panels,levels} from './detail.js';
import * as T from 'three';
import {departure} from './home.js';
import {companion} from './courses.js';
import {floatShip} from './swell.js';
import {gustWind} from './sea.js';
import {gustPace} from './navigation.js';
import {at,v,PI,TAU,sin,cos,dice,col,mix,clamp,Batch,grid,mesh} from './geometry.js';

// Each row defines one imagined homeward voyage, not the manifest of a particular year.
// Lateral and fore-aft offsets leave each vessel a clear approach.
export const ports=[
 ['Bali','Lesser Sunda Islands',0x843a23,  55,151, 1.03, .56],
 ['Champa','Coast of present-day Vietnam',0x295266,-7,165,.945,.39],
 ['Malay Peninsula','Kedah and the Strait of Malacca',0x986125,-2,119,.785,.26],
 ['Java','Java Sea',0xa64f2d,  30,120,.77,.36],
 ['Sumatra','Northern Sumatra',0x654439,-83,126,.82,.34],
 ['Sri Lanka','Across the southern Bay',0x47615c,-118,176,1,.44],
 ['Nicobars','Island stop in the Bay of Bengal',0x934020,93,157,.82,.37]
];
const lengths=14;
export function landfall(p){const d=1-p;return 187*d+1450*d**4}
// Centre beam, taper of the ends, lift at bow and stern, draught and
// deep V to full bilge. Keep the rigging, pegs and deck fitted to each hull.
const offsets=[
 [3.08,.70,3.42,2.65,1.73,.55],[3.29,.55,3.37,3.77,2.04,.63],
 [2.87,.84,2.64,3.18,1.38,.38],[3.54,.52,2.88,3.37,2.12,.73],
 [3.15,.63,3.27,3.10,1.9,.61],[3.37,.58,2.77,2.49,2.19,.74],
 [2.84,.82,2.43,3.34,1.31,.40]
];
const cream=0xf7dfac,brown=0x563425,pitch=0x251912,gold=0xca8e43,coir=0x8a6340;
function rope(b,a,d,r=.026,c=coir,bow=.12){
  if(!bow){b.beam(a,d,r,c,r,4);return}
  let old=a;
  for(let i=1;i<=5;i++){let t=i/5,p=a.clone().lerp(d,t);p.y-=bow*4*t*(1-t);b.beam(old,p,r,c,r,4);old=p}
}
import {company,contacts} from './cast.js';
function ship(parent,m,i,time,call){
 const [breadth,pinch,beak,poop,draught,bilge]=offsets[i];
 const beam=t=>breadth*Math.pow(Math.max(.0004,1-t*t),pinch)*(1-.125*t);
 const rail=t=>1.62+(t>0?beak:poop)*Math.abs(t)**3.6;
 const pos=(t,h,s)=>v(s*beam(t)*(bilge+(1.12-bilge)*h-.13*h*h),mix(-draught+(draught-.75)*t*t,rail(t),h),-lengths*t);
 const [origin,,accent,x,z,scale,yaw]=ports[i],root=at(parent,x,0,z,yaw);
 const hoist=root.userData.hoist={value:1};
 const answer=root.userData.answer={value:0};
 const wind=root.userData.wind={value:new T.Vector3(1,0,i*1.87)};
 root.userData.reefs=[];root.userData.oars=[];
 root.name=origin;root.scale.setScalar(scale);
 const hull=new Batch(4.8),join=new Batch(2),trim=new Batch(2),rig=new Batch(3.9),braids=new Batch(3.9),braidsFar=new Batch(3.9), cargo=new Batch(),cloth=new Batch(),rand=dice(9842+i*331);
 const L=44, H=13;
 const boards=new Batch(3.75),bales=new Batch(.82),strakes=new Batch(4.8),distant=new Batch(2);
 const finishes=[[],[]];
 for(let j=0;j<L;j++){
   let a=j*2/L-1,b=(j+1)*2/L-1;
   for(let s of [1,-1]){
     for(let k=0;k<H;k++){
       const h0=k/H,h1=(k+1)/H;
       const tint=k===H-1?col(accent,2):k===H-2?0xe0b488:k<H*.46?0x724938:col(0xd9b994,.84+rand()*.18);
       finishes[s>0?1:0].push(tint);
       hull.face(pos(a,h0,s),pos(b,h0,s),pos(b,h1,s),pos(a,h1,s),tint,[a*3.6,k/13,b*3.6,k/13,b*3.6,(k+1)/13,a*3.6,(k+1)/13]);
     }
     // Plank joints and their fasteners follow the strakes all the way
     // forward. Small differences at the turns interrupt the long highlights.
     if(a>.5||j%2===0)for(const t of [.547,.691,.765,.854,.958]){
       const pegs=pos(a,t,s);
       trim.egg(pegs.x-s*.013,pegs.y,pegs.z,.041,.033,.038,0x462b19,null,8);
       trim.egg(pegs.x-s*.043,pegs.y,pegs.z,.025,.022,.023,0xc7a474,null,8);
     }
     for(let [h,r,c] of [[1,.099,0x653718],[.913,.039,gold],[.832,.056,pitch],[.65,.057,0x53321d]]){
       join.beam(pos(a,h,s),pos(b,h,s),r,c,r,a>.54?14:9);
       if(h===1||h===.65)distant.beam(pos(a,h,s),pos(b,h,s),r,c,r,5);
     }
     if(Math.abs(a)<.991)for(let k=6;k<13;k++){
       const z=k/13;
       const p=pos(a,z,s),q=pos(b,z,s);
       p.x+=s*.001;q.x+=s*.001;
       join.beam(p,q,.0094,k>10?0x592e1e:0x61412f,.0092,5);
     }
     if(j%2===0&&Math.abs(a)<.985){
       join.beam(pos(a,.53,s),pos(a,.997,s),.045,brown,.043,4);
       const A=pos(a,.987,s);
       join.beam(A,A.clone().add(v(0,.45,0)),.054,brown);
       for(let k=0;k<3;k++)trim.egg(A.x+s*.021,A.y-.24*k-.16,A.z,.052,.044,.037,gold,null,4)
     }
     if(j>0&&j<L-1){
       let A=pos(a,1,s),B=pos(b,1,s);A.y+=.39;B.y+=.39;
       join.beam(A,B,.049,0x81522d,.049,5)
     }
   }
   const deck=t=>1.47+Math.max(0,Math.abs(t)-.58)**2*11;
   boards.face(v(-beam(a),deck(a),-a*14),v(beam(a),deck(a),-a*14),v(beam(b),deck(b),-b*14),v(-beam(b),deck(b),-b*14),0xf8dfbe,[a*3.35,.5-beam(a)*.21,a*3.35,.5+beam(a)*.21,b*3.35,.5+beam(b)*.21,b*3.35,.5-beam(b)*.21]);
 }
 // Each strake has its own rounded edge and continuous longitudinal
 // normals. The distant hull uses the same end points and colour breaks.
 for(const side of [-1,1])for(let k=0;k<H;k++){
   const paint=finishes[side>0?1:0];
   const board=grid(3*L,4,(u,t,j,row)=>{
     const q=u*2-1,band=[0,.052,.45,.948,1][row],h=(k+band)/H;
     const p=pos(q,h,side);
     const lapped=[0,.009,.014,.019,0][row];
     p.x+=side*lapped*(1-q*q);
     const tone=col(paint[Math.min(L-1,Math.floor(j/3))*H+k],row===0?.68:row===4?.85:1.);
     return [p.x,p.y,p.z,tone,q*3.6,h]
   });
   strakes.add(board,0,0,0,1,1,1,0xffffff,null,false,1,1,true);board.dispose()
 }
 // The shoulder of the rail and close planking change independently.
 const fineJoinEnd=join.index.length,hullEnd=hull.index.length;
 for(let d of [-1,1]){
   const stem=rail(-d)+(d<0?.74:.45);
   join.beam(v(0,.09,d*13.67),v(0,stem,d*14.47),.244,brown,.139,18);
   join.beam(v(0,stem,d*14.47),v(0,stem+.31,d*14.22),.142,gold,.082,18);
   for(let j=0;j<6;j++)join.cyl(0,rail(-d)+j*.087,d*(14.37+j*.014),.175,.175,.038,j%2?coir:gold,8);
   // Long quarter steering oars.
   if(d<0&&(i===2||i===6))continue;
   const q=pos(-.68,1,d),pivot=at(root,q.x,q.y+.14,q.z),blade=new Batch(2.2);
   const tip=v(1.59*d,-q.y-1.17,4.89),hand=tip.clone().multiplyScalar(-.435);
   blade.beam(hand,tip,.074,brown,.109,12);
   for(let j=0;j<7;j++)blade.cyl(0,.086-.028*j,0,.15,.15,.026,coir,10);
   blade.egg(tip.x*.86,tip.y*.86,tip.z*.86,.102,.287,1.27,0x60361d,[.62,.31*d,0,'YXZ'],14);
   blade.put(pivot,m.rail);root.userData.oars.push([pivot,d])
 }
 // A pair of timber bitts with reeved, three-strand coir. Geometry is
 // concentrated at the bow where the observer stands in the Deck view.
 function laid(points,r){
   const path=new T.CatmullRomCurve3(points);
   const len=path.getLength(),n=Math.ceil(len/.038);
   const basis=path.computeFrenetFrames(n,false);
   const seg=6;
   for(let strand=0;strand<3;strand++){
     const tint=[0xcc9353,0x976238,0xb27b4a][strand];
     const rope=grid(n,seg,(u,v1,i)=>{
       const a=u*len*TAU/(r*5)+TAU*strand/3;
       const x=r*(.417*cos(a)+.578*cos(v1*TAU)),y=r*(.417*sin(a)+.578*sin(v1*TAU));
       const q=path.getPointAt(u).addScaledVector(basis.normals[i],x).addScaledVector(basis.binormals[i],y);
       return [q.x,q.y,q.z,null,u*len*.7,v1*.19]
     });
     braids.add(rope,0,0,0,1,1,1,tint,null,false);rope.dispose()
   }
   // Single-strand lightweight proxy for distant ships and rippled water reflections.
   const coarsePts=path.getPoints(18);
   for(let j=1;j<coarsePts.length;j++)braidsFar.beam(coarsePts[j-1],coarsePts[j],r*.95,coir,r*.95,5);
 }
 for(let d of [-1,1]){
   const x=.648*d,z=-11.27;
   hull.box(x,2.342,z,.198,.854,.216,0xaa7545);
   join.box(x,2.706,z,.255,.102,.267,0x885731);
   join.box(x,2.754,z,.214,.071,.219,0xd7a26a);
   const pts=[v(d*.067,4.99,-13.87),v(d*.196,4.32,-13.385),v(d*.337,3.645,-12.81),v(d*.476,2.791,-11.69)];
   const top=pos(10/11,1,d);
   const end=pos(21/22,1,d);
   join.beam(end,end.clone().add(v(0,.39,0)),.053,0x81522d,.047,10);
   join.beam(end.clone().add(v(0,.39,0)),v(.022*d,5.59,-14.37),.05,0x81522d,.041,10);
   for(let k=-2;k<=2;k++)join.cyl(top.x,top.y+.311+k*.034,top.z,.074,.074,.032,coir,10);
   for(let j=0;j<43;j++){
     const a=TAU*j/12;
     pts.push(v(x-d*.177*cos(a),2.575-j*.0094,z+.17*sin(a)))
   }
   pts.push(v(.361*d,2.075,-10.94),v(.342*d,1.803,-10.45),v(.566*d,1.681,-9.876));
   laid(pts,.048)
 }
 // Put three-strand braided bow coir on distance LOD: full detail aboard, light tube at range.
 const braidMesh=braids.put(root,m.rail,false);
 braidMesh.geometry.computeBoundingBox();
 levels(braidMesh,braidMesh.geometry.boundingBox,[[16,braidsFar.build()],[52,new T.BufferGeometry()]]);
 // Timber canopy, deck cargo, matting and scale figures.
 for(let s of [-1,1])for(let z of [4.1,6.55,8.9]){
   join.cyl(s*1.78,2.65,z,.081,.071,2.33,brown);
   join.beam(v(s*1.87,3.86,z),v(0,4.64,z),.085,coir)
 }
 for(let j=0;j<16;j++){
   const f=a=>v(a*2.08,4.66-a*a*.815,3.86),p=j/8-1,q=p+.125;
   const a=f(p),b=f(q),c=b.clone().add(v(0,0,5.26)),d=a.clone().add(v(0,0,5.26));
   cloth.face(a,b,c,d,j===0||j===15?accent:col(0xc28f50,.93+.1*rand()));
   join.beam(a,d,.043,j%4===0?0x76462b:0xb98146);
 }
 for(let j=0;j<[15,12,8,15,13,15,7][i];j++){
   const X=(j%3-1)*.85,Z=4.42+Math.floor(j/3)*.87;
   bales.egg(X,1.88,Z,.48,.46,.51,col(0xf2d2a5,.65+rand()*.48));
   bales.cyl(X,2.29,Z,.072,.094,.17,coir,6);
 }
 for(let j=0;j<9;j++){
   let x=(j%3-1)*1.02,z=-5.2-1.01*Math.floor(j/3);
   hull.box(x,1.92,z,.96,.89,.946,col(0xd8a764,.88+rand()*.25));
   for(let k of [-.29,.29])join.box(x+k,1.92,z,.051,.925,.966,coir)
 }
 // Coiled rope, steering tackles, gunwale lashings and amphorae.
 for(let d of [-1,1]){
   for(let j=0;j<11;j++){
     const end=pos((j-5)*.104,1,d);
     for(let k=0;k<3;k++)join.cyl(end.x,1.47+.11*k+end.y-1.54,end.z,.072,.074,.036,coir,7);
   }
   for(let i=0;i<2;i++){
     let X=1.84*d,Z=-.83+3.8*i;
     for(let j=0;j<6;j++){
       const g=new T.TorusGeometry(.37-j*.042,.024,5,23);
       trim.add(g,X,1.528,Z,1,1.34,1,0xb88f61,[PI/2,.01*j,0],false,1,.2);g.dispose()
     }
   }
 }
 for(let j=0;j<6;j++){
   const x=(j%2-.5)*1.16,z=2+Math.floor(j/2)*.65;
   let terra=col([0xaf6340,0xe4d3b5,0x846642,0x84a989,0x69422d,0xb59876,0xa07544][i],.63+.32*rand());
   cargo.egg(x,1.809,z,.28,.396,.284,terra,null,12);
   cargo.cyl(x,2.191,z,.125,.078,.176,terra,10);
   cargo.cyl(x,2.284,z,.103,.117,.041,0x774526,10)
 }
 const crew=[],hands=[8,7,6,8,7,8,5][i],patch=contacts(root,hands);
 for(let j=0;j<hands;j++){
   const [x,z]=[[-2.14,2.66],[2.26,.75],[-.85,-8.45],[.19,-9.18],[1.82,-3.59],[-1.67,9.54],[-2.27,-1.36],[.75,1.18]][j];
   const deck=1.47+.08*Math.max(0,Math.abs(z)-8),yaw=(rand()-.5)*1.53;
   crew.push([x,deck,z,yaw,.94+rand()*.104]);
   patch(j,x,deck,z,yaw);rand()
 }
 company(root,m,time,crew,call,i);
 let mainTurn;
 function mast(z,h,width,floor,turn,sign){
   if(sign===1)mainTurn=turn;
   const sailGroup=at(root,0,0,z,turn);
   join.cyl(0,h/2+.6,z,.236,.107,h-1.2,brown,10);
   for(let n of [2.45,h-.46,h-1.08,h-2.6,h*.55])for(let j=0;j<4;j++)join.cyl(0,n+j*.059,z,n>h*.5?.155:.251,n>h*.5?.157:.248,.046,coir,9);
   const trans=(x,y,d)=>v(x*cos(turn)+d*sin(turn),y,z-x*sin(turn)+d*cos(turn));
   const yard=(s,u)=>trans(s*width*(u?.529:.468),u?h-1.44+s*.52:floor+s*.13,-.221);
   const spar=new Batch(2),sheets=new Batch(3);
   for(let s of [-1,1]){
     const up=yard(s,1),lo=yard(s,0);
     rig.beam(trans(0,h-1.44,-.22),up,.115,brown,.081,7);
     spar.beam(trans(0,floor,-.221),lo,.072,0x935e34,.051,6);
     const head=v(0,h-.28,z);
     rope(rig,up,head,.033,coir,.24);
     rope(rig,up,v(s*2.45,1.98,z+4.2),.031,pitch,.37);
     rope(sheets,lo,v(2.39*s,2.24,z+3.44),.032,coir,.29);
     for(let a=0;a<3;a++){
       let Q=v(s*beam((z+1.62*a)/14),2.06,z+1.62*a);
       rope(rig,head,Q,.033,pitch,.01);
     }
     rope(rig,head,v(0,rail(s),-s*13.82),.047,brown,.28);
     for(let j=0;j<4;j++)rope(rig,trans(s*(j+.3)*width*.116,h-1.44+s*.12*j,-.221),head,.018,brown,.075);
   }
   const mizzen=spar.put(root,m.rail);
   const sheet=sheets.put(root,m.rail,false);
   root.userData.reefs.push([sheet,(h-floor-1.46)*.88/(floor-2.24),true]);
   root.userData.reefs.push([mizzen,(h-floor-1.46)*.88]);
   const angle=turn;
   // The camber and gores belong to the cloth. Yards and sheets stay attached.
   const sailMesh=(nx,ny)=>grid(nx,ny,(u,b)=>{
     let a=u*2-1, f=sin(PI*b),w=width*(.465+.059*b-.016*f);
     const edge=Math.abs(a);
     let x=a*w;
     let y=mix(floor+a*.13,h-1.46+a*.52,b)-(.54*(1-b)+.15*b)*(1-a*a);
     let depth=-.24-(.91+.094*width)*f*(1-.48*a*a)-f*.061*cos(TAU*u*10)+.14*(cos(PI*a*.5))*(.12+.88*f)*sin(a*8.3+b*5.2)+.053*sin(38*u+21*b)*f*f;
     const tension=sin(PI*u)**.45*sin(PI*b)**.44;
     const fold=Math.abs(sin(TAU*5*u));
     const crease=tension*(.047*sin(101*u+5.82*b+2.2*sin(6.*b+u*4+i))+.031*cos(169*u-21*b+i)+.012*sin(301*u+4.*b));
     depth+=crease+.09*tension*(fold-.57)+.17*tension*sin(TAU*(.84*u+.43*b)+i)+.044*sin(b*36-a*4)*edge**7;
     let tint=(edge>.949 || b<.04||b>.971 || (b>.095&&b<.13))?accent:0xf4e4c7;
     const shade=(.76+.214*mix(.12,1,Math.abs(sin(PI*10*u))))*(.82+.165*b)*(.91+.1*cos(TAU*b+u*3.8+i))*(.93+.085*sin(i*.324+u*41.));
     return [x,y,depth,col(tint,shade),u,b];
   });
   const sail=sailMesh(126,82);
   sail.computeBoundingBox();
   let mat=m.linen.clone();
   mat.shadowSide=T.FrontSide;
   mat.bumpMap=m.tex.linen;mat.bumpScale=.0034;
   const shapeSail=sh=>{
     sh.uniforms.windLoad=wind;sh.uniforms.chrono=time;sh.uniforms.hoist=hoist;sh.uniforms.span={value:h-floor-1.46};
     sh.vertexShader='uniform vec3 windLoad; uniform float chrono,hoist,span;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       float reef=(1.-hoist)*.88;
       transformed.y+=reef*(1.-uv.y)*span;
       float middle=sin(uv.y*3.14159);
       float across=2.*uv.x-1.;
       float windPhase=chrono*2.21+windLoad.z+.41*position.y;
       float belly=middle*windLoad.x*(1.-.108*across*windLoad.y);
       float loose=pow(abs(across),5.)*(.29+.71*middle);
       float snap=sin(uv.x*19.+uv.y*6.+windPhase)+.67*sin(uv.y*10.-chrono*1.69+windLoad.z);
       float edge=sin(uv.y*27.+windPhase*2.23+across)+.42*cos(uv.y*55.36-windPhase*3.5);
       transformed.z=-.24+(position.z+.24)*windLoad.x;
       transformed.z+=middle*(.082*snap+.092*edge*loose+.215*across*windLoad.y);
       transformed.x+=belly*(.32*windLoad.y+.069*snap+.072*edge*loose);
       transformed.y+=.073*sin(uv.x*22.-chrono*1.8+windLoad.z)*(1.-uv.y)*(1.-across*across);
       transformed.z=mix(transformed.z,-.238+.076*sin(uv.y*62.),reef);`);
   };
   mat.onBeforeCompile=sh=>{
     shapeSail(sh);
     sh.fragmentShader='uniform float chrono;\n'+sh.fragmentShader
     .replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 bentNormal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
       normal=normalize(mix(normal,bentNormal,.72));
     `).replace('#include <opaque_fragment>',`
       // Integrate the raised and recessed lips of the same ten panels
       // over the projected footprint of the sail, including edge-on views.
       float warpThread=vMapUv.x*10.;
       float edgeWidth=max(.002,fwidth(warpThread)*.5);
       float edgePhase=fract(warpThread+.5)-.5;
       float pane=abs(edgePhase);
       float stitches=(1.-smoothstep(.006,.028+edgeWidth,pane))*(.034/(.034+edgeWidth));
       vec2 uv=vMapUv;
       float fold=sin((uv.x*.81+uv.y*.31)*90.+sin(uv.y*8.)+chrono*1.37);
       float pull=pow(abs(uv.x*2.-1.),2.)+pow(abs(uv.y*2.-1.),6.);
       float ripple=sin((uv.x*.71-uv.y*.48)*132.+sin(uv.x*14.)+chrono*.57);
       float stain=texture2D(map,uv*vec2(1.47,.82)+.16).g;
       float joinery=1.-smoothstep(.002,.017,abs(fract(uv.y*3.+.5)-.5));
       float patina=smoothstep(.24,.59,stain);
       outgoingLight *= (1.-.215*stitches-.136*joinery)*(.91+patina*.115+.073*pull*(fold+ripple*.52));
       // Scattered light through sunlit cotton. The heavy edges stay opaque.
       float thin=smoothstep(.018,.057,min(uv.x,1.-uv.x))*smoothstep(.015,.073,min(uv.y,1.-uv.y));
       float weave=texture2D(map,uv*vec2(12.83,14.4)).g;
       float mottling=texture2D(map,uv*2.31+sin(uv.yx*21.)*.017).r;
       float trans=thin*(.15+.145*patina+.13*weave)*(1.-.39*stitches);
       outgoingLight=outgoingLight*.89+diffuseColor.rgb*vec3(1.22,.914,.58)*trans;
       outgoingLight*=.814+.40*weave+.262*mottling;
       float seam=(1.-smoothstep(.004,.013+edgeWidth,abs(pane-.033)))*(.017/(.017+edgeWidth));
       float welt=(1.-smoothstep(.013,.046+edgeWidth,abs(edgePhase-.058)))*(.059/(.059+edgeWidth));
       outgoingLight*=1.-.155*seam+.089*welt;
       // Slightly different lots of yarn in each gores' warp. Edge dirt,
       // overlapping seams and needle holes diminish with projected size.
       float clothId=floor(uv.x*10.);
       float batch=fract(sin(clothId*84.11)*7393.15)-.5;
       float thread=1.-smoothstep(.00031,.0035,length(fwidth(uv)));
       float holes=1.-smoothstep(.098,.294,abs(fract(uv.y*238.)-.5));
       float hems=1.-smoothstep(.034,.215,min(uv.y,min(uv.x,1.-uv.x))+.085*(mottling-.31));
       outgoingLight*=vec3(1.+batch*.105,1.+batch*.177,1.+batch*.244);
       outgoingLight*=1.-.28*thread*seam*holes-.18*hems*(1.-weave);
       outgoingLight*=.966+.041*cos(62.832*uv.x+.65*sin(uv.y*6.28));
       outgoingLight*=.77+.27*smoothstep(.01,.255,uv.y);
       outgoingLight*=1.-.17*exp(-abs(uv.x-.49-.135*sin(uv.y*3.141593))*48.);
       #include <opaque_fragment>`);
     printSail(sh,accent,i,width,h-floor-1.46,sign>0);
   };
   translucent(mat,{pass:.66,tint:[1.14,.93,.66]});
   const panel=mesh(sailGroup,sail,mat,true,true);
   levels(panel,sail.boundingBox,[[22,sailMesh(40,26)],[62,sailMesh(16,12)]]);
   const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
   depth.onBeforeCompile=shapeSail;panel.customDepthMaterial=depth;
   // Keep the luff pinned. Both swallowtail tips share the pressure and
   // crosswind used to deform the sail, with a tighter wave at the fly.
   const penn=grid(32,12,(u,w)=>{
     const tip=Math.abs(2*w-1),reach=u*(1-.21*(1-tip));
     const braid=w===0||w===1||u===1||u===.0625;
     return [reach*3.66-.01,h-.35+(w-.5)*.795*(1-.51*reach),0,
       braid?col(0xe2ad50):col(accent),reach,w]
   });
   const flagMat=m.plain.clone();
   flagMat.onBeforeCompile=sh=>{
     Object.assign(sh.uniforms,{chrono:time,breeze:wind,answer});
     sh.vertexShader='uniform float chrono,answer;\nuniform vec3 breeze;\nattribute vec2 flagUV;\n'+sh.vertexShader
       .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
         float reach=flagUV.x;
         float ripple=10.*reach-4.2*chrono+breeze.z;
         float pleat=18.*reach-6.4*chrono+2.*flagUV.y+breeze.z;
         float crosswind=.32+.66*breeze.y;
         float sway=crosswind+breeze.x*(.34*sin(ripple)+.062*sin(pleat));
         float slope=sway+reach*breeze.x*(3.4*cos(ripple)+1.116*cos(pleat));
         float twist=.124*reach*breeze.x*cos(pleat);
         objectNormal=normalize(cross(vec3(3.66,-.45,slope),vec3(0.,.795*(1.-.51*reach),twist)));`)
       .replace('#include <begin_vertex>',`#include <begin_vertex>
         transformed.y+=reach*(.49*breeze.x-.93+.12*cos(ripple*.73))-1.62*answer;
         transformed.z+=reach*sway;`)
   };
   penn.setAttribute('flagUV',penn.attributes.uv);
   penn.computeBoundingSphere();penn.boundingSphere.radius+=2.6;
   mesh(at(root,0,0,z,1.74),penn,flagMat,false)
 }
 mast(-1.4,19.2+[0,1.22,-.16,1.6,-1.22,.42,-.22][i],14.6+[0,-1.24,.89,-2.05,.63,-.72,1.79][i],4.81,(i===0?.145:.37+rand()*.28),1);
 if(i===0||i===1||i===3||i===5)mast(7.96,12.31,7.14,5.45,i===0?.28:.64,-1);
 // Lashings, sail head cringles and line ends around the main yard.

 const topY=[0,1.22,-.16,1.6,-1.22,.42,-.22][i]+19.2-1.44;
 const span=14.6+[0,-1.24,.89,-2.05,.63,-.72,1.79][i];
 trim.frame(0,0,-1.4,mainTurn);
 for(let j=0;j<=20;j++){
   const a=j/10-1,x=a*.52*span,y=topY+a*.52;
   for(const dx of [-.033,.033]){
     trim.beam(v(x+dx,y-.25,-.128),v(x+dx,y+.124,-.128),.024,0xdab079,.025,6);
     trim.beam(v(x+dx,y+.124,-.128),v(x+dx,y+.118,-.327),.026,0xcd9c63,.022,6)
   }
 }
 trim.frame();
 const trimMesh=trim.put(root,m.rail,false);
 trimMesh.geometry.computeBoundingBox();
 levels(trimMesh,trimMesh.geometry.boundingBox,[[22,new T.BufferGeometry()]]);
 rig.frame();
 outfit(root,m,i,accent,boards,bales,join);
 // The deck fittings remain common at both distances. Reuse their indices
 // rather than drawing another copy of the hull or rail behind the close one.
 function alternate(base,end,extra,material,range,near){
   const start=base.index.length,offset=base.size;
   base.grow(extra.size);
   base.buf.set(extra.buf.subarray(0,extra.size*11),offset*11);
   base.size+=extra.size;
   for(const id of extra.index)base.index.push(offset+id);
   const all=base.build(),ids=all.index.array;
   const layer=idx=>{
     const g=new T.BufferGeometry();
     for(const k in all.attributes)g.setAttribute(k,all.attributes[k]);
     g.setIndex(new T.BufferAttribute(idx,1));g.boundingSphere=all.boundingSphere;
     return g
   };
   const first=layer(ids.slice(0,start)),second=layer(ids.slice(end));
   const model=mesh(root,near?second:first,material);
   all.computeBoundingBox();
   levels(model,all.boundingBox,[[range,near?first:second]])
 }
 alternate(hull,hullEnd,strakes,m.wood,21,true);
 alternate(join,fineJoinEnd,distant,m.rail,39,false);
 panels(rig,root,m.rail,false);cargo.put(root,m.plain);cloth.put(root,m.linen);
 root.traverse(c=>{if(c.isMesh)c.userData.ship=i});
 return root
}
export function fleet(scene,m,time){
 const call={value:40},ships=ports.map((_,i)=>ship(scene,m,i,time,call));
 const uniforms=ships.map(()=>new T.Vector4());
 function move(p,t){
   call.value=40;gustWind.value.set(sin(.25)*gustPace,cos(.25)*gustPace,t,.55);
   for(const b of ships){
      b.userData.hoist.value=1;b.userData.answer.value=0;
      for(const [oar] of b.userData.oars)oar.rotation.set(0,0,0);
      b.userData.wind.value.set(1+.056*sin(.98*t+b.position.z*.063),sin(t*.41+b.position.x*.097)*.34,b.userData.wind.value.z);
      for(const [spar] of b.userData.reefs){spar.position.y=0;spar.scale.y=1}
   }
   let delta=landfall(p);
   ships.forEach((b,i)=>{
     const [,,,x,z,s,a]=ports[i];
     let q=t*.69+1.64*i,travel=45*(1-Math.exp(-delta/45));
     b.position.set(x+.36*delta+travel*(sin(a)-.36),.116*sin(q)+.079*sin(q*1.72+2.7),z+.923*delta+travel*(cos(a)-.923));
     floatShip(b,mix(a,.372,travel/45)+.019*sin(q*.21),t,s);
     uniforms[i].set(b.position.x,b.position.z,b.rotation.y,s)
   });
 }
 // Individual courses across the bay. Crews ease their yards and come to rest
 // to either side of the pier, leaving a navigable central fairway.
 const peers=ships.slice(1).map(()=>({}));
 function helm(g,t,wakes){
   call.value=g.run-g.lastCall;
   // The water shows the gusts where the helm will find them.
   gustWind.value.set(sin(g.course.wind)*gustPace,cos(g.course.wind)*gustPace,g.run,1);
   const sea=g.phase==='sail'||g.phase==='ready';
   ships.forEach((b,i)=>{
     b.userData.answer.value=salute(g,i);
     const s=ports[i][5];
     let turn,x,z;
     if(i===g.ship){
       turn=sea?g.yaw:0;x=sea?g.x:12;z=sea?g.z:126;
       b.userData.hoist.value=sea?(g.phase==='ready'?1:.08+.92*g.power):.038;
       wakes[i]=sea?clamp(g.speed/6.7):0
     }else{
       const slot=i||g.ship;
       const peer=companion(peers[slot-1],slot,sea?g.run:Math.max(50,g.run),t);
       x=peer.x;z=peer.z;turn=peer.yaw;
       b.userData.hoist.value=.084+.916*peer.fade;
       wakes[i]=peer.fade*(g.phase==='ready'?.15:1)
     }
     if(g.release!==null){
       const slot=i===g.ship?0:i||g.ship;
       const {a,swing,distance,hoist,wake}=departure(slot,g.run-g.release);
       turn+=Math.atan2(sin(a-turn),cos(a-turn))*swing;
       x-=distance*sin(a);z-=distance*cos(a);
       b.userData.hoist.value=.04+.96*hoist;wakes[i]=wake
     }
     const relative=(sea&&i===g.ship&&g.phase!=='ready'?g.wind:.25+.22*sin(t*.317+i))-turn;
     for(const [oar,side] of b.userData.oars){
       const rudder=i===g.ship?g.rudder:.128*sin(t*.48+i);
       const stroke=sea&&i===g.ship&&g.rowing?g.power:0;
       oar.rotation.set(.109*stroke*sin(g.run*3),-.36*rudder+.115*stroke*side*cos(g.run*3),0,'YXZ')
     }
     const pressure=(.69+.28*cos(relative))*(1+.085*sin(.91*t+z*.026)+.036*cos(1.71*t+i))*(i===g.ship&&g.phase==='sail'?1+.13*g.gust:1);
     b.userData.wind.value.set(pressure,sin(relative),i*1.87+z*.041);
     for(const [spar,span,sheet] of b.userData.reefs){
       const lift=span*(1-b.userData.hoist.value);
       if(sheet){spar.scale.y=1+lift;spar.position.y=-2.24*lift}
       else spar.position.y=lift
     }
     b.position.set(x,0,z);floatShip(b,turn,t,s);
     // The helm rolls her a little, and the wind on the beam lays her over
     // to leeward, further in a gust.
     if(i===g.ship)b.rotation.z+=g.rudder*.041*clamp(g.speed/6)+(g.phase==='sail'?sin(g.wind-turn)*(.03+.036*g.gust)*g.power:0);
     uniforms[i].set(x,z,turn,s)
   });
 }
 return {ships,uniforms,move,helm,peers}
}

