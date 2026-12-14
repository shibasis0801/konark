// Build a compact, UV-preserving mesh from Oliver Harries' CC0 Food Lime 01.
// Original asset at https://polyhaven.com/a/food_lime_01
import {MeshoptSimplifier as engine} from 'meshoptimizer';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const model=JSON.parse(readFileSync('review/fruit/lime.gltf'));
const data=readFileSync('review/fruit/lime.bin');
assert.equal(createHash('md5').update(data).digest('hex'),'6f5d8d5d07cc03d1a59b29bf3d85e977');
function attr(i,C){
 const section=model.bufferViews[model.accessors[i].bufferView];
 return new C(data.buffer,data.byteOffset+section.byteOffset,section.byteLength/C.BYTES_PER_ELEMENT)
}
const positions=attr(0,Float32Array),normals=attr(1,Float32Array),uv=attr(2,Float32Array);
const ids=new Uint32Array(attr(3,Uint16Array));
await engine.ready;
const [indices,error]=engine.simplifyWithAttributes(ids,positions,3,uv,2,[.55,.55],null,3*382,.12);
const packed=[],map=new Map();
const compressed=Uint16Array.from(indices,i=>{
 if(map.has(i))return map.get(i);
 map.set(i,map.size);
 for(let j=0;j<3;j++)packed.push(Math.round(30000*(positions[3*i+j]-(j===1?.03786:0))));
 for(let j=0;j<3;j++)packed.push(Math.round(32000*normals[3*i+j]));
 packed.push(Math.round(32000*uv[2*i]),Math.round(32000*(1-uv[2*i+1])));
 return map.get(i)
});
assert.ok(map.size<65535 && Math.max(...packed)<32768 && Math.min(...packed)>-32768);
const buf=Buffer.concat([Buffer.from(new Uint32Array([map.size]).buffer),Buffer.from(new Int16Array(packed).buffer),Buffer.from(compressed.buffer)]);
writeFileSync('src/citrus.bin',buf);
console.log('Citrus',map.size,indices.length/3,'triangles',buf.length,'bytes',error);
