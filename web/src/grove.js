import {inBoatyard,huts} from './moorings.js';
import {clipBatch} from './visibility.js';
import {levels} from './detail.js';
import {nearHome,homes} from './plan.js';
import * as T from 'three';
import {v,col,PI,TAU,sin,cos,mix,smooth,clamp,grid,dice,Batch} from './geometry.js';
import {shore} from './sea.js';
import {translucent,sway} from './thin.js';
import {leafMaterial,leaves,kite,strap,undergrowth,scanned} from './flora.js';
// Branched foliage for the coast. Instance small plants across the sand, but
// vary their height, lean and colouring with the shape of the dune.
export function dunes(group,height,tree,clock,m){
 const r=dice(3948501),palms=new Map(),instances=[[],[],[]];
 // Every card carries a photographed leaf. Its colour is a tint of that
 // photograph: keep some of the hue of the old flat greens and their range
 // of brightness.
 const hue=(hex,f=1,k=.34)=>{const c=col(hex),l=c.r*.3+c.g*.55+c.b*.15+1e-4;return new T.Color(mix(1,c.r/l,k)*f,mix(1,c.g/l,k)*f,mix(1,c.b/l,k)*f)};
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
     b.face(p,mid.clone().sub(g),tip,mid.clone().add(g),col(0xffffff,.66+.5*r()),kite(leaves.frond[j%4],.39),[.5,.9,1.16,.86]);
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
      const tone=k%4?hue(0xc9cf8c,.7+r()*.5,.5):hue(0xe9b563,.72+r()*.5,.7),[low,high]=strap(leaves.blade[k%4?3:2],.42);
      b.face(root.clone().sub(out),root.clone().add(out),mid.clone().addScaledVector(out,.63),mid.clone().addScaledVector(out,-.63),tone,[low[2],low[3],low[0],low[1],low[6],low[7],low[4],low[5]],[.5,.5,.96,.94]);
      b.face(mid.clone().addScaledVector(out,-.63),mid.clone().addScaledVector(out,.63),tip,tip.clone().addScaledVector(out,-.046),tone,[high[2],high[3],high[0],high[1],high[4],high[5],high[6],high[7]],[.94,.96,1.2,1.16])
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
        b.face(p,mid.clone().sub(edge),tip,mid.clone().add(edge),col(0xffffff,(.74+p.y*.5)*(.6+r()*.56)),kite(leaves.leaf[(j*7+k)%8],.48),[.7,.95,1.16,1.02])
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
     plant(kind,x,y-.061,z,h*(kind?1.31:.63),h,hue(tone,.82+.36*r()));
   }
 }
 // Tufts grow densely along the path edges. Leave the swept paving clear.
 for(let k=0;k<1260;k++){
   const s=k%2?1:-1,z=30.2+54*r();
   const w=z<56?3.52:2.91+1.13*cos(z*.386);
   const x=12+s*(w+11.58*r()**2);
   if(z>56&&z<67&&Math.abs(x-12)<8.2||z>68&&z<69)continue;
   const h=(.05+.237*r())*(.81+.32*sin(x*1.474+z*.821));
   plant(0,x,height(x,z)-.013,z,h*.974,h,hue([0x98a247,0x988044,0x736f26,0x52602a][k%4],.76+.5*r()))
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
     plant(2,p.x,p.y-.34,p.z,h*(.125+.131*r()),h*(.153+.086*r()),hue(color,1.16-u*.34));
   }
 }
 const leaf=translucent(leafMaterial(m,clock),{pass:.82,tint:[1.32,1.22,.42],sheen:.3,gloss:22,rim:.05});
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
     const id=Math.floor(p[12]/88)+128*Math.floor(p[14]/78);
     if(!cells.has(id))cells.set(id,[]);
     cells.get(id).push(pair)
   }
   // The heart of each dune clump is a scanned fern. Two of them alternate.
   // From far off the drawn blades stand in for it.
   const ferns=j===1?[scanned('fern',1,1.12,1.3),scanned('fern',2,1.12,1.3)]:null;
   for(const all of cells.values())for(const list of ferns?[all.filter((_,k)=>k%2),all.filter((_,k)=>!(k%2))]:[all]){
     if(!list.length)continue;
     const fern=ferns?.[list===all?0:all.indexOf(list[0])%2];
     const branch=new T.InstancedMesh(fern?fern[0]:geo,leaf,list.length);
     list.forEach(([matrix,tint],idx)=>{branch.setMatrixAt(idx,matrix);branch.setColorAt(idx,tint)});
     // Tall canopy trees cast shadows; centimetre grass tufts and low scrub receive shadows without burning shadow-map geometry or water mirror passes.
     branch.castShadow=j===2;branch.receiveShadow=true;
     if(j<2)branch.userData.noMirror=true;
     branch.computeBoundingBox();
     const bounds=branch.boundingBox.expandByScalar(j===2?1.6:.7);
     branch.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
     levels(branch,bounds,fern?[[10,fern[1]],[22,fern[2]],[52,far]]:j===2?[[44,mid],[115,far]]:[[22,mid],[68,far]]);
     group.add(clipBatch(branch,j===2?1.6:.7))
   }
 }
 // A local bound keeps a nearby trunk from forcing distant fronds to full detail.
 function cluster(center){
   const cell=Math.floor(center.x/47);
   if(!palms.has(cell))palms.set(cell,{timber:new Batch(2),skin:new Batch(1),far:new Batch(1),matter:new Batch(),thin:new Batch()});
   return palms.get(cell)
 }
 const shadeColor=new T.Color(),edge=v(),span=v(),normal=v();
 // A sheet of points joined into one smooth surface. Its upper side faces
 // along (next column - this) x (next row - this).
 function sheet(batch,rows,tint,[u0,v0,u1,v1],shade){
   const n=rows.length,w=rows[0].length,first=batch.size;batch.grow(n*w);
   for(let i=0;i<n;i++)for(let j=0;j<w;j++){
     edge.subVectors(rows[Math.min(n-1,i+1)][j],rows[Math.max(0,i-1)][j]);
     span.subVectors(rows[i][Math.min(w-1,j+1)],rows[i][Math.max(0,j-1)]);
     normal.crossVectors(span,edge).normalize();
     batch.store(rows[i][j],normal,shadeColor.copy(tint).multiplyScalar(shade(i/(n-1),2*j/(w-1)-1)),u0+(u1-u0)*i/(n-1),v0+(v1-v0)*j/(w-1))
   }
   for(let i=0;i<n-1;i++)for(let j=0;j<w-1;j++){
     const a=first+i*w+j,b=a+w;batch.index.push(a,b+1,b,a,a+1,b+1)
   }
 }
 // One skin from root to crown, so the leaf scars ring the trunk unbroken.
 function tube(batch,point,radius,rings,sides,tone){
   const first=batch.size;batch.grow((rings+1)*(sides+1));
   let run=0,last=null;
   for(let i=0;i<=rings;i++){
     const t=i/rings,p=point(t),d=point(Math.min(1,t+.02)).sub(point(Math.max(0,t-.02))).normalize();
     if(last)run+=p.distanceTo(last);
     last=p;
     const X=v(1,0,0).addScaledVector(d,-d.x).normalize(),Z=v().crossVectors(d,X),R=radius(t);
     for(let j=0;j<=sides;j++){
       const a=TAU*j/sides;
       normal.copy(X).multiplyScalar(cos(a)).addScaledVector(Z,sin(a));
       batch.store(edge.copy(p).addScaledVector(normal,R),normal,tone(t),2*j/sides,run/1.45)
     }
   }
   for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
     const a=first+i*(sides+1)+j,b=a+sides+1;batch.index.push(a,b+1,b,a,a+1,b+1)
   }
 }
 // A coconut trunk swells at the root, and again under the crown where the
 // old leaf bases still clasp it.
 function trunk(center,point,h,seed){
   const {skin,far}=cluster(center),girth=Math.sqrt(h/11),warm=.94+.1*seed(),grey=.92+.14*seed();
   const radius=t=>(.25-.105*t)*girth*(1+.62*Math.exp(-t*h/.5))+.07*smooth(.955,1,t);
   const tone=t=>shadeColor.setRGB(warm,.97,grey*.94).multiplyScalar(.7+.34*smooth(0,.16,t)-.16*smooth(.9,1,t));
   tube(skin,point,radius,28,12,tone);tube(far,point,radius,7,6,tone)
 }
 // Four fronds are drawn in the texture: young, mature, yellowing and dead.
 const frondRow=k=>[.0015,1-(k+1)/4+.002,.9985,1-k/4-.002];
 // A frond is a sheet bent along its midrib. The leaflets of each side rise
 // from the rib and then hang by their own weight, more as the frond ages.
 function palm(center,L,a,age){
   const {timber,matter,thin}=cluster(center);
   const s=sin(a),c=cos(a),dead=age>.9&&r()>.42,kind=dead?3:age>.7&&r()>.45?2:age<.36?0:1;
   const rise=dead?-.3:1.68-age*1.46,out=dead?.2:.43+.65*sin((.056+age*.822)*PI);
   const at=t=>{
     const arc=t*L*out;
     const p=center.clone().add(v(c*arc,L*(rise*t-(dead?.7:.946)*t*t-(dead?0:.165)*t*t*t),s*arc));
     p.x+=.45*t*t;p.z+=.26*t*t;return p
   };
   const twist=(r()-.5)*(.5+1.5*age),lift=dead?-1.05:mix(.52,-.3,age)+.16*(r()-.5),sag=dead?.4:mix(.5,1.05,age),droop=dead?.5:.12+.3*age;
   const wide=L*.21*(.9+.22*r()),flat=v(-s,0,c);
   const row=(t,n)=>{
     const p=at(t),d=at(Math.min(1,t+.03)).sub(at(Math.max(0,t-.03))).normalize(),turn=twist*t;
     const side=flat.clone().multiplyScalar(cos(turn)).addScaledVector(v().crossVectors(d,flat),sin(turn)).normalize();
     const up=v().crossVectors(side,d).normalize(),points=[];
     for(let j=0;j<n;j++){
       const q=2*j/(n-1)-1,m=Math.abs(q),inner=Math.min(m,.5),outer=Math.max(0,m-.5);
       const point=p.clone().addScaledVector(side,Math.sign(q)*wide*(inner*cos(lift)+outer*cos(lift-sag)))
         .addScaledVector(up,wide*(inner*sin(lift)+outer*sin(lift-sag)));
       point.y-=wide*outer*droop;points.push(point)
     }
     return points
   };
   const tint=dead?hue(0xb08c5c,.92+.2*r(),.08):hue([0x536333,0x738039,0x586931,0x4c5a2c][Math.floor(4*r())],.9+.26*r(),.2);
   // Little light reaches the stalks inside the crown.
   const shade=(t,q)=>(.5+.58*smooth(0,.34,t))*(1-.07*Math.abs(q));
   sheet(matter,Array.from({length:10},(_,k)=>row(k/9,5)),tint,frondRow(kind),shade);
   sheet(thin,Array.from({length:4},(_,k)=>row(k/3,3)),tint,frondRow(kind),shade);
   // The stalk is as thick as a wrist where it leaves the crown.
   const stalk=dead?0x8a6f4a:0x8f9150;
   timber.beam(at(0),at(.08),.052,stalk,.04,5);timber.beam(at(.08),at(.17),.04,stalk,.026,5)
 }
 // Scanned plants grow where people walk: in the shade of the palms, round
 // the huts and houses, beside the paths and as creepers on the upper beach.
 const places=[],sown=dice(771203);
 const grow=(kind,x,z,size,tone=1)=>{
   if(Math.abs(x-12)<2.7&&z>27&&z<97||z>56&&z<67&&Math.abs(x-12)<8.4||inBoatyard(x,z,.25)||nearHome(x,z,.2))return;
   if(z>shore(x)-5.5)return;
   places.push({kind,x,y:height(x,z)-.025,z,turn:sown()*TAU,size,pick:sown(),tint:[tone*(.84+.22*sown()),tone*(.88+.18*sown()),tone*(.78+.22*sown())]})
 };
 const lush=(x,z,reach,n)=>{
   for(let i=0;i<n;i++){
     const a=sown()*TAU,d=.45+reach*Math.sqrt(sown()),k=sown();
     if(k<.4)grow('fern',x+d*cos(a),z+d*sin(a),1.05+.75*sown());
     else if(k<.72)grow('sorrel',x+d*cos(a),z+d*sin(a),1+.7*sown());
     else grow('fern',x+d*cos(a),z+d*sin(a),1.7+1.1*sown())
   }
 };
 function shade(x,z){if(Math.abs(x-12)<150&&z>38)lush(x,z,1.7,2+Math.floor(3*sown()))}
 for(let k=0;k<210;k++){
   const s=k%2?1:-1,z=30.5+53*sown(),w=z<56?3.6:3+1.13*cos(z*.386),x=12+s*(w+.2+4.6*sown()**2),q=sown();
   if(q<.42)grow('weed',x,z,2.3+1.5*sown());
   else if(q<.7)grow('sorrel',x,z,5+4*sown());
   else if(q<.9)grow('fern',x,z,.9+.5*sown());
   else grow('fern',x,z,1.5+.8*sown())
 }
 for(const [a,b,w,d] of huts)for(let i=0;i<13;i++){
   const side=sown()<.5?-1:1,along=sown()<.6;
   const x=a+(along?(sown()*2-1)*(w+1):side*(w+.75+.9*sown())),z=b+(along?-(d+.85+.9*sown()):(sown()*2-1)*(d+.6));
   lush(x,z,.5,1)
 }
 for(const [a,b,rad] of homes)for(let i=0;i<5;i++){
   const t=sown()*TAU,d=rad+.45+1.3*sown();
   lush(a+d*cos(t),b+d*sin(t),.6,1+Math.floor(2*sown()))
 }
 for(let k=0;k<170;k++){
   const x=-120+250*sown(),z=shore(x)-6.5-11*sown(),q=sown();
   if(Math.abs(x-12)<9)continue;
   if(q<.6)for(let i=0;i<3;i++)grow('sorrel',x+1.1*(sown()-.5),z+1.1*(sown()-.5),6+5*sown(),1.05);
   else grow('weed',x,z,2.4+1.8*sown(),.96)
 }
 function finish(bark){
   undergrowth(group,m,clock,places);
   const swaying=surface=>{
     const mat=surface.clone();
     mat.onBeforeCompile=s=>{
       s.uniforms.breeze=clock;
       s.vertexShader='uniform float breeze;\n'+sway+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
         transformed+=palmSway(position,breeze);`)
     };
     return mat
   };
   const leaning=swaying(bark),column=swaying(m.palm);
   const frondLeaf=translucent(leafMaterial(m,clock,false,m.tex.frond,m.tex.frondform),{pass:.8,tint:[1.3,1.2,.46],sheen:.34,gloss:26,rim:.05});
   const none=new T.BufferGeometry();
   none.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));none.setDrawRange(0,0);
   for(const {timber,skin,far,matter,thin} of palms.values()){
     const trunk=skin.put(group,column),extras=timber.put(group,leaning),fronds=matter.put(group,frondLeaf);
     for(const o of [trunk,extras,fronds])o.geometry.computeBoundingBox();
     levels(trunk,trunk.geometry.boundingBox,[[73,far.build()]]);
     levels(extras,extras.geometry.boundingBox,[[73,none]]);
     levels(fronds,fronds.geometry.boundingBox,[[58,thin.build()]])
   }
 }
 return {palm,trunk,cluster,finish,shade}
}

