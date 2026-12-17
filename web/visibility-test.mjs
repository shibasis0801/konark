import assert from 'node:assert/strict';
import * as T from 'three';
import {clipBatch,visibleBatches} from './src/visibility.js';

import {readFile} from 'node:fs/promises';
import {shoal} from './src/shoal.js';

function exercise(allocate){
const world=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.1,200),mirror=eye.clone();
const shape=new T.BoxGeometry(.4,.4,.4);
const mesh=clipBatch(new T.InstancedMesh(shape,new T.MeshBasicMaterial(),4));
const phase=new T.InstancedBufferAttribute(new Float32Array(4),1);
const prior=new T.InstancedBufferAttribute(new Float32Array(64),16);
shape.setAttribute('phase',phase);
shape.setAttribute('instanceOld',prior);
const m=new T.Matrix4();
function move(depths){
 mesh.count=depths.length;
 mesh.userData.stones=depths.map((_,i)=>i+11);
 for(const [i,z] of depths.entries()){
   mesh.setMatrixAt(i,m.makeTranslation(0,0,z));
   prior.array.set(m.makeTranslation(0,0,z-1).elements,i*16);
   mesh.setColorAt(i,new T.Color((i+1)/8,0,0));
   phase.setX(i,i+1)
 }
 mesh.instanceMatrix.needsUpdate=phase.needsUpdate=prior.needsUpdate=mesh.instanceColor.needsUpdate=true;
 mesh.computeBoundingSphere()
}
move([5,-5,10,-10]);
world.add(mesh);
const choose=visibleBatches(world,eye,allocate);
const check=(expected,depths)=>{
 world.updateMatrixWorld();eye.updateMatrixWorld();choose();
 const count=depths.length;
 assert.equal(mesh.count,count);
 mesh.onBeforeRender(null,world,mirror);
 assert.equal(mesh.count,count,'mirror lost a shadow caster');
 mesh.onAfterRender(null,world,mirror);
 mesh.onBeforeRender(null,world,eye);
 assert.equal(mesh.count,expected.length);
 for(let i=0;i<mesh.count;i++)assert.equal(phase.getX(i),expected[i]);
 mesh.onAfterRender(null,world,eye);
 assert.equal(mesh.count,count,'shadow pass lost an instance');
 const seen=new Set();
 for(let i=0;i<count;i++){
   const id=phase.getX(i);
   mesh.getMatrixAt(i,m);
   assert.equal(m.elements[14],depths[id-1]);
   assert.equal(prior.array[16*i+14],depths[id-1]-1);
   assert.equal(mesh.instanceColor.getX(i)*8,id);
   assert.equal(mesh.userData.stones[i],id+10);
   seen.add(id)
 }
 assert.equal(seen.size,count)
};
const first=[5,-5,10,-10];
check([2,4],first);
const version=mesh.instanceMatrix.version;
check([2,4],first);
assert.equal(mesh.instanceMatrix.version,version,'static camera uploaded a new matrix buffer');
eye.rotation.y=Math.PI;
check([1,3],first);
eye.position.x=30;
check([],first);
eye.position.x=0;eye.rotation.y=0;
check([2,4],first);
mesh.position.z=-20;check([1,2,3,4],first);
mesh.position.z=0;
move([-4,7,-9]);check([1,3],[-4,7,-9]);
move([7]);check([1],[7]); // one instance relies on the renderer's own culling
move([6,-8]);check([2],[6,-8]);
}

exercise(null);
assert.equal(await shoal(new Uint8Array()),null);
const allocate=await shoal(await readFile(new URL('./src/shoal.wasm',import.meta.url)));
assert.ok(allocate);
exercise(allocate);
assert.equal(allocate(4097),null);

// Odd-sized SIMD tails, nonuniform scales, freely rotating eye and moving batches.
const view=new T.PerspectiveCamera(68,1.75,.07,240);
const clip=new T.Matrix4(),m=new T.Matrix4(),rotation=new T.Quaternion();
const frustum=new T.Frustum(),ball=new T.Sphere(new T.Vector3(.7,-1,.45),2);
const seed=T.MathUtils.seededRandom;
seed(8038);
let total=0;
for(const n of [3,15,84,117,991,4096]){
 const b=allocate(n),data=new Float32Array(16*n),spheres=[];
 for(let i=0;i<n;i++){
   rotation.setFromEuler(new T.Euler(seed(),seed(),seed()));
   m.compose(new T.Vector3(seed()*270-135,seed()*120-60,seed()*270-135),rotation,
     new T.Vector3(.7+seed(),.4+seed(),.5+seed())).toArray(data,i*16);
   const s=ball.clone().applyMatrix4(m.fromArray(data,i*16));
   s.radius+=.32;spheres.push(s)
 }
 b.place(data,n,ball,.32,true);
 let order=Array.from({length:n},(_,i)=>i);
 for(let j=0;j<70;j++){
   view.rotation.y=j*.157;view.position.set(j-20,j*.11,Math.sin(j)*9);
   view.updateMatrixWorld();
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
   const status=b.select(frustum,n),count=status&65535;
   if(status&65536)order=Array.from(b.order.subarray(0,n));
   assert.equal(b.select(frustum,n),count);
   assert.equal(new Set(order).size,n);
   for(let i=0;i<n;i++){
     const s=spheres[order[i]];
     if(i<count){
       assert.ok(!i||order[i]>order[i-1]);
       for(const p of frustum.planes)assert.ok(p.distanceToPoint(s.center)>=-s.radius-.0012)
     }else assert.ok(!frustum.intersectsSphere(s),'a visible instance was clipped');
     total++
   }
 }
}
console.log(total,'instance checks, JS and SIMD, mirrors, shadows, colours, IDs and moving trails passed.');
