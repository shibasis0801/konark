import * as T from 'three';
import bytes from './palm.bin';
import {Batch,mesh,TAU,sin,cos,clamp} from './geometry.js';
import {actorMaterial} from './cast.js';

export function hand(palm,brass,m){
 const header=new DataView(bytes.buffer,bytes.byteOffset);
 const n=header.getUint32(0,true),f=header.getUint32(4,true);
 const coords=new Int16Array(bytes.buffer,bytes.byteOffset+8,n*3);
 const tex=new Uint16Array(bytes.buffer,bytes.byteOffset+8+6*n,n*2);
 const indices=new Uint16Array(bytes.buffer,bytes.byteOffset+8+10*n,f*3);
 const colors=new Float32Array(n*3);
 const skin=new T.BufferGeometry();
 skin.setAttribute('position',new T.BufferAttribute(Float32Array.from(coords,k=>k/32000),3));
 skin.setAttribute('uv',new T.BufferAttribute(Float32Array.from(tex,(k,i)=>i%2?k/65535:64+.5*k/65535),2));
 for(let k=0;k<n;k++){
    const r=Math.hypot(coords[k*3],coords[k*3+2])/32000;
    const shade=.57+.61*clamp((r-.039)/.053);
    colors.set([shade,shade,shade],k*3)
 }
 skin.setAttribute('color',new T.BufferAttribute(colors,3));
 skin.setIndex(new T.BufferAttribute(indices,1));skin.computeVertexNormals();
 // UV seams on the back of the wrist share a continuous tangent plane.
 const vertices=new Map(),norm=skin.attributes.normal;
 for(let i=0;i<n;i++){
   const key=coords[i*3]+65536*(coords[i*3+1]+65536*coords[i*3+2]);
   if(!vertices.has(key))vertices.set(key,[]);
   vertices.get(key).push(i)
 }
 const v=new T.Vector3(),t=new T.Vector3();
 for(const row of vertices.values())if(row.length>1){
   v.setScalar(0);
   for(const i of row)v.add(t.fromBufferAttribute(norm,i));
   v.normalize();
   for(const i of row)norm.setXYZ(i,v.x,v.y,v.z)
 }
 mesh(palm,skin,actorMaterial(m),false,false);
 const cord=new Batch();
 for(let k=0;k<5;k++){
   const ring=new T.TorusGeometry(.0323+.0004*sin(k*2.4),.00148,8,56);
   cord.add(ring,.092+.0027*k,-.051-.0012*k,.065+.00184*k,1.09,.789,1,k%2?0xe4b45e:0x922711,[.329,.959,.097,'YXZ'],false);
   ring.dispose()
 }
 cord.put(palm,brass,false,false)
}
