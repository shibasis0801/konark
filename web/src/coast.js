import {nearHome,allowed,baskets} from './plan.js';
import * as T from 'three';
import {at,v,PI,TAU,sin,cos,dice,col,mix,clamp,smooth,Batch,grid,mesh} from './geometry.js';
import {inBoatyard} from './moorings.js';
import {company,contacts} from './cast.js';
import {sand,scatter} from './sand.js';
import {dunes} from './grove.js';
import {shore,sun,lightLevel} from './sea.js';
import {translucent} from './thin.js';
import {strew,shapeOf,extent} from './props.js';
import canopy from './canopy.json';
const rand=dice(74638);
export function height(x,z){
 const bank=shore(x)-z;
 let y=5*smooth(-3,30,bank)-.65*(1-smooth(1,20,bank));
 const out=smooth(56,88,z)+smooth(100,136,Math.abs(x-10))+smooth(57,106,-z);
 y+=Math.min(1,out)*(.55*sin(.059*x+.122*z)+1.55*cos(.044*x-.035*z)+sin(.208*z+.026*x)*.53)*smooth(3,31,bank);
 return mix(y,5,smooth(108,117,Math.abs(x))*(1-smooth(202,218,Math.abs(x)))*smooth(-27,-16,z)*(1-smooth(65,76,z)))
}
export function landscape(scene,m,clock){
 const group=at(scene), tree=new Batch(2),leaves=new Batch(),green=new Batch(),bush=new Batch(),people=[];
 const plants=dunes(group,height,tree,clock,m);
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
 mesh(group,terrain,sand(m),false).renderOrder=4;scatter(group,height,m);
 // A distant tree is three crossed cards. Each shows a scanned tree as it
 // looks square on to that card, with the surface normals that view saw, so
 // the outline holds from every side and takes the sun of any hour.
 const leafTone=(hex,f=1,k=.3)=>{const c=col(hex),l=c.r*.3+c.g*.55+c.b*.15+1e-4;return new T.Color(mix(1,c.r/l,k)*f,mix(1,c.g/l,k)*f,mix(1,c.b/l,k)*f)};
 const spin=()=>{rand();rand();rand()};
 function stand(kind,x,y,z,h,c){
   const {views,wide,tall}=canopy[kind],turn=rand()*PI,w=.5*h*wide/tall*(.92+.16*rand()),lean=.05*(rand()-.5);
   for(let j=0;j<3;j++){
     const a=turn+PI*j/3,t=v(w*cos(a),0,w*sin(a)),[u0,v0,u1,v1]=views[j];
     const base=v(x,y,z),top=v(x+h*lean,y+h,z-h*lean);
     bush.face(base.clone().sub(t),base.clone().add(t),top.clone().add(t),top.clone().sub(t),c,[u0,v0,u1,v0,u1,v1,u0,v1]);
     // The upper corners carry a normal twice as long. Only the wind reads its length.
     for(const k of [2,3])for(let q=3;q<6;q++)bush.buf[(bush.size-4+k)*11+q]*=2
   }
 }
 function grove(x,z,size){
   const y=height(x,z);
   for(let j=0;j<3;j++){
     const lift=rand(),girth=rand(),tone=rand();
     if(j)spin();
     else stand(girth<.5?'tall':'spread',x,y-.2,z,size*(1.2+.3*lift),leafTone(0x505f30,.86+.3*tone))
   }
 }
 function palm(x,z,h){
   let y=height(x,z)-.22,ox=(rand()-.5)*h*.41,oz=(rand()-.5)*h*.41;
   let point=b=>v(x+ox*sin(b*1.65),y+b*h,z+oz*sin(b*1.72));
   const center=point(1);
   if(Math.abs(x)<207 && z>34){
     const {timber}=plants.cluster(center);
     plants.shade(x,z);
     const seed=dice(42827+Math.floor(Math.abs(x+z)*632));
     for(let i=0;i<26;i++)plants.palm(center,Math.min(5.85,(.251+seed()*.169)*h+.63),i*2.399+seed()*.46,(i+.5)/26);
     for(let i=0;i<11;i++){
       const a=i*2.4;
       timber.egg(center.x+.32*cos(a),center.y-.19-.051*i,center.z+.32*sin(a),.139,.18,.13,0x8d8641,[0,a,.34],7)
     }
     // Brown fibre wraps the crown where the stalks leave it.
     timber.egg(center.x,center.y-.2,center.z,.3,.52,.3,0x6f5a3c,null,8);
     plants.trunk(center,point,h,seed);
     return
   }
   for(let j=0;j<12;j++)tree.beam(point(j/12),point((j+1)/12),(.28-.105*j/12)*h/10,col(0xbb9d72,.81+.34*rand()),(.26-.10*j/12)*h/10,7);
   for(let j=0;j<16;j++){
     let a=2.39996*j+rand()*.39,L=(.26+rand()*.19)*h,T=j/15;
     const old=T>.86&&rand()<.55,light=leafTone(old?0x97804c:0x9ba858,.82+rand()*.4-.14*T,.18);
     const [u0,v0,u1,v1]=[.0015,1-((old?2:j%2)+1)/4+.002,.9985,1-(old?2:j%2)/4-.002];
     function pt(t,s){
       let r=t*L*(.6+.56*sin((.075+T*.81)*PI)),wd=s*.21*L;
       return center.clone().add(v(cos(a)*r-sin(a)*wd,L*(t*(1.48-T*1.31)-.781*t*t-.18*t*t*t)-Math.abs(wd)*.55,sin(a)*r+cos(a)*wd))
     }
     for(let k=0;k<6;k++){
       const a=k/6,b=(k+1)/6;
       const U=t=>u0+(u1-u0)*t,V=s=>v0+(v1-v0)*(.5+.5*s);
       for(let s of [-1,1])leaves.face(pt(a,0),pt(b,0),pt(b,s),pt(a,s),light,[U(a),V(0),U(b),V(0),U(b),V(s),U(a),V(s)],[.76,.86,1.14,1.1])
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
     const a=1.87*j+x*2.3,lift=rand(),girth=rand(),rise=rand(),tone=rand();
     if(j%2)spin();
     else stand(j?'spread':i%3?'tall':'spread',x+(j?h*.55*cos(a):0),ht-.25,z+(j?h*.55*sin(a):0),h*(j?.7+.4*rise:1.2+.4*rise),leafTone(j?0x636e37:0x49592d,.74+.4*tone))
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
   stand('bush',x,height(x,z)-.1*h,z,h*1.1,leafTone(0x778038,.8+.36*rand()))
 }
 for(let i=0;i<1680;i++){
   const x=rand()*1180-590,z=-94-rand()*414;
   let h=(10+rand()*10)*(1+.34*sin(x*.016+z*.038)+.16*sin(z*.11-x*.01));
   stand(i%5<3?'tall':'spread',x,height(x,z)-.3,z,h*(i%5<3?1.32:1.05),leafTone(0x465629,.66+.5*rand()))
 }
 for(let i=0;i<420;i++){
   const x=(rand()-.5)*612,z=shore(x)-13-rand()*16;
   if(Math.abs(x-10)<13||Math.abs(x)<174&&rand()>.186)continue;
   if(inBoatyard(x,z,2.73)||nearHome(x,z,3.5))continue;
   const h=.36+1.51*rand();
   const girth=rand();
   stand('bush',x,height(x,z)-.1*h,z,h*(.85+.5*girth),leafTone(i%3?0x879347:0x9d9741,.82+.3*rand()))
 }
 const leafMat=new T.MeshLambertMaterial({map:m.tex.frond,normalMap:m.tex.frondform,side:T.DoubleSide,alphaTest:.36,vertexColors:true});
 leafMat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
     diffuseColor.a*=1.+.006*length(vViewPosition);
     #include <alphatest_fragment>`)
 };
 leafMat.customProgramCacheKey=()=>'far-frond';
 const bushMat=new T.MeshLambertMaterial({map:m.tex.canopy,normalMap:m.tex.canopyform,alphaTest:.34,side:T.DoubleSide,vertexColors:true});
 bushMat.onBeforeCompile=s=>{s.uniforms.breeze=clock;
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float lift=length(normal)-1.;
     float gust=sin(breeze*.831+position.x*.119+position.z*.093);
     transformed.x+=lift*gust*(.09+.063*cos(breeze*1.36+position.z*.72));
     transformed.y+=lift*.039*sin(position.x*.713+breeze*1.32);
   `);
   // Small mip levels average the outline away. Keep distant crowns whole.
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
     diffuseColor.a*=1.+.005*length(vViewPosition);
     #include <alphatest_fragment>`)
 };
 bushMat.customProgramCacheKey=()=>'tree-line';
 translucent(leafMat,{pass:.8,tint:[1.3,1.2,.44],sheen:.26,gloss:20,rim:.05});
 translucent(bushMat,{pass:.5,tint:[1.28,1.2,.5]});
 plants.finish(m.bark);tree.put(group,m.bark);leaves.put(group,leafMat);bush.put(group,bushMat,false,false);
 for(let i=0;i<55;i++){
   let x,z;
   if(i<22){x=9+rand()*14+3.7*sin(i*2);z=60+rand()*21}
   else if(i<38){x=8+rand()*19;z=31+rand()*14}
   else{x=32+rand()*44;z=11+rand()*13}
   if(i<38&&Math.abs(x-12)<4.52)continue;
   const yaw=i<22?PI+(rand()-.5):rand()*TAU;
   people.push([x,height(x,z)+(z<29.6||z<56&&Math.abs(x-12)<3.4?.055:.008),z,yaw,.83+rand()*.19])
 }
 // What the sea leaves along the strand: stones, lumps of rock and bleached
 // branches, all photographed in the round (props.js). They lie where the
 // modelled lumps lay. Where people walk, nothing is larger than a rock.
 const wrack=[],drift=[];
 // A rock lies with a third of its height in the sand, whatever its shape.
 const bedded=(kind,pick,span)=>{const e=extent(shapeOf(kind,pick));return .3*e[1]*span/Math.max(...e)};
 for(let i=0;i<120;i++){
   let x=rand()*380-190,z=shore(x)-5-rand()*15;
   let h=.052+rand()*.265;
   const tone=.47+rand()*.68,y=height(x,z),pick=(i*.381)%1,turn=TAU*((i*.618)%1),k=.6+.3*tone;
   if(h<.11)wrack.push({kind:'stone',x,y,z,pick,turn,span:2.6*h,sink:.3*h,tint:[k,k*.97,k*.9]});
   else if(h<.2||allowed(x,z)){
     const span=Math.min(.5,2.3*h);
     wrack.push({kind:'rock',x,y,z,pick,turn,span,sink:bedded('rock',pick,span),tint:[k,k*.96,k*.88]})
   }
   else wrack.push({kind:'branch',x,y,z,pick,turn,lean:pick>=.75?PI/2:0,span:.5+2.4*h,sink:.02,tint:[Math.min(1,k*1.08),Math.min(1,k*1.04),k*.96]})
 }
 // Driftwood and spider conches at the tide line either side of the jetty,
 // and rock breaking through the wet sand at the ends of the beach, just
 // beyond where anyone walks.
 const lie=(kind,x,z,o)=>drift.push({kind,x,y:height(x,z),z,...o});
 lie('trunk',27.4,87.3,{turn:.22,sink:.07,size:1.05,tint:[.93,.9,.84]});
 lie('trunk',-9.5,85.4,{turn:-.34,roll:.2,sink:.06,size:.86,tint:[.86,.84,.8]});
 lie('branch',25.1,88,{pick:.1,turn:.4,span:1.5,sink:.02});
 lie('branch',-6.8,86.3,{pick:.4,turn:2.2,span:1.2,sink:.02});
 lie('branch',33.4,86.9,{pick:.6,turn:-.8,span:1.1,sink:.02});
 for(const [x,back,turn,size] of [[58.6,4.9,.9,1],[60.4,5.6,3.6,.62],[57.3,5.9,5.1,.42],[-34.6,5,2.4,.86],[-36.4,5.7,.7,.52],[-33.1,6,4.4,.38]])
   lie('boulder',x,shore(x)-back,{turn,size,sink:.3*size,squash:[1,.78+.2*size,1],tint:[.92,.88,.82]});
 for(const [x,back,turn,span] of [[59.7,4.3,1.1,.46],[57.9,5.1,2.7,.38],[61.3,4.9,4.2,.5],[-35.7,4.4,.3,.42],[-33.8,5.2,3.3,.36],[-37.2,5,5.5,.48]]){
   const pick=(x*.37%1+1)%1;
   lie('rock',x,shore(x)-back,{pick,turn,span,sink:bedded('rock',pick,span),tint:[.9,.86,.8]})
 }
 // The fishers' baskets wait beside the skiffs drawn up on the sand.
 for(const [x,z,turn] of baskets){
   lie('hamper',x,z,{turn,size:1.9,sink:.012});
   lie('lid',x+.46*cos(turn),z+.46*sin(turn),{turn:turn+1.3,size:1.9,sink:.008});
   lie('hamper',x-.7*sin(turn),z+.7*cos(turn),{turn:turn+2.2,size:1.55,sink:.01,tint:[.86,.84,.8]});
   lie('lid',x-.7*sin(turn),z+.7*cos(turn),{turn:turn+2.2,size:1.55,sink:-.282,tint:[.86,.84,.8]})
 }
 for(const [x,k,turn,size] of [[4.6,5.3,.4,1.6],[4.9,5.5,3.2,1.2],[8.3,4.9,2.6,1.35],[15.9,5.6,4.1,1.7],[16.2,5.3,.6,1.25],[19.2,5,1.2,1.4],[22.4,6.1,5.3,1.55],[22.1,6.4,2.2,1.15],[31.5,5.4,3.3,1.3],[-3.4,5.8,.9,1.45],[-11.8,5.2,4.7,1.5],[38.6,5.7,1.9,1.4]])
   lie('conch',x,shore(x)-k,{turn,size,sink:.006,lean:.1,tint:[.96,.93,.88]});
 strew(group,m,wrack,{near:10,mid:30,far:150,cell:20});
 strew(group,m,drift,{near:12,mid:36,far:420,cell:30});
const patch=contacts(group,people.length);
 people.forEach(([x,y,z,yaw],i)=>patch(i,x,y,z,yaw,.81,.84,(height(x,z-.22)-height(x,z+.22))/.44));
 company(group,m,clock,people.filter(a=>a[2]>56));company(group,m,clock,people.filter(a=>a[2]<=56));
 return group
}

