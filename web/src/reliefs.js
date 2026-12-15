import {panels} from './detail.js';
import {arcSample} from './stone-depth.js';
import * as T from 'three';
import {frieze} from './frieze.js';
import {field} from './field.js';
import {lithic,sculpt} from './lithic.js';
import {v,PI,TAU,cos,sin,at,col,dice,grid,mix,clamp,mesh,Batch} from './geometry.js';

// The photographed ornament is mapped to the separate parts of the sculpture.
// UV coordinates refer to the plates listed in the credits. The rim, radii,
// secondary spokes, hub and backing remain independent pieces in space.
const sand=0xfff1df,ivory=0xfff7ea;
const uv=(x,y)=>[x/1400,1-y/907];
// Landmark dimensions in ft/in from Orissa and Her Remains, ch. X, p. 500.
// Remap the artist's section in wheel-local space. The moulding profiles
// and depth in the ornament are estimates between those control dimensions.
export function calibrateWheel(g){
 const P=g.getAttribute('position');
 const stations=[[0,0],[.159,.1143],[.347,.2794],[1.266,1.270],[1.561,1.4732]];
 for(let j=0;j<P.count;j++){
   const x=P.getX(j),y=P.getY(j),z=P.getZ(j),r=Math.hypot(x,y);
   const n=Math.max(1,stations.findIndex(q=>q[0]>=r));
   const [a,b]=stations[n-1],[c,d]=stations[n];
   const s=r>1.561?1.4732/r:mix(b,d,(r-a)/(c-a))/Math.max(1e-10,r);
   P.setXYZ(j,x*s,y*s,z>.506?.506+(z-.506)*.2794/.382:z)
 }
 P.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
}
export function reliefs(m){
 const scene=sculpt(m,'carved',.0023),detail=[sculpt(m,'spoke04',.0015),sculpt(m,'spoke05',.0015)];
 const axle=sculpt(m,'boss',.0017),scroll=sculpt(m,'rim',.00125);
 const samples=new Map([[scene,field('carved')],[detail[0],field('spoke04')],[detail[1],field('spoke05')],[axle,field('boss')],[scroll,field('rim')]]);
 function emboss(g,mat,strength){
   const {position:p,uv}=g.attributes,get=samples.get(mat);
   for(let i=0;i<p.count;i++){
     const u=uv.getX(i),v=uv.getY(i);
     p.setZ(i,p.getZ(i)+strength*(get(u,v)-.472))
   }
   g.computeVertexNormals();
   return g
 }
 const relief=new Batch(),random=dice(849103),gilt=new Batch(1.6);
 function inset(batch,x,y,z,w,h,u0,v0,u1,v1,bright=1){
   batch.face(v(x-w/2,y-h/2,z),v(x+w/2,y-h/2,z),v(x+w/2,y+h/2,z),v(x-w/2,y+h/2,z),
     col(0xfff1de,bright),[...uv(u0,v1),...uv(u1,v1),...uv(u1,v0),...uv(u0,v0)],[.84,.88,1,.99]);
 }
 // Traverse across the elevation, alternating figures from three registers.
 // Each face uses its own UV extent and independently sampled depth.
 const plates=[
   ['gallery',500,543,[[99,18,152,145],[299,210,345,345],[158,13,204,145],[348,209,397,345],[102,355,152,526],[303,15,348,145],[153,210,201,345],[350,361,396,526],[102,210,151,345],[351,14,398,146]]],
   ['wall',500,389,[[109,0,166,100],[134,143,174,235],[268,143,304,235],[372,143,413,235],[403,2,447,96],[236,8,272,98],[249,276,282,373],[135,277,170,370]]],
   ['elephants',500,750,[[148,156,339,526],[38,166,150,400]]],
   ['shrine',500,500,[[91,94,377,437]]]
 ].map(([key,W,H,boxes])=>({mat:sculpt(m,key,.0025),draw:new Batch(),sample:field(key),boxes,W,H}));
 function niche(X,y,Z,w,h,originX,originZ,heading,type){
   relief.frame(originX,0,originZ,heading);
   const order=[[0,0],[1,3],[0,2],[2,0],[0,3],[1,7],[1,1],[0,4],[3,0],[0,5],[1,2],[0,6],[1,0],[0,7],[2,1],[0,8],[1,5],[0,1],[1,4],[0,9]];
   const [i,j]=order[type%order.length];
   const {draw,sample,boxes:rects,W,H}=plates[i];
   const [u0,v0,u1,v1]=rects[j];
   const close=w>1&&originX===12&&heading===0;
   const g=grid(close?51:w>1?29:15,close?84:w>1?45:26,(u,t)=>{
     const a=mix(u0,u1,u)/W,b=1-mix(v1,v0,t)/H;
     const edge=clamp(Math.min(u*11,11-u*11,t*17,17-t*17));
     const reach=.156*edge+Math.min(.247,w*.232)*(.31*sin(PI*u)+sample(a,b))*edge;
     return [X+w*(u-.5),y+h*(t-.5),Z-.196+reach,null,a,b];
   });
   draw.frame(originX,0,originZ,heading);
   draw.add(g,0,0,0,1,1,1,col(0xfff5e8,(i===1?.63:i===2?.57:.757)+random()*.113),null,false);g.dispose();
   for(let s of [-1,1])inset(relief,X+s*w*.556,y,Z+.085,w*.144,h*1.019,1100,156,1146,295,.98);
   inset(relief,X,y-h*.54,Z+.115,w*1.23,h*.09,364,282,439,311,.88)
 }
 function install(parent,wheels){
   frieze(parent,scene,m);
   for(const {mat,draw} of plates)if(draw.size){
     const before=parent.children.length;
     panels(draw,parent,mat,false);
     for(let i=before;i<parent.children.length;i++)parent.children[i].userData.noMirror=true;
   }
   if(relief.size){const rMesh=relief.put(parent,scene,false);if(rMesh)rMesh.userData.noMirror=true}
   const full=new T.Group();
   const wheelStone=new T.MeshPhongMaterial({map:m.tex.stone,normalMap:m.tex.relief,normalScale:new T.Vector2(.49,.49),vertexColors:true,color:new T.Color(1.28,1.58,2.04),shininess:5,specular:0x0b0805,side:T.DoubleSide});
   lithic(wheelStone,m,'core');
   const ring=(r,t,z,c,n=112,x=0,y=0)=>{
      const g=new T.TorusGeometry(r,t,12,n);
      gilt.add(g,x,y,z,1,1,1,c,null,false,TAU*r/1.6,t*2);g.dispose()
   };
   // A layered carved arch and two fine beaded mouldings follow the circumference.
   for(const [r,t,z] of [[1.54,.021,.277],[1.497,.012,.3],[1.323,.012,.307],[1.289,.023,.261]])ring(r,t,z,ivory,176);
   // Polar coordinates in the two close plates. The wheel in the rim
   // photograph is roughly 1950 pixels across in a 500 px working frame.
   const radial=field('rim'),boss=field('boss');
   const arc=grid(1664,49,(u,w)=>{
     const a=TAU*u,r=1.279+.269*w;
     const phi=(u*8-Math.floor(u*8+.5))*PI/4;
     const rho=829+w*137;
     const py=376-rho*sin(phi)*.982;
     const tu=(1076-rho*cos(phi)+.019*(py-376))/500,tv=1-py/750;
     const h=radial(tu,tv);
     const fade=Math.min(1,w*13,(1-w)*13);
     const rise=.271+.047*sin(PI*w)**.55+.028*(h-.39)+.051*fade*(arcSample(u,w)-.5);
     return [r*sin(a),r*cos(a),rise,col(0xfff8f0,.91+.19*sin(PI*w)+.17*arcSample(u,w,1)),tu,tv]
   });
   mesh(full,arc,scroll);
   // Sweep from the mouth of the axle down to the eight spoke roots.
   const curved=grid(512,64,(u,t)=>{
     const a=TAU*u,r=.133+.223*t;
     const rho=56+68*t;
     const tu=(249+rho*sin(a))/500,tv=1-(171-rho*.947*cos(a))/332;
     const h=boss(tu,tv),q=t**.67;
     const z=.826-.391*q+.036*sin(PI*t)**1.6+.028*(h-.45)+.007*cos(24*a)*sin(PI*t);
     return [r*sin(a),r*cos(a),z,col(0xfff2e6,1.07),tu,tv]
   });
   mesh(full,curved,axle);
   mesh(full,emboss(grid(280,81,(u,w)=>{
     const a=TAU*u,r=.0002+.149*w;
     const tu=(249+56*w*sin(a))/500,tv=1-(172-56*w*cos(a))/332;
     return [r*sin(a),r*cos(a),.867+.015*(1.-w*w),col(0xfff6eb,1.17),tu,tv]
   }),axle,.036),axle);
   // Solid inner and outer tyre walls carry the carved running band.
   for(let outer of [false,true]){
     const wall=grid(320,14,(u,t)=>{
       const r=outer?1.537+.013*sin(PI*t):1.286-.011*sin(PI*t);
       return [r*cos(TAU*u),r*sin(TAU*u),.048+.231*t,col(0xfff8ed,.48+.55*t),u*4,t*.158]
     });
     mesh(full,wall,wheelStone);
   }
   ring(.155,.013,.846,ivory,92);
   ring(.144,.014,.865,sand,48);
   const scallop=(count,r0,depth,r,c)=>{
     for(let j=0;j<count;j++){
       let a=j*TAU/count;
       gilt.egg(r0*sin(a),r0*cos(a),depth+.0015*sin(a*74),r*1.07,r*1.11,r*.84,c,[0,0,-a],14)
     }
   };
   scallop(318,1.519,.298,.012,sand);scallop(271,1.301,.295,.012,sand);
   scallop(62,.31,.505,.012,ivory);
   scallop(56,.244,.606,.012,ivory);
   const rim=(r)=>{
     let d=Math.abs(r-.663);
     return .063+.149*Math.exp(-Math.pow(d/.161,1.49))+.024*Math.exp(-Math.abs(r-1.302)*12)+.016*Math.cos(d*TAU*1.45)**2
   };
   // The diamond-shaped bosses taper into the eight major spokes.
   for(let i=0;i<8;i++){
     const a=i*PI/4,part=at(full),variant=(i+1)%2;
     part.rotation.z=a;
     const cx=variant?316:327,cy=variant?209:232,hh=variant?446:466;
     const radius=variant?180:202;
     const g=grid(184,84,(u,t)=>{
       const r=.278+u*1.054,s=t*2-1,d=r-.663;
       const w=rim(r),y=s*w;
       const edge=Math.max(0,Math.abs(s)-.92);
       const b=Math.hypot(y,d);
       const z=.26+.076*(1.-u)+.047*(1.-s*s)+.04*Math.exp(-((b-.122)**2)/.0005)-edge*.89;
       const q=Math.min(.204,Math.abs(d));
       const tail=Math.max(0,Math.abs(d)-.204);
       const x0=Math.sign(d)*(q*radius/.217+(radius===180?116:98)*(tail<.192?tail/.192:1.-.65*Math.abs(sin((tail-.192)*PI*3.03))));
       return [r,y,z,col(0xffebd2,.95-.29*Math.abs(s)**4),(cx+x0)/650,1-(cy-y*radius/.218)/hh];
     });
     mesh(part,emboss(g,detail[variant],.038),detail[variant]);
     // The carved faces return to the body of the wheel, so that an oblique
     // view sees the side of the spoke down into the recess.
     for(const side of [-1,1]){
       const s=grid(184,7,(u,t,i)=>{
         const k=(side===1?84*185:0)+i;
         const x=g.attributes.position.getX(k),y=g.attributes.position.getY(k);
         const z=g.attributes.position.getZ(k);
         return [x,y*(.81+.19*t+.098*sin(PI*t)),mix(.108,z+.002,t),col(0xfff8ec,.43+.52*t),x*.87,t*.118]
       });
       mesh(part,s,wheelStone)
     }
     let b=a+PI/8;
     for(let j=0;j<=22;j++){
       const r=.339+j*.0415;
       gilt.egg(r*cos(b),r*sin(b),.259-.118*(r-.34),.030,.037,.034,j%3?sand:ivory,[0,0,b],16);
     }
     for(let s of [-1,1])for(let j=0;j<=32;j++){
       const r=.303+.0308*j,y=s*(rim(r)-.012);
       const i0=Math.round((r-.278)/1.054*184);
       const k=Math.round(42*(1+y/rim(r)))*185+i0;
       const position=g.attributes.position;
       const x0=position.getX(k),y0=position.getY(k),z0=position.getZ(k);
       const size=.88+.22*random();
       gilt.egg(x0*cos(a)-y0*sin(a),x0*sin(a)+y0*cos(a),z0-.003,.014*size,.012*size,.011*size,sand,[0,0,a],12);
     }
     // The medallion itself already carries the oblique inner rim.
   }
   gilt.put(full,wheelStone,false);
   // Mid-range sculpted wheel LOD (4.6–13.5 m): keeps every carved spoke, hub,
   // embossed medallion and rim scroll at 14× fewer triangles while the full
   // 800k-tri masterpiece renders intact within 4.6 m for close inspection.
   // Solid backing `wheels` already casts the exact shadow silhouette.
   const mid=new T.Group(),giltMid=new Batch(1.6);
   const ringM=(r,t,z,c,n=48)=>{const g=new T.TorusGeometry(r,t,6,n);giltMid.add(g,0,0,z,1,1,1,c,null,false,TAU*r/1.6,t*2);g.dispose()};
   for(const [r,t,z] of [[1.54,.021,.277],[1.497,.012,.3],[1.323,.012,.307],[1.289,.023,.261]])ringM(r,t,z,ivory,56);
   mesh(mid,grid(256,12,(u,w)=>{
     const a=TAU*u,r=1.279+.269*w,phi=(u*8-Math.floor(u*8+.5))*PI/4,rho=829+w*137,py=376-rho*sin(phi)*.982;
     const tu=(1076-rho*cos(phi)+.019*(py-376))/500,tv=1-py/750,h=radial(tu,tv),fade=Math.min(1,w*13,(1-w)*13);
     const rise=.271+.047*sin(PI*w)**.55+.028*(h-.39)+.051*fade*(arcSample(u,w)-.5);
     return [r*sin(a),r*cos(a),rise,col(0xfff8f0,.91+.19*sin(PI*w)+.17*arcSample(u,w,1)),tu,tv]
   }),scroll,false);
   mesh(mid,grid(96,14,(u,t)=>{
     const a=TAU*u,r=.133+.223*t,rho=56+68*t,tu=(249+rho*sin(a))/500,tv=1-(171-rho*.947*cos(a))/332,h=boss(tu,tv),q=t**.67;
     return [r*sin(a),r*cos(a),.826-.391*q+.036*sin(PI*t)**1.6+.028*(h-.45),col(0xfff2e6,1.07),tu,tv]
   }),axle,false);
   mesh(mid,emboss(grid(56,16,(u,w)=>{
     const a=TAU*u,r=.0002+.149*w,tu=(249+56*w*sin(a))/500,tv=1-(172-56*w*cos(a))/332;
     return [r*sin(a),r*cos(a),.867+.015*(1.-w*w),col(0xfff6eb,1.17),tu,tv]
   }),axle,.036),axle,false);
   for(let outer of [false,true])mesh(mid,grid(64,4,(u,t)=>{
     const r=outer?1.537+.013*sin(PI*t):1.286-.011*sin(PI*t);
     return [r*cos(TAU*u),r*sin(TAU*u),.048+.231*t,col(0xfff8ed,.48+.55*t),u*4,t*.158]
   }),wheelStone,false);
   for(let i=0;i<8;i++){
     const a=i*PI/4,part=at(mid),variant=(i+1)%2;part.rotation.z=a;
     const cx=variant?316:327,cy=variant?209:232,hh=variant?446:466,radius=variant?180:202;
     mesh(part,emboss(grid(40,18,(u,t)=>{
       const r=.278+u*1.054,s=t*2-1,d=r-.663,w=rim(r),y=s*w,edge=Math.max(0,Math.abs(s)-.92),b=Math.hypot(y,d);
       const z=.26+.076*(1.-u)+.047*(1.-s*s)+.04*Math.exp(-((b-.122)**2)/.0005)-edge*.89;
       const q=Math.min(.204,Math.abs(d)),tail=Math.max(0,Math.abs(d)-.204);
       const x0=Math.sign(d)*(q*radius/.217+(radius===180?116:98)*(tail<.192?tail/.192:1.-.65*Math.abs(sin((tail-.192)*PI*3.03))));
       return [r,y,z,col(0xffebd2,.95-.29*Math.abs(s)**4),(cx+x0)/650,1-(cy-y*radius/.218)/hh]
     }),detail[variant],.038),detail[variant],false);
     let b=a+PI/8;
     giltMid.beam(v(.34*cos(b),.34*sin(b),.26),v(1.25*cos(b),1.25*sin(b),.15),.031,sand,.029,7)
   }
   giltMid.put(mid,wheelStone,false);
   full.traverse(o=>{if(o.isMesh){calibrateWheel(o.geometry);o.userData.relief=true;o.castShadow=false;o.userData.noMirror=true}});
   mid.traverse(o=>{if(o.isMesh){calibrateWheel(o.geometry);o.userData.relief=true;o.castShadow=false;o.userData.noMirror=true}});
   for(let i=0;i<24;i++){
     let mat=new T.Matrix4();wheels.getMatrixAt(i,mat);
     let lod=new T.LOD();lod.position.setFromMatrixPosition(mat);lod.quaternion.setFromRotationMatrix(mat);
     lod.addLevel(i===0?full:full.clone(),0);
     lod.addLevel(i===0?mid:mid.clone(),4.6);
     lod.addLevel(new T.Group(),13.5);
     parent.add(lod);
   }
 }
 return {install,niche}
}
