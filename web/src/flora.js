import * as T from 'three';
import packed from './flora.bin';
import meta from './flora.json';
import {levels} from './detail.js';
import {translucent,sway} from './thin.js';

// Leaves photographed for Poly Haven's plant scans, packed into one atlas by
// scan/flora.py. One material shades the scanned plants and every leaf card
// of the coast. The vertex colour is a tint: white leaves the photograph as
// it is.
export const leaves=meta.leaves;
// Texture corners for a leaf card shaped as a kite: stem, one side, tip and
// the other side. The slot leaves a margin round its leaf for the corners.
export const kite=([u0,v0,u1,v1],widest=.42)=>{const c=(u0+u1)/2,m=v0+(v1-v0)*widest;return [c,v0,u0,m,c,v1,u1,m]};
// A strap or leaflet in two pieces: the base edge, the widest part, the tip.
export const strap=([u0,v0,u1,v1],widest=.4)=>{const c=(u0+u1)/2,m=v0+(v1-v0)*widest;return [[u0,v0,u1,v0,u1,m,u0,m],[u0,m,u1,m,c,v1,c,v1]]};
export function leafMaterial(m,clock,merged=false,map=m.tex.flora,form=m.tex.floraform){
 const mat=new T.MeshLambertMaterial({map,normalMap:form,normalScale:new T.Vector2(.75,.75),alphaTest:.38,side:T.DoubleSide,vertexColors:true});
 mat.onBeforeCompile=s=>{
   s.uniforms.breeze=clock;
   s.vertexShader='uniform float breeze;\n'+(merged?'attribute vec4 root;\n':sway)+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    ${merged?`
    // root: where the plant stands, how far up it this vertex is, and a phase.
    float gust=sin(breeze*.72+root.x*.31+root.y*.217),lift=root.z*root.z;
    transformed.x+=lift*(gust*.045+.016*cos(breeze*1.8+root.w+position.y*5.));
    transformed.z+=lift*.02*sin(breeze*1.31+root.w*1.7+position.x*2.6);
    `:`
    #ifdef USE_INSTANCING
    vec2 origin=instanceMatrix[3].xz;
    float gust=sin(breeze*.72+origin.x*.31+origin.y*.217);
    transformed.x+=position.y*(gust*.056+.019*cos(breeze*1.8+origin.y+position.x*3.21));
    #else
    transformed+=palmSway(position,breeze)+leafFlutter(position,breeze);
    #endif
    `}`);
   // Small mip levels average the outline away. Keep distant leaves whole.
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
     diffuseColor.a*=1.+.03*length(vViewPosition);
     #include <alphatest_fragment>`).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.094,.105,.058);
     #include <opaque_fragment>`)
 };
 mat.customProgramCacheKey=()=>'foliage'+(merged?'-rooted':'');
 return mat
}
const bytes=packed.slice().buffer;
function decode(variant,k){
 const cache=variant.decoded??=[];
 if(cache[k])return cache[k];
 const [count,indices,p,u,n,i]=variant.tiers[k];
 const pos=new Uint16Array(bytes,p,3*count),uv=new Uint16Array(bytes,u,2*count);
 return cache[k]={count,pos,uv,normal:new Int8Array(bytes,n,3*count),index:new Uint16Array(bytes,i,indices)}
}
const kinds=Object.fromEntries(meta.species.map(s=>[s.name,s.variants]));
// A scanned plant as geometry for instancing, at its three levels of detail.
// It reaches `reach` from its stem, and stands `tall` times its own height.
export function scanned(kind,pick,reach=1,tall=1){
 const variant=kinds[kind][pick%kinds[kind].length],{lo,hi}=variant;
 const f=reach/Math.max(-lo[0],hi[0],-lo[2],hi[2]);
 return [0,1,2].map(k=>{
   const {count,pos,uv,normal,index}=decode(variant,k),position=new Float32Array(3*count);
   for(let j=0;j<count;j++)for(let q=0;q<3;q++)position[3*j+q]=(lo[q]+pos[3*j+q]*(hi[q]-lo[q])/65535)*f*(q===1?tall:1);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(position,3));
   g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
   g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
   g.setAttribute('color',new T.BufferAttribute(new Uint8Array(3*count).fill(255),3,true));
   g.setIndex(new T.BufferAttribute(index,1));
   return g
 })
}
// One mesh for all the plants of a patch of ground at each level of detail.
function merge(list,k){
 let verts=0,ids=0;
 for(const p of list){const t=p.variant.tiers[k];verts+=t[0];ids+=t[1]}
 const position=new Float32Array(3*verts),normal=new Int8Array(3*verts),uv=new Uint16Array(2*verts),color=new Uint8Array(3*verts),root=new Float32Array(4*verts);
 const index=verts>65535?new Uint32Array(ids):new Uint16Array(ids);
 let a=0,b=0;
 for(const p of list){
   const {count,pos,uv:tex,normal:nor,index:tri}=decode(p.variant,k),{lo,hi}=p.variant;
   const c=Math.cos(p.turn),s=Math.sin(p.turn),sx=(hi[0]-lo[0])/65535,sy=(hi[1]-lo[1])/65535,sz=(hi[2]-lo[2])/65535,tall=Math.max(.05,hi[1]);
   for(let j=0;j<count;j++){
     const x=(lo[0]+pos[3*j]*sx)*p.size,y=(lo[1]+pos[3*j+1]*sy)*p.size,z=(lo[2]+pos[3*j+2]*sz)*p.size,o=a+j;
     position[3*o]=p.x+c*x+s*z;position[3*o+1]=p.y+y;position[3*o+2]=p.z-s*x+c*z;
     const nx=nor[3*j],nz=nor[3*j+2];
     normal[3*o]=c*nx+s*nz;normal[3*o+1]=nor[3*j+1];normal[3*o+2]=-s*nx+c*nz;
     uv[2*o]=tex[2*j];uv[2*o+1]=tex[2*j+1];
     for(let q=0;q<3;q++)color[3*o+q]=Math.min(255,255*p.tint[q]);
     root[4*o]=p.x;root[4*o+1]=p.z;root[4*o+2]=Math.min(1.4,y/(tall*p.size))*Math.min(1.2,tall*p.size*2.2);root[4*o+3]=p.turn*3
   }
   for(let j=0;j<tri.length;j++)index[b+j]=a+tri[j];
   a+=count;b+=tri.length
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(position,3));
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
 g.setAttribute('color',new T.BufferAttribute(color,3,true));
 g.setAttribute('root',new T.BufferAttribute(root,4));
 g.setIndex(new T.BufferAttribute(index,1));
 return g
}
// places: {kind,x,y,z,turn,size,tint,pick}. pick in 0..1 chooses the variant.
export function undergrowth(group,m,clock,places){
 const mat=translucent(leafMaterial(m,clock,true),{pass:.7,tint:[1.3,1.22,.5],sheen:.2,gloss:26,rim:.04});
 const cells=new Map(),none=new T.BufferGeometry();
 none.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));none.setDrawRange(0,0);
 for(const p of places){
   const options=kinds[p.kind];
   p.variant=options[Math.min(options.length-1,Math.floor(p.pick*options.length))];
   const id=Math.floor(p.x/18)+4096*Math.floor(p.z/18);
   if(!cells.has(id))cells.set(id,[]);
   cells.get(id).push(p)
 }
 let triangles=0;
 for(const list of cells.values()){
   const tiers=[0,1,2].map(k=>merge(list,k));
   tiers[0].computeBoundingBox();
   const box=tiers[0].boundingBox.expandByScalar(.12),sphere=box.getBoundingSphere(new T.Sphere());
   for(const g of [...tiers,none]){g.boundingBox=box;g.boundingSphere=sphere}
   const o=new T.Mesh(tiers[0],mat);
   o.castShadow=o.receiveShadow=true;
   levels(o,box,[[11,tiers[1]],[30,tiers[2]],[92,none]]);
   group.add(o);triangles+=tiers[0].index.count/3
 }
 return {cells:cells.size,plants:places.length,triangles}
}
