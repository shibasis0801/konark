import * as T from 'three';
import bytes from './palm.bin';
import {Batch,mesh,TAU,sin,cos,clamp} from './geometry.js';
import {actorMaterial} from './cast.js';

export function hand(palm,brass,m,clock={value:0},glow={value:1}){
 const header=new DataView(bytes.buffer,bytes.byteOffset);
 const n=header.getUint32(0,true),f=header.getUint32(4,true);
 const coords=new Int16Array(bytes.buffer,bytes.byteOffset+8,n*3);
 const tex=new Uint16Array(bytes.buffer,bytes.byteOffset+8+6*n,n*2);
 const indices=new Uint16Array(bytes.buffer,bytes.byteOffset+8+10*n,f*3);
 const colors=new Float32Array(n*3);
 const skin=new T.BufferGeometry();
 skin.setAttribute('position',new T.BufferAttribute(Float32Array.from(coords,k=>k/32000),3));
 skin.setAttribute('uv',new T.BufferAttribute(Float32Array.from(tex,(k,i)=>i%2?k/65535:64+k/(3*65535)),2));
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
 // Dedicated first-person hand dermal shader: skin micro-pores, natural dual-lobe
 // sebum sheen, warm lamp radiance on palm and backlit ruby-amber SSS through thin fingers.
 // Note: actorMaterial(m) returns a fresh Material with portrait() onBeforeCompile;
 // never call .clone() on it because Three.js Material.clone() drops onBeforeCompile!
 const handMat=actorMaterial(m);
 // This mesh contains skin only. Fold away cloth, eyes and hair at link time.
 handMat.defines.SKIN_ONLY=1;
 const prevCompile=handMat.onBeforeCompile,prevKey=handMat.customProgramCacheKey();
 handMat.customProgramCacheKey=()=>prevKey+'-hand-sss';
 handMat.onBeforeCompile=function(s,r){
   prevCompile.call(this,s,r);
   s.uniforms.handTime=clock;
   s.uniforms.handGlow=glow;
   s.uniforms.poreMap={value:m.tex.skinform};
   s.vertexShader='varying vec3 handLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     handLocal=position;
   `);
   s.fragmentShader='varying vec3 handLocal; uniform float handTime,handGlow; uniform sampler2D poreMap;\n'+s.fragmentShader
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 pTap=texture2D(poreMap,handLocal.xz*34.+handLocal.y*19.).xy-.5;
     normal=normalize(normal+vec3(pTap*.11,0.));
   `).replace('#include <opaque_fragment>',`
     if(handGlow>.01){
       vec3 toWick=vec3(.006,.042,.008)-handLocal;
       float d2=dot(toWick,toWick);
       float flick=.93+.07*sin(handTime*10.4)+.04*cos(handTime*18.1);
       // Backlit ruby-amber subsurface transmission through thin finger edges & fingertips
       float ndvH=clamp(dot(normalize(vViewPosition),normal),0.,1.);
       float rimThin=pow(1.-ndvH,2.3)*smoothstep(.04,.11,length(handLocal.xz));
       float atten=1./(.012+d2*22.);
       outgoingLight+=handGlow*flick*atten*(vec3(.92,.24,.065)*rimThin*.44+diffuseColor.rgb*vec3(.78,.32,.075)*.26);
     }
     #include <opaque_fragment>
   `)
 };
 mesh(palm,skin,handMat,false,false);
 const cord=new Batch();
 for(let k=0;k<5;k++){
   const ring=new T.TorusGeometry(.0323+.0004*sin(k*2.4),.00148,8,56);
   cord.add(ring,.092+.0027*k,-.051-.0012*k,.065+.00184*k,1.09,.789,1,k%2?0xe4b45e:0x922711,[.329,.959,.097,'YXZ'],false);
   ring.dispose()
 }
 cord.put(palm,brass,false,false)
}
