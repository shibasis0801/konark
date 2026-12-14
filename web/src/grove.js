import {inBoatyard} from './moorings.js';
import {levels} from './detail.js';
import {nearHome} from './plan.js';
import * as T from 'three';
import {v,col,PI,TAU,sin,cos,mix,smooth,clamp,grid,dice,Batch} from './geometry.js';
import {shore} from './sea.js';
import {translucent,sway} from './thin.js';
// Branched foliage for the coast. Instance small plants across the sand, but
// vary their height, lean and colouring with the shape of the dune.
export function dunes(group,height,tree,clock){
 const r=dice(3948501),palms=new Map(),instances=[[],[],[]];
 function plant(type,x,y,z,w,h,tint){
    const b=new T.Object3D(); b.position.set(x,y,z);
    b.rotation.set(.06*(r()-.5),r()*TAU,(r()-.5)*.28);
    // Keep the sand where skiffs are hauled up clear of tall scrub.
    const low=z>70&&z<83&&Math.min(Math.abs(x+2.18),Math.abs(x-25.13))<7.4?.258:1;
    b.scale.set(w*low,h*low,w*(.81+.4*r())*low);b.updateMatrix();
    if(z<63||!inBoatyard(x,z,Math.max(1.65,w*1.47)))instances[type].push([b.matrix,tint])
 }
 function sprig(n){
   const b=new Batch();
   for(let j=0;j<n;j++){
     const u=j/n,a=j*2.399963+r()*.39,d=Math.sqrt(u)*(.48+.53*r()),len=.38+.41*r();
     const p=v(d*cos(a),.068+.61*(1-u)+r()*.27,d*sin(a));
     const tip=p.clone().add(v(.61*len*cos(a),len*(.33+.64*(1-u)),.61*len*sin(a)));
     const g=v(-.152*len*sin(a),0,.152*len*cos(a));
     const mid=p.clone().lerp(tip,.39);mid.y+=.086;
     b.face(p,mid.clone().sub(g),tip,mid.clone().add(g),col(0xfffef1,.36+.87*r()),null,[.31,.76,1.3,.72]);
   }
   return b.build()
 }
 function sedge(){
    const b=new Batch();
    for(let k=0;k<39;k++){
      const a=k*2.399+r()*.53,reach=.22+1.06*r(),l=.24+r()*.8,w=.019+.041*r();
      const root=v(.23*cos(a),0,.23*sin(a)),out=v(w*sin(a),0,-w*cos(a));
      const mid=root.clone().add(v(reach*.38*cos(a),l*.73,reach*.38*sin(a)));
      const tip=root.clone().add(v(reach*cos(a)+.32,l,reach*sin(a)));
      const tone=col(k%4?0xd6d39a:0xffc377,.56+r()*.64);
      b.face(root.clone().sub(out),root.clone().add(out),mid.clone().addScaledVector(out,.63),mid.clone().addScaledVector(out,-.63),tone,null,[.29,.3,.93,.91]);
      b.face(mid.clone().addScaledVector(out,-.63),mid.clone().addScaledVector(out,.63),tip,tip.clone().addScaledVector(out,-.046),tone,null,[.91,.93,1.37,1.24])
    }
    return b.build()
 }
 function foliage(){
   const b=new Batch();
   for(let j=0;j<54;j++){
      const a=j*2.4,reach=.28+.63*r(),band=(j+1)/55;
      const z=sin(a)*reach*band**.32,x=cos(a)*reach*band**.32;
      const p=v(x,Math.pow(1-band,.64)*reach+.135*r(),z);
      for(let k=0;k<7;k++){
        const theta=TAU*k/7,lr=.17+.2*r(),w=.32*lr;
        const tip=p.clone().add(v(lr*cos(theta),(.46-r())*.48,lr*sin(theta)));
        const edge=v(w*sin(theta),.67*w,-w*cos(theta)),mid=p.clone().lerp(tip,.48);
        b.face(p,mid.clone().sub(edge),tip,mid.clone().add(edge),col(0xfffae3,(.7+p.y*.69)*(.42+r()*.81)),null,[.61,.92,1.29,1.03])
      }
   }
   return b.build()
 }
 for(let k=0;k<170;k++){
   const X=(r()-.5)*417,D=12+r()*19;
   if(Math.abs(X-11)<11)continue;
   const size=(.48+.55*r())*(.72+.27*cos(X*.201+D*.42));
   const tone=[0x80833a,0x71682e,0x495e2c,0x657737,0x8e803f][k%5];
   for(let j=0;j<23;j++){
     const a=r()*TAU,d=r()**.6*7.6,x=X+cos(a)*d,z=shore(x)-D+sin(a)*d*.43;
     if(Math.abs(x-10)<10||nearHome(x,z,1.8))continue;
     const y=height(x,z),h=(.51+.76*r())*(1.43-.111*d)*size;
     const kind=(d<4.6&&j%3)?1:0;
     plant(kind,x,y-.061,z,h*(kind?1.31:.63),h,col(tone,.78+.46*r()));
   }
 }
 // Tufts grow densely along the path edges. Leave the swept paving clear.
 for(let k=0;k<1260;k++){
   const s=k%2?1:-1,z=30.2+54*r();
   const w=z<56?3.52:2.91+1.13*cos(z*.386);
   const x=12+s*(w+11.58*r()**2);
   if(z>56&&z<67&&Math.abs(x-12)<8.2||z>68&&z<69)continue;
   const h=(.05+.237*r())*(.81+.32*sin(x*1.474+z*.821));
   plant(0,x,height(x,z)-.013,z,h*.974,h,col([0x98a247,0x988044,0x736f26,0x52602a][k%4],.69+.752*r()))
 }
 // Tall native canopy behind the walls with light-catching outer branches.
 for(let i=0;i<175;i++){
   let x=r()*458-229,z=-62-77*r();
   if(i%4===1){x=(116+85*r())*(i%2?1:-1);z=52-r()*108}
   if(i%6===0){x=(110+80*r())*(i%2?1:-1);z=37-r()*68}
   if(nearHome(x,z,6.5))continue;
   const base=height(x,z),h=6+11*r(),root=v(x,base,z),top=v(x+.6*r(),base+h*.76,z+.52*r());
   tree.beam(root,top,h*.033,0x72513b,h*.009,7);
   const color=[0x54672c,0x465628,0x7a823e,0x656c2a,0x3d5a29,0x626b33][i%6];
   for(let k=0;k<9;k++){
     const u=k/9,a=k*2.39,rad=h*(.066+.35*Math.sqrt(u)),p=top.clone().add(v(cos(a)*rad,h*(.37-u*.556+.12*r()),sin(a)*rad));
     const joint=top.clone().lerp(root,.39*u);
     tree.beam(joint,p,h*.012,0x765637,h*.0033,5);
     plant(2,p.x,p.y-.34,p.z,h*(.125+.131*r()),h*(.153+.086*r()),col(color,1.31-u*.47));
   }
 }
 const leaf=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
 leaf.onBeforeCompile=s=>{
   s.uniforms.breeze=clock;
   s.vertexShader='uniform float breeze;\n'+sway+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    vec2 origin=instanceMatrix[3].xz;
    float gust=sin(breeze*.72+origin.x*.31+origin.y*.217);
    transformed.x+=position.y*(gust*.056+.019*cos(breeze*1.8+origin.y+position.x*3.21));
    #else
    transformed+=palmSway(position,breeze)+leafFlutter(position,breeze);
    #endif
   `);
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.094,.105,.058);
     #include <opaque_fragment>`)
 };
 translucent(leaf,{pass:.82,tint:[1.32,1.22,.42],sheen:.3,gloss:22,rim:.05});
 // Keep the original blade centres and wind phases in distant clusters.
 // A wider blade represents a few neighbouring leaves below pixel size.
 function canopy(g,kind,step){
   const stride=kind?4:8,src=g.attributes.position.data.array;
   const b=new Batch(),width=kind?Math.sqrt(step)*.94:step*.86;
   const write=(id,fixed,opposite)=>{
     const a=id*11,x=fixed*11,y=opposite*11;
     b.grow(1);
     const out=b.size++*11;
     b.buf.set(src.subarray(a,a+11),out);
     for(let j=0;j<3;j++)b.buf[out+j]=(src[x+j]+src[y+j])*.5*(1-width)+src[a+j]*width
   };
   for(let i=0;i<g.attributes.position.count;i+=stride*step){
     const start=b.size;
     if(kind){
       for(let k=0;k<4;k++)write(i+k,i+k,i+(k+2)%4);
     }else{
       for(let k=0;k<8;k++)write(i+k,i+k,i+(k^1));
     }
     for(let a=start;a<start+stride;a+=4)b.index.push(a,a+1,a+2,a,a+2,a+3)
   }
   return b.build()
 }
 for(let j=0;j<3;j++){
   const geo=[sedge,sprig,foliage][j](123);
   const mid=canopy(geo,j,3),far=canopy(geo,j,j===2?9:7);
   const cells=new Map();
   for(const pair of instances[j]){
     const p=pair[0].elements;
     const id=Math.floor(p[12]/51)+128*Math.floor(p[14]/45);
     if(!cells.has(id))cells.set(id,[]);
     cells.get(id).push(pair)
   }
   for(const list of cells.values()){
     const branch=new T.InstancedMesh(geo,leaf,list.length);
     list.forEach(([matrix,tint],idx)=>{branch.setMatrixAt(idx,matrix);branch.setColorAt(idx,tint)});
     branch.castShadow=branch.receiveShadow=true;
     branch.computeBoundingBox();
     const bounds=branch.boundingBox.expandByScalar(j===2?1.6:.7);
     branch.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
     levels(branch,bounds,j===2?[[69,mid],[170,far]]:[[33,mid],[107,far]]);
     group.add(branch)
   }
 }
 // Each nearby coconut frond has its own rib and paired, drooping leaflets.
 // A local bound keeps a nearby trunk from forcing distant fronds to full detail.
 function cluster(center){
   const cell=Math.floor(center.x/47);
   if(!palms.has(cell))palms.set(cell,{timber:new Batch(2),far:new Batch(2),matter:new Batch()});
   return palms.get(cell)
 }
 function palm(center,L,a,incline){
   const {timber,far,matter}=cluster(center);
   const s=sin(a),c=cos(a),droop=.88+r()*.33;
   const tip=incline>.81&&r()>.68;
   const color=tip?0x88673a:[0x536333,0x738039,0x586931,0x444f28][Math.floor(4*r())];
   const at=t=>{
     const arc=t*L*(.43+.65*sin((.056+incline*.822)*PI));
     const p=center.clone().add(v(c*arc,L*((1.68-incline*1.46)*t-.946*t*t-.165*t*t*t),s*arc));
     p.x+=.45*(t*t);p.z+=.26*t*t;return p
   };
   for(let k=0;k<8;k++){
     const p=at(k/8),q=at((k+1)/8);
     timber.beam(p,q,.046-k*.0041,0x99834d,.039-k*.0041,5)
   }
   for(let k=0;k<3;k++)far.beam(at(k/3),at((k+1)/3),.046-k*.011,0x99834d,.035-k*.011,3);
   for(let k=0;k<43;k++)for(const side of [-1,1]){
     if(r()<(tip?.22:.054))continue;
     const t=.044+.02165*(k+r()*.51),o=at(t),o2=at(t+.018);
     const len=L*(.074+.138*sin(PI*t)**.68)*(.76+.37*r());
     const across=v(-s*side,0,c*side),radial=v(c,0,s);
     const mid=o.clone().lerp(o2,.5).addScaledVector(across,len*.623).addScaledVector(radial,len*.119);
     mid.y-=len*.112*droop;
     const end=o.clone().addScaledVector(across,len*.84).addScaledVector(radial,len*(.18+t*.69));
     end.y-=len*droop*(.32+incline*.63+r()*.34);
     const tint=col(color,.8+.44*r()),width=o2.clone().sub(o).multiplyScalar(.47);
     const b=mid.clone().add(width),d=mid.clone().sub(width);
     matter.face(o,o2,b,d,tint,null,[.47,.61,1.08,1.19]);
     matter.face(d,b,end,end.clone().addScaledVector(width,-.057),tint,null,[1.16,1.09,.84,.91])
   }
 }
 function finish(bark){
   const leaning=bark.clone();
   leaning.onBeforeCompile=s=>{
     s.uniforms.breeze=clock;
     s.vertexShader='uniform float breeze;\n'+sway+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       transformed+=palmSway(position,breeze);`)
   };
   for(const {timber,far,matter} of palms.values()){
     const trunk=timber.put(group,leaning),fronds=matter.put(group,leaf);
     trunk.geometry.computeBoundingBox();fronds.geometry.computeBoundingBox();
     levels(trunk,trunk.geometry.boundingBox,[[73,far.build()]]);
     levels(fronds,fronds.geometry.boundingBox,[[93,canopy(fronds.geometry,0,3)]])
   }
 }
 return {palm,cluster,finish}
}

