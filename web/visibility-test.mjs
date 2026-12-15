import assert from 'node:assert/strict';
import * as T from 'three';
import {clipBatch,visibleBatches} from './src/visibility.js';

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
const choose=visibleBatches(world,eye);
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
console.log('Camera cuts, mirror, shadow, colours, stone IDs and moving instance trails passed.');
