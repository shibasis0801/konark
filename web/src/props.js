import * as T from 'three';
import packed from './props.bin';
import shapes from './props.json';
import trade from './trade.bin';
import goods from './trade.json';
import {levels} from './detail.js';

// Rocks, driftwood and market goods photographed and measured for Poly
// Haven, packed by scan/props.py and scan/props.mjs. Each keeps the colour,
// relief and roughness of its own scan. One material draws them all.
const store=packed.slice().buffer,imports=trade.slice().buffer;
for(const list of Object.values(goods))for(const s of list)s.craft=true;
function decode(shape,k){
 const bytes=shape.craft?imports:store;
 const cache=shape.decoded??=[];
 if(cache[k])return cache[k];
 const [count,indices,p,u,n,i]=shape.tiers[k];
 return cache[k]={count,pos:new Uint16Array(bytes,p,3*count),uv:new Uint16Array(bytes,u,2*count),normal:new Int8Array(bytes,n,3*count),index:new Uint16Array(bytes,i,indices)}
}
// pick in 0..1 chooses among the shapes that were scanned for a kind.
export const shapeOf=(kind,pick=0)=>{const list=shapes[kind]||goods[kind];return list[Math.min(list.length-1,Math.floor(pick*list.length))]};
// Width, height and depth of a shape as it was scanned, in metres.
export const extent=s=>[s.hi[0]-s.lo[0],s.hi[1]-s.lo[1],s.hi[2]-s.lo[2]];
export function scanned(m){
 const t=m.tex;
 // The third map holds shade in red, roughness in green and metal in blue,
 // which are the channels each of these three readers takes.
 return m.scanned??=new T.MeshStandardMaterial({map:t.props,normalMap:t.propsform,aoMap:t.propsarm,roughnessMap:t.propsarm,metalnessMap:t.propsarm,
   metalness:1,roughness:1,vertexColors:true,side:T.DoubleSide})
}
// One mesh for all the things of a patch of ground at each level of detail.
function merge(list,k){
 let verts=0,ids=0;
 for(const p of list){const t=p.shape.tiers[k];verts+=t[0];ids+=t[1]}
 const position=new Float32Array(3*verts),normal=new Int8Array(3*verts),uv=new Uint16Array(2*verts),color=new Uint8Array(3*verts);
 const index=verts>65535?new Uint32Array(ids):new Uint16Array(ids);
 let a=0,b=0;
 for(const p of list){
   const {count,pos,uv:tex,normal:nor,index:tri}=decode(p.shape,k),{lo,hi}=p.shape,[sx,sy,sz]=p.scale;
   const fx=(hi[0]-lo[0])/65535*sx,fy=(hi[1]-lo[1])/65535*sy,fz=(hi[2]-lo[2])/65535*sz,[m0,m1,m2,m3,m4,m5,m6,m7,m8]=p.frame;
   for(let j=0;j<count;j++){
     const x=lo[0]*sx+pos[3*j]*fx,y=lo[1]*sy+pos[3*j+1]*fy,z=lo[2]*sz+pos[3*j+2]*fz,o=a+j;
     position[3*o]=p.x+m0*x+m1*y+m2*z;position[3*o+1]=p.y+m3*x+m4*y+m5*z;position[3*o+2]=p.z+m6*x+m7*y+m8*z;
     // A thing made wider or flatter keeps its faces square to their slopes.
     const nx=nor[3*j]/sx,ny=nor[3*j+1]/sy,nz=nor[3*j+2]/sz;
     const X=m0*nx+m1*ny+m2*nz,Y=m3*nx+m4*ny+m5*nz,Z=m6*nx+m7*ny+m8*nz,f=127/Math.max(1e-6,Math.hypot(X,Y,Z));
     normal[3*o]=X*f;normal[3*o+1]=Y*f;normal[3*o+2]=Z*f;
     uv[2*o]=tex[2*j];uv[2*o+1]=tex[2*j+1];
     for(let q=0;q<3;q++)color[3*o+q]=Math.min(255,255*p.tint[q])
   }
   for(let j=0;j<tri.length;j++)index[b+j]=a+tri[j];
   a+=count;b+=tri.length
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(position,3));
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
 g.setAttribute('color',new T.BufferAttribute(color,3,true));
 g.setIndex(new T.BufferAttribute(index,1));
 return g
}
// places: {kind,pick,x,y,z,turn,lean,roll,size,span,squash,sink,tint}.
//   turn, lean, roll  about the vertical, then nodding forward, then to one side
//   size              times the size it was scanned at
//   span              or: its longest side, in metres
//   squash            [x,y,z], to make one copy differ from the next
//   sink              how far below y it is set into the ground
// near, mid and far are the distances at which a patch takes its second and
// third models and at which it is no longer drawn. Without far it is always
// drawn, and the water mirrors it.
export function craft(m){
 const t=m.tex;
 return m.craft??=new T.MeshStandardMaterial({map:t.trade,normalMap:t.tradeform,aoMap:t.tradearm,
    roughnessMap:t.tradearm,metalnessMap:t.tradearm,roughness:1,metalness:.89,
    vertexColors:true,side:T.DoubleSide})
}
export function strew(group,m,places,{near=9,mid=26,far=80,cell=9,shadow=true,material}={}){
 const mat=material??(goods[places[0]?.kind]?craft(m):scanned(m)),cells=new Map(),none=new T.BufferGeometry();
 if(places.some(p=>!!goods[p.kind]!==!!goods[places[0].kind]))throw Error('Mixed texture atlases');
 none.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));none.setDrawRange(0,0);
 for(const p of places){
   p.shape=shapeOf(p.kind,p.pick??0);
   const s=p.span?p.span/Math.max(...extent(p.shape)):p.size??1,q=p.squash??[1,1,1];
   p.scale=[s*q[0],s*q[1],s*q[2]];p.tint??=[1,1,1];p.y-=p.sink??0;
   const cy=Math.cos(p.turn??0),sy=Math.sin(p.turn??0),cx=Math.cos(p.lean??0),sx=Math.sin(p.lean??0),cz=Math.cos(p.roll??0),sz=Math.sin(p.roll??0);
   // Rows of the rotation: about z, then about x, then about the vertical.
   p.frame=[cy*cz+sy*sx*sz,sy*sx*cz-cy*sz,sy*cx, cx*sz,cx*cz,-sx, cy*sx*sz-sy*cz,sy*sz+cy*sx*cz,cy*cx];
   const id=cell?Math.floor(p.x/cell)+4096*Math.floor(p.z/cell):0;
   if(!cells.has(id))cells.set(id,[]);
   cells.get(id).push(p)
 }
 let triangles=0;
 for(const list of cells.values()){
   const tiers=[0,1,2].map(k=>merge(list,k));
   tiers[0].computeBoundingBox();
   const box=tiers[0].boundingBox.expandByScalar(.02),sphere=box.getBoundingSphere(new T.Sphere());
   for(const g of [...tiers,none]){g.boundingBox=box;g.boundingSphere=sphere}
   const o=new T.Mesh(tiers[0],mat);
   o.castShadow=shadow;o.receiveShadow=true;
   levels(o,box,far?[[near,tiers[1]],[mid,tiers[2]],[far,none]]:[[near,tiers[1]],[mid,tiers[2]]]);
   group.add(o);triangles+=tiers[0].index.count/3
 }
 return {cells:cells.size,things:places.length,triangles}
}
