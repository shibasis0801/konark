// Reduce the scanned rocks, driftwood and market goods to three levels of
// detail and pack them for the game.
//   node scan/props.mjs [review/props]
// Reads the Poly Haven glTF files and the atlas.json that scan/props.py
// writes. Writes src/props.bin and src/props.json.
import {MeshoptSimplifier as engine} from 'meshoptimizer';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
const root=process.argv[2]||'review/props';
const atlas=JSON.parse(read(root+'/atlas.json','utf8'));
await engine.ready;
// [name in the game, scan, most triangles kept in the near model, which of the scan's meshes]
// A scan with several meshes gives one shape for each, in the order of their names.
const kinds=atlas.kinds??[
 ['boulder','boulder_01',6000],
 ['trunk','dead_tree_trunk',5000],
 ['stone','namaqualand_stones_01',420],
 ['rock','rock_07',2000],['rock','rock_09',1500],['rock','stone_01',1500],
 ['branch','dry_branches_medium_01',1600],['branch','dead_quiver_branch_01',2000],
 ['hamper','wicker_basket_02',3000,/_base$/],['lid','wicker_basket_02',1500,/_lid$/],
 ['pot','brass_pot_01',2400],['basin','brass_pot_02',2000],['vase','brass_vase_03',1600],
 ['bowl','wooden_bowl_02',1800],['plate','carved_wooden_plate',1400],
 ['conch','lambis_shell',1500],
 ['bananas','bananas',2600,/_bunch$/],['banana','bananas',520,/_[a-d]$/],
 ['pomegranate','food_pomegranate_01',520],['lime','food_lime_01',320],['ginger','food_ginger_01',640],['onion','yellow_onion',400]
];
function load(name){
 const base=atlas.source||root;
 const g=JSON.parse(read(`${base}/${name}/${name}_1k.gltf`,'utf8'));
 const bin=read(`${base}/${name}/${g.buffers[0].uri}`);
 const view=(i,n)=>{
   const a=g.accessors[i],v=g.bufferViews[a.bufferView],T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
   if(!T||v.byteStride&&v.byteStride!==n*T.BYTES_PER_ELEMENT)throw Error('Unexpected layout in '+name);
   const start=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0);
   return new T(bin.buffer.slice(start,start+a.count*n*T.BYTES_PER_ELEMENT))
 };
 // Each mesh is taken where it was modelled. The scan's own arrangement of
 // its pieces side by side is left behind.
 return g.nodes.filter(n=>n.mesh!==undefined&&(!atlas.kinds||kinds.some(([,id,,part])=>id===name&&(!part||part===n.name)))).map(n=>{
   const p=g.meshes[n.mesh].primitives;
   if(p.length!==1)throw Error('Several materials in '+n.name);
   const a=p[0].attributes;
   return weld({name:n.name.replace(/_LOD0$/,''),pos:view(a.POSITION,3),normal:view(a.NORMAL,3),uv:view(a.TEXCOORD_0,2),ids:Uint32Array.from(view(p[0].indices,1))})
 }).sort((a,b)=>a.name<b.name?-1:1)
}
// Some scans store a corner once for every triangle that meets there. Two
// corners that agree in place, direction and photograph become one, or no
// edge between them could ever be collapsed.
function weld(mesh){
 const seen=new Map(),order=[],count=mesh.pos.length/3;
 const key=i=>mesh.pos[3*i]+' '+mesh.pos[3*i+1]+' '+mesh.pos[3*i+2]+' '+mesh.normal[3*i]+' '+mesh.normal[3*i+1]+' '+mesh.normal[3*i+2]+' '+mesh.uv[2*i]+' '+mesh.uv[2*i+1];
 const to=new Uint32Array(count);
 for(let i=0;i<count;i++){
   const k=key(i);
   if(!seen.has(k)){seen.set(k,order.length);order.push(i)}
   to[i]=seen.get(k)
 }
 if(order.length===count)return mesh;
 const take=(source,n)=>{const out=new Float32Array(order.length*n);order.forEach((i,k)=>{for(let j=0;j<n;j++)out[n*k+j]=source[n*i+j]});return out};
 return {name:mesh.name,pos:take(mesh.pos,3),normal:take(mesh.normal,3),uv:take(mesh.uv,2),ids:mesh.ids.map(i=>to[i])}
}
// Collapse edges while the outline, the shading and the photograph stay put.
// A bundle of twigs has no surface to follow: there the smallest loose pieces
// go first, and at the last an edge may be collapsed across a seam.
function reduce(mesh,guide,triangles){
 let ids=mesh.ids;
 if(ids.length/3<=triangles*1.04)return ids;
 for(const [weights,error,flags] of [[[.35,.35,.35,.5,.5],.04,[]],[[.1,.1,.1,.15,.15],.25,['Prune']],[[.05,.05,.05,.08,.08],.7,['Prune','Permissive']]]){
   [ids]=engine.simplifyWithAttributes(mesh.ids,mesh.pos,3,guide,5,weights,null,3*triangles,error,flags);
   if(ids.length/3<=triangles*1.3)break
 }
 return ids
}
const chunks=[],shapes={};let offset=0,near=0,all=0;
const put=array=>{const b=Buffer.from(array.buffer,array.byteOffset,array.byteLength);chunks.push(b);const at=offset;offset+=b.length;if(offset&1){chunks.push(Buffer.alloc(1));offset++}return at};
const loaded={};
for(const [kind,scan,cap,only] of kinds){
 const [u0,v0,u1,v1]=atlas.cells[atlas.kinds?kind:scan];
 for(const mesh of loaded[scan]??=load(scan)){
   if(only&&(typeof only==='string'?mesh.name!==only:!only.test(mesh.name)))continue;
   const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
   for(let i=0;i<mesh.pos.length;i++){lo[i%3]=Math.min(lo[i%3],mesh.pos[i]);hi[i%3]=Math.max(hi[i%3],mesh.pos[i])}
   let outside=0;
   for(const t of mesh.uv)if(t<-.002||t>1.002)outside++;
   if(outside)throw Error(scan+' has texture coordinates outside its own square');
   const guide=new Float32Array(mesh.pos.length/3*5);
   for(let i=0;i<mesh.pos.length/3;i++){guide.set(mesh.normal.subarray(3*i,3*i+3),5*i);guide.set(mesh.uv.subarray(2*i,2*i+2),5*i+3)}
   // The thing stands on the ground at the middle of its own footprint.
   const mid=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];
   const most=Math.min(cap,mesh.ids.length/3),tiers=[];
   for(const triangles of [most,Math.max(60,Math.round(most*.28)),Math.max(24,Math.round(most*.07))]){
     const ids=reduce(mesh,guide,triangles),remap=new Map(),order=[];
     const index=Uint16Array.from(ids,i=>{if(!remap.has(i)){remap.set(i,order.length);order.push(i)}return remap.get(i)});
     if(order.length>65535)throw Error('Too many vertices in '+scan);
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
     tiers.push([order.length,index.length,put(pos),put(uv),put(normal),put(index)]);all+=index.length/3
   }
   near+=tiers[0][1]/3;
   (shapes[kind]??=[]).push({lo:lo.map((n,j)=>+(n-mid[j]).toFixed(4)),hi:hi.map((n,j)=>+(n-mid[j]).toFixed(4)),tiers});
   console.log(kind.padEnd(12),mesh.name.padEnd(26),'source',String(mesh.ids.length/3).padStart(6),'kept',tiers.map(t=>t[1]/3).join(' / ').padEnd(18),'size',(hi[0]-lo[0]).toFixed(2),(hi[1]-lo[1]).toFixed(2),(hi[2]-lo[2]).toFixed(2))
 }
}
const output=atlas.kinds?'src/trade':'src/props';
write(output+'.bin',Buffer.concat(chunks));
write(output+'.json',JSON.stringify(shapes));
console.log('Packed',Object.entries(shapes).map(([k,v])=>k+(v.length>1?' '+v.length:'')).join(', '),'in',offset,'bytes;',near,'triangles near,',all,'in all')
