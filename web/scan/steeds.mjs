// Distant chariot horses use the same carved vertices, photo coordinates and
// shading normals. Store just alternate triangle lists, in pose order.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptSimplifier as engine} from 'meshoptimizer';
import assert from 'node:assert/strict';
await engine.ready;
const b=readFileSync('src/horses.bin'),out=[];
let offset=0;
for(let sign=0;sign<2;sign++){
 const n=b.readUInt32LE(offset),count=b.readUInt32LE(offset+4);offset+=8;
 const pos=Float32Array.from(new Int16Array(b.buffer,b.byteOffset+offset,3*n),p=>p/5000);
 offset+=n*6;
 const ids=new Uint16Array(b.buffer,b.byteOffset+offset,count);offset+=count*2;
 for(const [target,tolerance] of [[9850,.0024],[1870,.009]]){
   const [list,error]=engine.simplify(ids,pos,3,target*3,tolerance);
   assert(list.length>0&&list.length<count&&list.length%3===0&&list.every(x=>x<n));
   const data=Buffer.alloc(4+list.length*2);data.writeUInt32LE(list.length);
   for(let i=0;i<list.length;i++)data.writeUInt16LE(list[i],4+i*2);
   console.log('Horse',sign+1,list.length/3,'triangles, estimated deviation in mm',Math.round(error*engine.getScale(pos,3)*1000));
   out.push(data)
 }
}
assert.equal(offset,b.length);
writeFileSync('src/steeds.bin',Buffer.concat(out));
