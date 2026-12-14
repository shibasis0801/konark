// Reduce the scanned plants to three levels of detail and pack them for the game.
//   node scan/flora.mjs [review/flora]
// Reads the Poly Haven glTF files and the atlas.json that scan/flora.py
// writes. Writes src/flora.bin and src/flora.json.
import {MeshoptSimplifier as engine} from 'meshoptimizer';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
const root=process.argv[2]||'review/flora';
const atlas=JSON.parse(read(root+'/atlas.json','utf8'));
await engine.ready;
// [plant, most triangles kept in the near model, variants to leave out]
const plants=[['fern_02',2400,[]],['anthurium_botany_01',2600,[]],['calathea_orbifolia_01',2200,[]],['weed_plant_02',1100,[]],['shrub_sorrel_01',700,['k','g','h','i','j']]];
function load(name){
 const g=JSON.parse(read(`${root}/${name}/${name}_1k.gltf`,'utf8'));
 const bin=read(`${root}/${name}/${g.buffers[0].uri}`);
 const view=(i,n)=>{
   const a=g.accessors[i],v=g.bufferViews[a.bufferView],T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
   if(!T||v.byteStride&&v.byteStride!==n*T.BYTES_PER_ELEMENT)throw Error('Unexpected layout in '+name);
   const start=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0);
   return new T(bin.buffer.slice(start,start+a.count*n*T.BYTES_PER_ELEMENT))
 };
 return g.nodes.filter(n=>n.mesh!==undefined).map(n=>{
   const p=g.meshes[n.mesh].primitives;
   if(p.length!==1)throw Error('Several materials in '+n.name);
   const a=p[0].attributes;
   return {name:n.name.replace(/_LOD0$/,'').split('_').pop(),pos:view(a.POSITION,3),normal:view(a.NORMAL,3),uv:view(a.TEXCOORD_0,2),ids:Uint32Array.from(view(p[0].indices,1))}
 }).sort((a,b)=>a.name<b.name?-1:1)
}
// Collapse edges inside each leaf. A leaf is an open sheet and its outline
// is drawn by the texture, so its border may move a little.
function reduce(mesh,triangles){
 if(mesh.ids.length/3<=triangles*1.04)return mesh.ids;
 let [ids]=engine.simplifyWithAttributes(mesh.ids,mesh.pos,3,mesh.uv,2,[.7,.7],null,3*triangles,.05);
 if(ids.length/3>triangles*1.35)[ids]=engine.simplifyWithAttributes(mesh.ids,mesh.pos,3,mesh.uv,2,[.15,.15],null,3*triangles,.3,['Permissive']);
 return ids
}
const chunks=[],species=[];let offset=0;
const put=array=>{const b=Buffer.from(array.buffer,array.byteOffset,array.byteLength);chunks.push(b);const at=offset;offset+=b.length;if(offset&1){chunks.push(Buffer.alloc(1));offset++}return at};
for(const [name,cap,skip] of plants){
 const [u0,v0,u1,v1]=atlas.cells[name],variants=[];
 for(const mesh of load(name)){
   if(skip.includes(mesh.name))continue;
   const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
   for(let i=0;i<mesh.pos.length;i++){lo[i%3]=Math.min(lo[i%3],mesh.pos[i]);hi[i%3]=Math.max(hi[i%3],mesh.pos[i])}
   let outside=0;
   for(const t of mesh.uv)if(t<-.002||t>1.002)outside++;
   if(outside)throw Error(name+' has texture coordinates outside its own square');
   const near=Math.min(cap,mesh.ids.length/3),tiers=[];
   for(const triangles of [near,Math.max(90,Math.round(near*.38)),Math.max(36,Math.round(near*.12))]){
     const ids=reduce(mesh,triangles),remap=new Map(),order=[];
     const index=Uint16Array.from(ids,i=>{if(!remap.has(i)){remap.set(i,order.length);order.push(i)}return remap.get(i)});
     if(order.length>65535)throw Error('Too many vertices in '+name);
     const pos=new Uint16Array(order.length*3),uv=new Uint16Array(order.length*2),normal=new Int8Array(order.length*3);
     order.forEach((i,k)=>{
       for(let j=0;j<3;j++){
         pos[3*k+j]=Math.round(65535*(mesh.pos[3*i+j]-lo[j])/Math.max(1e-6,hi[j]-lo[j]));
         normal[3*k+j]=Math.round(127*mesh.normal[3*i+j])
       }
       // glTF counts v downward from the top of the image. The game counts up.
       uv[2*k]=Math.round(65535*(u0+(u1-u0)*mesh.uv[2*i]));
       uv[2*k+1]=Math.round(65535*(v1-(v1-v0)*mesh.uv[2*i+1]))
     });
     tiers.push([order.length,index.length,put(pos),put(uv),put(normal),put(index)])
   }
   variants.push({name:mesh.name,lo:lo.map(n=>+n.toFixed(4)),hi:hi.map(n=>+n.toFixed(4)),tiers});
   console.log(name.padEnd(22),mesh.name,'source',String(mesh.ids.length/3).padStart(6),'kept',tiers.map(t=>t[1]/3).join(' / '),'size',(hi[0]-lo[0]).toFixed(2),(hi[1]-lo[1]).toFixed(2),(hi[2]-lo[2]).toFixed(2))
 }
 species.push({name:name.replace(/_0\d$|_botany_01|_orbifolia_01|_plant_02|shrub_/g,''),variants})
}
write('src/flora.bin',Buffer.concat(chunks));
write('src/flora.json',JSON.stringify({species,leaves:atlas.leaves}));
console.log('Packed',species.map(s=>s.name+' '+s.variants.length).join(', '),'in',offset,'bytes')
