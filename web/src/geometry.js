import * as T from 'three';
import {lightLevel} from './firelight.js';
import {lithic} from './lithic.js';

export const PI = Math.PI, TAU = Math.PI*2, sin = Math.sin, cos = Math.cos;
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const at=(parent,x=0,y=0,z=0,turn=0)=>{let g=new T.Group();g.position.set(x,y,z);g.rotation.y=turn;parent.add(g);return g};
export const mix=(a,b,t)=>a+(b-a)*t;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function dice(seed) {return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export const col=(c,f=1)=>new T.Color(c).multiplyScalar(f);
const plain=new T.BoxGeometry(1,1,1);
const spheres={}, cylinders={};
const mat=new T.Matrix4(), quat=new T.Quaternion(), euler=new T.Euler();
const axis=v(0,1,0), scale=v(), p=v(), n=v(), nm=new T.Matrix3(), tintColor=new T.Color();
const colorCache=new Map();
function tint(c){
 if(c?.isColor)return c;
 if(!colorCache.has(c))colorCache.set(c,new T.Color(c));
 return colorCache.get(c)
}
export function mesh(parent,geo,material,cast=true,receive=true){
 const m=new T.Mesh(geo,material);
 m.castShadow=cast;m.receiveShadow=receive;parent.add(m);return m
}
// Bake the small architectural elements into shared vertex buffers.
export class Batch {
 constructor(unit=4) {this.unit=unit;this.size=0;this.buf=new Float32Array(11*4096);this.index=[];this.local=new T.Matrix4();this.offsetU=0;this.offsetV=0}
 frame(x=0,y=0,z=0,r=0,s=1){
   this.local.makeRotationY(r);this.local.scale(scale.setScalar(s));this.local.setPosition(x,y,z);return this
 }
 grow(add){
   if((add+this.size)*11>this.buf.length){const newb=new Float32Array(Math.max(this.buf.length*2,(this.size+add)*11));newb.set(this.buf);this.buf=newb}
 }
 add(geom,x,y,z,sx,sy,sz,c,rot=null,planar=true,us=1,vs=1,useVertexColors=false){
   if(rot?.isQuaternion)quat.copy(rot);
   else if(rot)quat.setFromEuler(euler.set(...rot));
   else quat.identity();
   mat.compose(p.set(x,y,z),quat,scale.set(sx,sy,sz));mat.premultiply(this.local);nm.getNormalMatrix(mat);
   const {position,normal,uv}=geom.attributes, idx=geom.index, color=tint(c);
   this.grow(position.count);
   let start=this.size;
   let grid=geom.panelGrid;
   if(geom.type==='TorusGeometry')grid=[geom.parameters.tubularSegments,geom.parameters.radialSegments];
   if(geom.type==='LatheGeometry')grid=[geom.parameters.points.length-1,geom.parameters.segments,true];
   if(grid)(this.patches??=[]).push([this.index.length,start,...grid]);
   const packed=!position.isInterleavedBufferAttribute&&!normal.isInterleavedBufferAttribute&&
     !position.normalized&&!normal.normalized&&position.itemSize===3&&normal.itemSize===3;
   for(let i=0;i<position.count;i++){
     if(packed){
       p.fromArray(position.array,i*3);
       n.fromArray(normal.array,i*3);
     }else{
       p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
     }
     p.applyMatrix4(mat);n.applyMatrix3(nm).normalize();
     const up=Math.abs(n.y)>.65;
     const u=planar?((Math.abs(n.x)>.69 && !up?p.z:p.x)+this.offsetU)/this.unit:uv.getX(i)*us;
     const w=planar?((up?p.z:p.y)+this.offsetV)/this.unit:uv.getY(i)*vs;
     const paint=useVertexColors&&geom.attributes.color?tintColor.fromBufferAttribute(geom.attributes.color,i).multiply(color):color;
     this.store(p,n,paint,u,w);
   }
   for(let i=0;i<(idx?idx.count:position.count);i++)this.index.push(start+(idx?idx.array[i]:i));
   return this
 }
 store(point,normal,color,u,w){
   let i=this.size++*11, b=this.buf;
   b[i++]=point.x;b[i++]=point.y;b[i++]=point.z;
   b[i++]=normal.x;b[i++]=normal.y;b[i++]=normal.z;
   b[i++]=color.r;b[i++]=color.g;b[i++]=color.b;
   b[i++]=u;b[i]=w;
 }
 box(x,y,z,w,h,d,c,r){return this.add(plain,x,y,z,w,h,d,c,r)}
 egg(x,y,z,w,h,d,c,r=null,segs=8){
   let g=spheres[segs]??=new T.SphereGeometry(1,segs,Math.max(4,Math.floor(segs*.64)));
   return this.add(g,x,y,z,w,h,d,c,r,false,w*2/this.unit,h*2/this.unit);
 }
 cyl(x,y,z,rb,rt,h,c,segs=10,r=null){
   const a=Math.max(rb,rt),b=Math.round(rb/a*100),t=Math.round(rt/a*100),key=segs+'_'+b+'_'+t;
   let g=cylinders[key]??=new T.CylinderGeometry(t/100,b/100,1,segs);
   return this.add(g,x,y,z,a,h,a,c,r,false,TAU*a/this.unit,h/this.unit);
 }
 beam(a,b,r,c,end=r,segs=6){
   const d=v().subVectors(b,a),l=d.length();if(l<.0001)return;
   let q=new T.Quaternion().setFromUnitVectors(axis,d.normalize());
   this.cyl((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,end,l,c,segs,q)
 }
 face(a,b,c,d,color,uvs,shade){
   const A=a.clone().applyMatrix4(this.local), B=b.clone().applyMatrix4(this.local), C=c.clone().applyMatrix4(this.local), D=d.clone().applyMatrix4(this.local);
   let first=this.size;this.grow(4);
   const N=v().subVectors(B,A).cross(v().subVectors(D,A)).normalize(),base=tint(color);
   let uv=uvs||[0,0,A.distanceTo(B)/this.unit,0,A.distanceTo(B)/this.unit,A.distanceTo(D)/this.unit,0,A.distanceTo(D)/this.unit];
   const points=[A,B,C,D];
   for(let j=0;j<4;j++)this.store(points[j],N,shade?tintColor.copy(base).multiplyScalar(shade[j]):base,uv[j*2],uv[j*2+1]);
   this.index.push(first,first+1,first+2,first,first+2,first+3)
 }
 build(){
   const g=new T.BufferGeometry(), buffer=new T.InterleavedBuffer(this.buf.slice(0,this.size*11),11);
   for(const [key,n,i] of [['position',3,0],['normal',3,3],['color',3,6],['uv',2,9]])g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,n,i));
   g.setIndex(this.index);g.computeBoundingSphere();
   this.buf=new Float32Array(0);this.index=[];this.size=0;this.patches=null;
   return g
 }
 put(parent,material,cast=true,receive=true){return mesh(parent,this.build(),material,cast,receive)}
}
// Accumulate the same area-weighted triangle normals as BufferGeometry.
// The grid is packed, so there is no need to create temporary attributes or
// dispatch getX/getY for each of the six corners of every carved cell.
function gridNormals(x,ids){
 const n=new Float32Array(x.length);
 for(let i=0;i<ids.length;i+=3){
   const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3;
   const u=x[c]-x[b],v=x[c+1]-x[b+1],w=x[c+2]-x[b+2];
   const l=x[a]-x[b],m=x[a+1]-x[b+1],r=x[a+2]-x[b+2];
   const dx=v*r-w*m,dy=w*l-u*r,dz=u*m-v*l;
   n[a]+=dx;n[b]+=dx;n[c]+=dx;
   n[a+1]+=dy;n[b+1]+=dy;n[c+1]+=dy;
   n[a+2]+=dz;n[b+2]+=dz;n[c+2]+=dz
 }
 for(let i=0;i<n.length;i+=3){
   const a=n[i],b=n[i+1],c=n[i+2],k=1/(Math.sqrt(a*a+b*b+c*c)||1);
   n[i]=a*k;n[i+1]=b*k;n[i+2]=c*k
 }
 return n
}
export function grid(nx,ny,point){
 const count=(nx+1)*(ny+1),verts=new Float32Array(count*3),uv=new Float32Array(count*2);
 const ids=count>65535?new Uint32Array(nx*ny*6):new Uint16Array(nx*ny*6);
 let k=0,t=0,b=0,colors;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,w=j/ny,[x,y,z,col,tu=u,tw=w]=point(u,w,i,j);
   if(col){colors??=new Float32Array(verts.length);colors[k]=col.r;colors[k+1]=col.g;colors[k+2]=col.b}
   verts[k++]=x;verts[k++]=y;verts[k++]=z;uv[t++]=tu;uv[t++]=tw;
   if(i<nx&&j<ny){
     const a=j*(nx+1)+i,d=a+nx+1;
     ids[b++]=a;ids[b++]=a+1;ids[b++]=d;
     ids[b++]=a+1;ids[b++]=d+1;ids[b++]=d
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(verts,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 if(colors)g.setAttribute('color',new T.BufferAttribute(colors,3));
 g.setIndex(new T.BufferAttribute(ids,1));
 g.setAttribute('normal',new T.BufferAttribute(gridNormals(verts,ids),3));
 g.panelGrid=[nx,ny];return g
}
export async function materials(renderer,assets){
 const loader=new T.TextureLoader(), textures={};
 await Promise.all(Object.entries(assets).map(async ([name,url])=>{
    let t=await loader.loadAsync(url);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min((name==='waternormals'||name==='spectrum')?4:12,renderer.capabilities.getMaxAnisotropy());
    if(name==='skylight'){
      t.flipY=false;t.anisotropy=1;
      t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
      t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter
    }
    if(name==='amber')t.wrapT=T.ClampToEdgeWrapping;
    if(!name.endsWith('form')&&!['skylight','amber','spectrum','waternormals','relief','grooves','patina','zest','sandfine','sanddamp','propsarm','tradearm','skyveil'].includes(name))t.colorSpace=T.SRGBColorSpace;
    textures[name]=t;
 }));
 const phong=(params={})=>new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:7,specular:0x090707,...params});
 const rock=new T.MeshStandardMaterial({map:textures.stone,normalMap:textures.relief,normalScale:new T.Vector2(.49,.49),color:new T.Color(1.14,1.53,2.47),vertexColors:true,roughness:.83,side:T.DoubleSide});
 const material={
   rock, blocks:phong({map:textures.blocks,color:new T.Color(1.5,1.21,1.02)}),
   plain:phong(),wood:new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:textures.timber,normalMap:textures.grooves,normalScale:new T.Vector2(.76,.76),roughness:.66,color:new T.Color(2.23,2.36,2.66)}),
   bark:phong({map:textures.bark,color:new T.Color(2.15,2.31,1.87)}),
   palm:phong({map:textures.palmbark,normalMap:textures.palmbarkform,normalScale:new T.Vector2(1.1,1.1),color:new T.Color(1.18,1.1,.98),side:T.FrontSide}),
   thatch:phong({map:textures.thatch,normalMap:textures.thatchform,normalScale:new T.Vector2(1.2,1.2),color:new T.Color(3.,2.5,1.65),specular:0x151209,shininess:11}),
   rail:new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:textures.timber,normalMap:textures.grooves,normalScale:new T.Vector2(.412,.412),roughness:.77,color:new T.Color(4.16,5.28,6.15)}),
   leaf:phong({specular:0x131509,shininess:5}),
   linen:phong({map:textures.linen,color:new T.Color(1.78,1.38,1.2)}),
   sand:phong({map:textures.beach,color:new T.Color(2.45,2.4,2.3)}),
   tex:textures
 };
 material.wood.onBeforeCompile=s=>{
   s.uniforms.dusk=lightLevel;
   s.vertexShader='varying vec3 lumber;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    lumber=position;`);
   s.fragmentShader='uniform float dusk;varying vec3 lumber;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 wood=texture2D(map,vMapUv*vec2(4.12,6.42)+.32).rgb;
    float salt=texture2D(map,vMapUv*vec2(1.813,1.126)+vec2(.53,.16)).r;
    float weather=smoothstep(.06,.19,salt+wood.r*.31);
    float wet=1.-smoothstep(.08,.48+salt*.85,lumber.y);
    float saltRim=smoothstep(.08,.34,wet)*(1.-smoothstep(.42,.78,wet))*smoothstep(.08,.24,salt);
    vec3 grain=diffuseColor.rgb;
    float val=dot(grain,vec3(.33,.55,.12));
    grain=mix(grain,val*vec3(1.15,1.01,.83),.18+.38*weather);
    diffuseColor.rgb=grain*(.812+1.67*wood.g+.14*weather)*(1.-.54*wet)+vec3(.015,.013,.009)*weather+vec3(.07,.065,.058)*saltRim;
    `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.72-.58*wet+.17*weather-.42*salt+.12*saltRim,.13,.91);`).replace('#include <opaque_fragment>',`
     vec3 p=vec3(abs(lumber.x),lumber.y,lumber.z);
     vec3 a=p-vec3(2.78,2.658,5.86),b=p-vec3(2.167,2.93,-7.69);
     float illumination=(2.38/(dot(a,a)+.44)+1.71/(dot(b,b)+.54));
     outgoingLight+=diffuseColor.rgb*vec3(1.,.36,.093)*illumination*smoothstep(1.2,1.63,dusk);
     #include <opaque_fragment>`)
 };
 lithic(rock,material,'core');lithic(material.blocks,material,'masonry');
 return material
}

