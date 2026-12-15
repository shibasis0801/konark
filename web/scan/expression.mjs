// Create sparse, signed facial displacements for the close crowd mesh.
// Mika Suominen, MakeHuman Community, Faceunits 01 and Visemes 01, CC0.
// Input correspondences from asset-research/studio/face.py.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
const input=process.argv[2]||'../asset-research/samples/expressions';
const bodies=process.argv[3]||'review/trade/heads';
const meta=JSON.parse(readFileSync(input+'/morphs.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const cast=readFileSync('src/cast.bin'),blob=readFileSync(input+'/cast-morphs-i16.bin');
assert.equal(sha(cast),meta.cast_sha256);
assert.equal(sha(blob),'c9d63f62dadbccf39b80ff942191aaaf8c4e7786b32427a15ba246d3c855eef8');
// Match the height in scan/cast.py at age .27. The character is not scaled
// separately in the vertex animation. The instance scales the whole body.
const base=readFileSync(bodies+'/base.obj');
assert.equal(createHash('sha1').update('blob '+base.length+'\0').update(base).digest('hex'),meta.mpfb_blob_sha);
const Y=base.toString().split('\n').filter(s=>s.startsWith('v ')).slice(0,13380).map(s=>+s.split(/\s+/)[2]);
function apply(target,weight){
 const data=gunzipSync(readFileSync(bodies+'/'+target+'.target.gz')).toString();
 for(const s of data.trim().split('\n')){
    const [i,,y]=s.trim().split(/\s+/).map(Number);
    if(i<Y.length)Y[i]+=weight*y
 }
}
for(const [name,weight] of [['african',.31],['asian',.32],['caucasian',.37]]){
 apply(name+'-male-old',weight*.27);apply(name+'-male-young',weight*.73);
}
apply('universal-male-young-maxmuscle-averageweight',.34);
const metres=1.71/(Math.max(...Y)-Math.min(...Y))*.001;
assert.ok(metres>.00007&&metres<.00012);
const entries=new Map();
function add(index,name,weight=1){
 const t=meta.packs.faceunits01.targets[name]||meta.packs.visemes01.targets[name];
 assert.ok(t&&t.rows);
 for(let j=0;j<t.rows;j++){
   const at=t.byte_offset+j*8,i=blob.readUInt16LE(at);
   assert.ok(i<cast.readUInt32LE(0));
   if(!entries.has(i))entries.set(i,new Float64Array(9));
   const e=entries.get(i);
   for(let c=0;c<3;c++)e[index*3+c]+=blob.readInt16LE(at+2+2*c)*metres*weight
 }
}
for(const half of ['Left','Right']){
 add(0,'eyeBlink'+half);
 add(1,'mouthSmile'+half,.57);
 add(1,'cheekSquint'+half,.29);
}
add(1,'browInnerUp',.35);
add(2,'ey_eh_uh_04',.36);add(2,'aa_02',.12);
const rows=Array.from(entries).filter(([,a])=>a.some(v=>Math.abs(v)>=.0001)).sort((a,b)=>a[0]-b[0]);
const output=Buffer.alloc(11*rows.length);
let peak=0;
for(const [j,[id,v]] of rows.entries()){
 output.writeUInt16LE(id,j*11);
 for(const [k,n] of v.entries()){
   const q=Math.round(n*5000);peak=Math.max(peak,Math.abs(q));
   output.writeInt8(q,j*11+2+k)
 }
}
writeFileSync('src/expression.bin',output);
console.log({metres,vertices:rows.length,bytes:output.length,peak});
