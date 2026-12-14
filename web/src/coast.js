import {nearHome} from './plan.js';
import * as T from 'three';
import {at,v,PI,TAU,sin,cos,dice,col,mix,clamp,smooth,Batch,grid,mesh} from './geometry.js';
import {inBoatyard} from './moorings.js';
import {company,contacts} from './cast.js';
import {sand,scatter} from './sand.js';
import {dunes} from './grove.js';
import {shore,sun,lightLevel} from './sea.js';
import {translucent} from './thin.js';
const rand=dice(74638);
function alphaMap(draw,w=512,h=256){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'));
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 return t
}
function frond(c){
 c.lineWidth=5;c.strokeStyle='#bba368';c.beginPath();c.moveTo(0,128);c.lineTo(510,128);c.stroke();
 for(let s of [-1,1])for(let i=0;i<59;i++){
  if(rand()<.075)continue;
  let x=28+7.71*i+rand()*3,h=s*(.64+rand()*.4)*(31+97*sin(i*PI/59)**.71),dx=(.24+.65*rand())*Math.abs(h);
  c.fillStyle='hsl('+(72+rand()*18)+',38%,'+(53+rand()*32)+'%)';
  c.beginPath();c.moveTo(x,128);c.quadraticCurveTo(x+dx*.27,128+.72*h,x+dx,128+h);
  c.quadraticCurveTo(x+dx*.27+10,128+.65*h,x+8.4,128);c.fill()
 }
}
function foliage(c){
 for(let k=0;k<133;k++){
   let a=rand()*TAU,b=Math.sqrt(rand()),rx=250+b*cos(a)*(189+17*cos(4*a)),ry=243+b*sin(a)*(157+24*cos(4*a));
   let l=30+.122*(240-ry)+rand()*27;
   for(let j=0;j<81;j++){
     let ang=rand()*TAU,r=Math.sqrt(rand())*38;
     const x=rx+r*cos(ang),y=ry+r*sin(ang);
     c.fillStyle='hsl('+(73+rand()*24)+',32%,'+(l+(ry-y)*.55+rand()*14)+'%)';
     c.beginPath();c.ellipse(x,y,2.8+rand()*4.6,1.7+rand()*3.6,ang+.92,0,TAU);c.fill();
   }
 }
}
export function height(x,z){
 const bank=shore(x)-z;
 let y=5*smooth(-3,30,bank)-.65*(1-smooth(1,20,bank));
 const out=smooth(56,88,z)+smooth(100,136,Math.abs(x-10))+smooth(57,106,-z);
 y+=Math.min(1,out)*(.55*sin(.059*x+.122*z)+1.55*cos(.044*x-.035*z)+sin(.208*z+.026*x)*.53)*smooth(3,31,bank);
 return mix(y,5,smooth(108,117,Math.abs(x))*(1-smooth(202,218,Math.abs(x)))*smooth(-27,-16,z)*(1-smooth(65,76,z)))
}
export function landscape(scene,m,clock){
 const group=at(scene), tree=new Batch(2),leaves=new Batch(),green=new Batch(),bush=new Batch(),wood=new Batch(),people=[];
 const plants=dunes(group,height,tree,clock);
 const terrain=grid(365,100,(u,w)=>{
   const X=u*2-1,Z=w*2-1;
   let x=X*410+Math.pow(X,11)*2100,z=42-Z*114-Math.pow(Math.max(0,Z),4)*1060;
   const bank=shore(x)-z;
   let y=height(x,z);
   const greenbelt=smooth(13,30,bank)*clamp(Math.max(smooth(59,80,Math.abs(z)),smooth(78,130,Math.abs(x-10)),smooth(3,24,56-z)));
   const wet=1-smooth(-.3,6,bank);
   const c=col(0xfff8e9).lerp(col(0xd2c697),greenbelt);
   const inland=clamp(Math.max(smooth(111,179,Math.abs(x-10)),smooth(54,110,-z)))*smooth(9,31,bank);
   c.lerp(col(0x444325),inland*.9);
   c.multiplyScalar((1-wet*.57)*(.88+rand()*.15+.045*cos(.236*x+.141*z)));
   return [x,y,z,c,x*.126,z*.126];
 });
 // Resolve nearer opaque surfaces before the expensive wet sand.
 mesh(group,terrain,sand(m),false).renderOrder=4;scatter(group,height);
 // Unbroken distant tree line with irregular edges.
 function crown(x,y,z,w,h,c,b=bush){
   for(let j=0;j<3;j++){
     const a=PI*j/3+rand()*.26,t=v(w*cos(a),0,w*sin(a));
     const lean=sin(x*3.27+z*8+j)*.19,skew=cos(x+z*8.63+j)*.26;
     const base=v(x-w*lean,y-h*.5,z+w*skew),top=v(x+w*lean,y+h*.5,z-w*skew);
     b.face(base.clone().sub(t),base.clone().add(t),top.clone().add(t),top.clone().sub(t),c,[0,0,1,0,1,1,0,1],[.38,.39,1.15,1.17]);
     for(let k=0;k<4;k++){
       const n=b.buf,j0=(b.size-4+k)*11+3;
       n[j0]=cos(a)*((k===1||k===2)?.54:-.54);
       n[j0+1]=k<2?.28:.81;
       n[j0+2]=sin(a)*((k===1||k===2)?.54:-.54)
     }
   }
 }
 function grove(x,z,size){
   let y=height(x,z),h=size;
   tree.cyl(x,y+h*.32,z,.23*h/5,.107*h/5,h*.72,0x524631,5);
   for(let j=0;j<3;j++){
     let a=j*2.22,x1=x+cos(a)*h*.24,z1=z+sin(a)*h*.24;
     crown(x1,y+h*(.65+.24*rand()),z1,h*(.37+.23*rand()),h*.94,col(0x505f30,1+rand()*.55))
   }
 }
 function palm(x,z,h){
   let y=height(x,z)-.22,ox=(rand()-.5)*h*.41,oz=(rand()-.5)*h*.41;
   let point=b=>v(x+ox*sin(b*1.65),y+b*h,z+oz*sin(b*1.72));
   const center=point(1);
   if(Math.abs(x)<207 && z>34){
     const {timber,far}=plants.cluster(center);
     const seed=dice(42827+Math.floor(Math.abs(x+z)*632));
     for(let i=0;i<17;i++)plants.palm(center,Math.min(5.85,(.251+seed()*.169)*h+.63),i*2.399+seed()*.46,i/17);
     for(let i=0;i<11;i++){
       const a=i*2.4;
       timber.egg(center.x+.32*cos(a),center.y-.19-.051*i,center.z+.32*sin(a),.139,.18,.13,0x8d8641,[0,a,.34],7)
     }
     for(let j=0;j<22;j++){
       const a=j/22,p=point(a),q=point((j+1)/22),r=(.26-.112*a)*Math.sqrt(h/11);
       timber.beam(p,q,r,col(0xb69c79,.74+seed()*.38),r*.964,10);
       timber.beam(p,p.clone().lerp(q,.083),r*1.03,0x68583f,r,10)
     }
     for(let j=0;j<7;j++){
       const t=j/7,r=(.26-.112*t)*Math.sqrt(h/11);
       far.beam(point(t),point((j+1)/7),r,0xa98e70,r*.94,6)
     }
     return
   }
   for(let j=0;j<12;j++)tree.beam(point(j/12),point((j+1)/12),(.28-.105*j/12)*h/10,col(0xbb9d72,.81+.34*rand()),(.26-.10*j/12)*h/10,7);
   for(let j=0;j<16;j++){
     let a=2.39996*j+rand()*.39,L=(.26+rand()*.19)*h,T=j/15;
     const light=col(T>.86&&rand()<.55?0x97804c:0x9ba858,.7+rand()*.71-.2*T);
     function pt(t,s){
       let r=t*L*(.6+.56*sin((.075+T*.81)*PI)),wd=s*.228*L*(.31+.78*sin(PI*t)**.52);
       return center.clone().add(v(cos(a)*r-sin(a)*wd,L*(t*(1.48-T*1.31)-.781*t*t-.18*t*t*t)-Math.abs(wd)*.55,sin(a)*r+cos(a)*wd))
     }
     for(let k=0;k<6;k++){
       const a=k/6,b=(k+1)/6;
       for(let s of [-1,1])leaves.face(pt(a,0),pt(b,0),pt(b,s),pt(a,s),light,[a,.5,b,.5,b,.5+.5*s,a,.5+.5*s],[.76,.86,1.14,1.1])
     }
   }
 }
 for(let i=0;i<710;i++){
   let x=(rand()-.5)*1780,z=-64-rand()*152;
   if(i%3===0){x=(119+rand()*455)*(i%2?1:-1);z=rand()*113-52}
   const depth=clamp((Math.abs(x)-100)/210);
   let h=(6+rand()*11.3)*(.82+.24*sin(.036*x-.058*z)+.19*cos(.021*x+.062*z))*(1.1+depth*.19);
   if(nearHome(x,z,11))continue;
   const ht=height(x,z);
   for(let j=0;j<4;j++){
     const a=1.87*j+x*2.3;
     crown(x+h*.39*cos(a),ht+h*(.43+.53*rand()),z+h*.39*sin(a),h*(.29+.35*rand()),h*(.71+rand()*.57),col(j%2?0x636e37:0x49592d,.67+.74*rand()))
   }
 }
 for(let i=0;i<124;i++){
   let x=(rand()-.5)*395,z=-65-rand()*55;
   if(i%3!==0){x=(120+rand()*183)*(i%2?1:-1);z=rand()*123-62}
   if(!nearHome(x,z,6.7))grove(x,z,5+rand()*9)
 }
 for(let i=0;i<98;i++){
   let x,z;
   if(i<39){x=(59+rand()*169)*(i%2?1:-1);z=55+rand()*13}
   else if(i<66){x=rand()*280-128;z=-67-rand()*18}
   else{x=(119+rand()*214)*(i%2?1:-1);z=-40+rand()*108}
   if(!nearHome(x,z,4.6))palm(x,z,7.9+rand()*10.6)
 }
 for(let [x,z,h] of [[-21,62,10],[-17,63,14],[-24,64,13],[46,62,11.1],[50,67,10],[55,66,16],[35,60,8.7],[-49,65,14],[-44,69,9],[68,70,11],[71,68,15],[77,71,8.4],[39,59,8.2],[-71,62,17],[91,69,14]])palm(x,z,h);
 for(let i=0;i<251;i++){
   let x=rand()*660-330,z=shore(x)-20-rand()*12;
   if(Math.abs(x-10)<13||Math.abs(x)<174&&rand()>.186)continue;
   if(inBoatyard(x,z,2.73)||nearHome(x,z,3.5))continue;
   const h=.4+rand()*1.62;
   crown(x,height(x,z)+h*.37,z,h*1.47,h*.96,col(0x778038,.66+.59*rand()))
 }
 for(let i=0;i<1680;i++){
   const x=rand()*1180-590,z=-94-rand()*414;
   let h=(10+rand()*10)*(1+.34*sin(x*.016+z*.038)+.16*sin(z*.11-x*.01));
   crown(x,height(x,z)+h*.54,z,h*.84,h*1.47,col(0x465629,.55+rand()*.79))
 }
 for(let i=0;i<420;i++){
   const x=(rand()-.5)*612,z=shore(x)-13-rand()*16;
   if(Math.abs(x-10)<13||Math.abs(x)<174&&rand()>.186)continue;
   if(inBoatyard(x,z,2.73)||nearHome(x,z,3.5))continue;
   const h=.36+1.51*rand();
   crown(x,height(x,z)+h*.35,z,h*(.68+rand()*.86),h*1.08,col(i%3?0x879347:0x9d9741,.67+.39*rand()))
 }
 const leafMat=new T.MeshLambertMaterial({map:alphaMap(frond),side:T.DoubleSide,alphaTest:.36,vertexColors:true});
 const bushMat=new T.MeshLambertMaterial({map:alphaMap(foliage,512,512),alphaTest:.41,side:T.DoubleSide,vertexColors:true});
 bushMat.onBeforeCompile=s=>{s.uniforms.breeze=clock;
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float gust=sin(breeze*.831+position.x*.119+position.z*.093);
     transformed.x+=uv.y*gust*(.09+.063*cos(breeze*1.36+position.z*.72));
     transformed.y+=uv.y*.039*sin(position.x*.713+breeze*1.32);
   `);s.uniforms.star={value:sun};s.uniforms.lightLevel=lightLevel;s.fragmentShader='uniform float lightLevel;uniform vec3 star;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float sun=(.5+.5*dot(normal,normalize(mat3(viewMatrix)*star)));
    outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.49,1.51,1.43)*(.49+sun*.75)*(1.-.32*lightLevel),.51);
    #include <opaque_fragment>`);};
 translucent(leafMat,{pass:.8,tint:[1.3,1.2,.44],sheen:.26,gloss:20,rim:.05});
 translucent(bushMat,{pass:.5,tint:[1.28,1.2,.5]});
 plants.finish(m.bark);tree.put(group,m.bark);leaves.put(group,leafMat);bush.put(group,bushMat,false,true);
 for(let i=0;i<55;i++){
   let x,z;
   if(i<22){x=9+rand()*14+3.7*sin(i*2);z=60+rand()*21}
   else if(i<38){x=8+rand()*19;z=31+rand()*14}
   else{x=32+rand()*44;z=11+rand()*13}
   if(i<38&&Math.abs(x-12)<4.52)continue;
   const yaw=i<22?PI+(rand()-.5):rand()*TAU;
   people.push([x,height(x,z)+(z<29.6||z<56&&Math.abs(x-12)<3.4?.055:.008),z,yaw,.83+rand()*.19])
 }
 for(let i=0;i<120;i++){
   let x=rand()*380-190,z=shore(x)-5-rand()*15;
   let h=.052+rand()*.265;wood.egg(x,height(x,z),z,h*1.5,h*.58,h*1.19,col(0xac8461,.47+rand()*.68),null,5)
 }
wood.put(group,m.plain);const patch=contacts(group,people.length);
 people.forEach(([x,y,z,yaw],i)=>patch(i,x,y,z,yaw,.81,.84,(height(x,z-.22)-height(x,z+.22))/.44));
 company(group,m,clock,people.filter(a=>a[2]>56));company(group,m,clock,people.filter(a=>a[2]<=56));
 return group
}

