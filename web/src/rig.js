import * as T from 'three';
import bound from './rig.bin';
import stored from './motion.bin';
import rig from './rig.json';
import motion from './motion.json';

// A skeleton for the villagers. `scan/rig.mjs` fits the joints and binds the
// body, `scan/motion.mjs` retargets recorded movement to them. Here the loops
// are laid out as one float texture of bone matrices, four poses to a row,
// and every villager reads its own pose in the vertex shader. Hundreds of
// instances then cost no script time at all.
const BONES=rig.bones.length,SIZE=4*BONES+3,WIDE=4,CELL=64;
const rest=rig.joints.map(p=>new T.Vector3(...p));
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export const bone=Object.fromEntries(rig.bones.map((name,i)=>[name,i]));
export const clips={};
let data,texture,total=0;
for(const c of motion.clips){
 // A stride is read by distance walked, so it is stored finely.
 const rate=c.stride?120:60,count=Math.round(c.seconds*rate);
 clips[c.name]={first:total,count,rate,seconds:c.seconds,stride:c.stride,source:c};total+=count
}
function bake(){
 const frames=new Int16Array(stored.slice().buffer),rows=Math.ceil(total/WIDE);
 data=new Float32Array(WIDE*CELL*rows*4);
 const qa=new T.Quaternion(),qb=new T.Quaternion(),q=rest.map(()=>new T.Quaternion()),p=rest.map(()=>new T.Vector3());
 const m=new T.Matrix4(),shift=new T.Vector3(),next=new T.Vector3();
 for(const {first,count,source} of Object.values(clips)){
   for(let k=0;k<count;k++){
     const x=k*source.count/count,i=Math.floor(x),t=x-i,a=(source.first+i)*SIZE,b=(source.first+(i+1)%source.count)*SIZE;
     for(let j=0;j<BONES;j++){
       qa.set(frames[a+4*j],frames[a+4*j+1],frames[a+4*j+2],frames[a+4*j+3]).normalize();
       qb.set(frames[b+4*j],frames[b+4*j+1],frames[b+4*j+2],frames[b+4*j+3]).normalize();
       q[j].copy(qa).slerp(qb,t)
     }
     p[0].set(frames[a+4*BONES],frames[a+4*BONES+1],frames[a+4*BONES+2])
       .lerp(next.set(frames[b+4*BONES],frames[b+4*BONES+1],frames[b+4*BONES+2]),t).multiplyScalar(1/8192);
     const slot=first+k,at=((slot>>2)*WIDE*CELL+(slot&3)*CELL)*4;
     for(let j=0;j<BONES;j++){
       const parent=rig.parents[j];
       if(parent>=0)p[j].copy(rest[j]).sub(rest[parent]).applyQuaternion(q[parent]).add(p[parent]);
       const e=m.makeRotationFromQuaternion(q[j]).elements,o=at+12*j;
       shift.copy(rest[j]).applyQuaternion(q[j]).negate().add(p[j]);
       data[o]=e[0];data[o+1]=e[4];data[o+2]=e[8];data[o+3]=shift.x;
       data[o+4]=e[1];data[o+5]=e[5];data[o+6]=e[9];data[o+7]=shift.y;
       data[o+8]=e[2];data[o+9]=e[6];data[o+10]=e[10];data[o+11]=shift.z
     }
   }
 }
 texture=new T.DataTexture(data,WIDE*CELL,rows,T.RGBAFormat,T.FloatType);
 texture.minFilter=texture.magFilter=T.NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true
}
// The pose a loop shows after `turns` whole repetitions.
export const slotAt=(clip,turns)=>clip.first+Math.min(clip.count-1,Math.floor((turns-Math.floor(turns))*clip.count));
// Where a bone carries the things attached to it, and where a joint is.
export function carried(slot,j,target){
 if(!data)bake();
 const o=((slot>>2)*WIDE*CELL+(slot&3)*CELL)*4+12*j,d=data;
 return target.set(d[o],d[o+1],d[o+2],d[o+3],d[o+4],d[o+5],d[o+6],d[o+7],d[o+8],d[o+9],d[o+10],d[o+11],0,0,0,1)
}
const scratch=new T.Matrix4();
export const jointAt=(slot,j,target)=>target.copy(rest[j]).applyMatrix4(carried(slot,j,scratch));
export const restJoint=j=>rest[j];

const glsl=`
uniform highp sampler2D rigPoses;
attribute vec4 rigBones;
attribute vec4 rigWeights;
mat4 rigBone(float slot,float j){
 #ifdef RIGID_ARMS
 if(j>4.5&&j<10.5)j=2.;
 #endif
 ivec2 at=ivec2(int(mod(slot,4.))*64+int(j)*3,int(slot*.25));
 vec4 a=texelFetch(rigPoses,at,0),b=texelFetch(rigPoses,at+ivec2(1,0),0),c=texelFetch(rigPoses,at+ivec2(2,0),0);
 return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);
}
mat4 rigPose(float slot){
 // Rigid ornaments, hair and much of the clothing have a single joint.
 // Avoid three matrix reads per unused joint in all three skinning passes.
 mat4 transform=rigWeights.x*rigBone(slot,rigBones.x);
 if(rigWeights.y>0.)transform+=rigWeights.y*rigBone(slot,rigBones.y);
 if(rigWeights.z>0.)transform+=rigWeights.z*rigBone(slot,rigBones.z);
 if(rigWeights.w>0.)transform+=rigWeights.w*rigBone(slot,rigBones.w);
 return transform;
}
`;
// Adds the skeleton to a compiled material. `slot` is GLSL that declares
// `float rigSlot`. `before` moves vertices in the rest pose, ahead of the bones.
// `earlier` also works out the pose of a frame ago, as `rigOld`, from the
// `past` GLSL that declares `float rigSlotOld`, and keeps the vertex as it
// was before the bones moved it, as `rigStill`.
export function pose(shader,{declare='',slot,blend='',before='',pastDeclare='',past='',pastBlend='',previous=''},earlier=false){
 if(!texture)bake();
 shader.uniforms.rigPoses={value:texture};
 if(!shader.vertexShader.includes('void main() {')||!shader.vertexShader.includes('#include <begin_vertex>'))throw Error('Three.js vertex shader has changed');
 if(earlier&&!past)throw Error('This movement does not say where it was a frame ago');
 shader.vertexShader=glsl+declare+(earlier?pastDeclare:'')+shader.vertexShader
   .replace('void main() {','void main() {\n'+slot+'\nmat4 rigNow=rigPose(rigSlot);\n'+blend+(earlier?'\n'+past+'\nmat4 rigOld=rigPose(rigSlotOld);\n'+pastBlend:''))
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=mat3(rigNow)*objectNormal;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n'+before+(earlier?'\nvec3 rigStill=transformed;'+previous:'')+'\ntransformed=(rigNow*vec4(transformed,1.)).xyz;')
}
// The same movement for the shadow pass.
export function shadow(name,options,defines,uniforms){
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 if(defines)depth.defines={...defines};
 depth.onBeforeCompile=s=>{uniforms?.(s);pose(s,options)};
 depth.customProgramCacheKey=()=>'rig-shadow-'+name;
 return depth
}

// The sharp picture is built up over many frames, so it has to know where on
// the screen each thing was a frame ago. The camera's own movement says that
// for everything that stands still. People walk, wave and ride on ships, so
// they are drawn once more into a small picture that holds, for every point
// of them in view, how far it has come across the screen since the last
// frame, how far away it is now and how far away it was.
export const past={value:1};
export const course={clip:{value:new T.Matrix4()},plain:{value:new T.Matrix4()},eye:null};
export const followed=[],shown=new Set();
const trailVertex=was=>`
varying vec4 trailNow,trailWas;
uniform mat4 wasClip,plainProjection,wasPlace;
#ifdef TRAIL_PLACES
attribute mat4 instanceOld;
#endif
void main() {
 #include <begin_vertex>
 #include <project_vertex>
 vec4 was=${was};
 #ifdef USE_INSTANCING
 #ifdef TRAIL_PLACES
 was=instanceOld*was;
 #else
 was=instanceMatrix*was;
 #endif
 #endif
 trailWas=wasClip*(wasPlace*was);
 trailNow=plainProjection*mvPosition;
}`;
// The two distances are written the way the reconstruction keeps them.
const trailFragment=`
varying vec4 trailNow,trailWas;
float encode(float z){return log2(max(.05,z))*.058+.262;}
void main(){
 gl_FragColor=vec4((trailWas.xy/trailWas.w-trailNow.xy/trailNow.w)*.5,encode(trailNow.w),encode(trailWas.w));
}`;
// The same movement once more, for that picture. `places` is for a crowd
// whose members each move over the ground and bring `instanceOld` with them.
// Without `options` it is for a stiff thing that is only carried about.
export function trail(options,defines,uniforms,places=false){
 const s={uniforms:{wasClip:course.clip,plainProjection:course.plain,wasPlace:{value:new T.Matrix4()},chronosOld:past},
   vertexShader:trailVertex(options?'rigOld*vec4(rigStill,1.)':'vec4(position,1.)')};
 if(options){uniforms?.(s);pose(s,options,true)}
 return new T.ShaderMaterial({uniforms:s.uniforms,vertexShader:s.vertexShader,fragmentShader:trailFragment,
   defines:{...defines,...(places?{TRAIL_PLACES:1}:{})},side:T.DoubleSide,toneMapped:false})
}
// Has the main view's drawing of `mesh` repeated with `material` whenever the
// main view shows it. The stand-in shares its shape and its places.
export function follow(mesh,material,proxy=null,maxDist=0){
 const geom=proxy||mesh.geometry;
 const ghost=mesh.isInstancedMesh?new T.InstancedMesh(geom,material,0):new T.Mesh(geom,material),before=new T.Matrix4();
 if(mesh.isInstancedMesh)ghost.instanceMatrix=mesh.instanceMatrix;
 ghost.frustumCulled=false;
 ghost.matrixAutoUpdate=ghost.matrixWorldAutoUpdate=false;
 ghost.onBeforeRender=()=>{material.uniforms.wasPlace.value.copy(before);material.uniformsNeedUpdate=true};
 const maxD2=maxDist*maxDist;
 mesh.onBeforeRender=(_r,_s,camera)=>{
   if(camera!==course.eye)return;
   if(maxD2>0){
     const e=mesh.matrixWorld.elements,p=camera.position;
     const dx=e[12]-p.x,dy=e[13]-p.y,dz=e[14]-p.z;
     if(dx*dx+dy*dy+dz*dz>maxD2)return
   }
   shown.add(mesh)
 };
 followed.push({mesh,ghost,before,proxy})
}
// Standing loops for a crowd. Each person keeps one loop, chosen from where
// they stand, and starts it at their own moment.
export const idle={value:['stand','stand','stand','explain','explain','gesture','gesture','laugh'].map(name=>new T.Vector3(clips[name].first,clips[name].count,clips[name].rate))};
export const crowd={
 declare:'uniform float chronos,signal;uniform vec3 rigIdle[8];attribute float rigSeed;\n',
 pastDeclare:'uniform float chronosOld;\n',
 past:'float rigSlotOld=rigClip.x+mod(floor(chronosOld*rigClip.z+rigPhi*211.),rigClip.y);',
 // One number for each person, from where they stand, picks the loop and
 // where in it they begin. It stays the same when what they stand on moves.
 slot:`float rigPhi=rigSeed;
  vec3 rigClip=rigIdle[int(mod(floor(rigPhi*3.7),8.))];
  float rigSlot=rigClip.x+mod(floor(chronos*rigClip.z+rigPhi*211.),rigClip.y);`,
 // Heads turn towards the conch a moment after it sounds.
 before:`float rigDelay=mod(rigPhi,1.63);
  float rigTurn=.79*smoothstep(rigDelay,rigDelay+.64,signal)*(1.-smoothstep(rigDelay+2.07,rigDelay+3.44,signal))*smoothstep(1.395,1.529,position.y);
  transformed.xz=mat2(cos(rigTurn),-sin(rigTurn),sin(rigTurn),cos(rigTurn))*transformed.xz;`
};

// How a loop is named to the shader: its first pose, its length, its rate.
export const loop=name=>new T.Vector3(clips[name].first,clips[name].count,clips[name].rate);
// A crowd that can be drawn out of its standing loops into one movement and
// back: a wave, or the walk up to where they will stand. `drawn` runs 0 to 1.
export const led={
 ...crowd,
 declare:crowd.declare+'uniform float drawn;uniform vec3 rigLead;\n',
 blend:`if(drawn>.001){
   float rigOther=rigLead.x+mod(floor(chronos*rigLead.z+rigPhi*97.),rigLead.y);
   rigNow=rigNow*(1.-drawn)+rigPose(rigOther)*drawn;
 }`,
 pastBlend:`if(drawn>.001){
   float rigOtherOld=rigLead.x+mod(floor(chronosOld*rigLead.z+rigPhi*97.),rigLead.y);
   rigOld=rigOld*(1.-drawn)+rigPose(rigOtherOld)*drawn;
 }`
};

// Bone weights for clothing, from where each vertex sits in the rest pose.
const torso=y=>{
 const pelvis=1-smooth(.93,1.07,y),chest=smooth(1.1,1.27,y);
 return [[0,pelvis],[1,1-pelvis-chest],[2,chest]]
};
// A wrapped lower garment hangs from the waist and is pushed by both legs.
function skirt(x,y){
 const waist=smooth(.8,.955,y),right=smooth(-.085,.085,x),shin=.72*(1-smooth(.36,.56,y)),free=1-waist;
 return [[0,waist],[15,free*right*(1-shin)],[16,free*right*shin],[11,free*(1-right)*(1-shin)],[12,free*(1-right)*shin]]
}
// `tags` are the ranges recorded while the villager was modelled.
export function bind(geometry,tags=[]){
 const position=geometry.attributes.position,count=position.count;
 const bones=new Uint8Array(4*count),weights=new Uint8Array(4*count),done=new Uint8Array(count);
 function put(i,pairs){
   const best=pairs.filter(p=>p[1]>.004).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=best.reduce((s,p)=>s+p[1],0);
   let left=255;
   best.forEach(([j,w],k)=>{
     const q=k===best.length-1?left:Math.min(left,Math.round(255*w/sum));
     bones[4*i+k]=j;weights[4*i+k]=q;left-=q
   });
   done[i]=1
 }
 const copy=(i,from)=>{bones.set(bound.subarray(8*from,8*from+4),4*i);weights.set(bound.subarray(8*from+4,8*from+8),4*i);done[i]=1};
 const far=(i,j)=>(position.getX(i)-position.getX(j))**2+(position.getY(i)-position.getY(j))**2+(position.getZ(i)-position.getZ(j))**2;
 for(const [kind,from,to,a,b,base] of tags)for(let i=from;i<to;i++){
   if(kind==='body')copy(i,i-from);
   else if(kind==='pair')copy(i,far(i,base+a)<far(i,base+b)?a:b);
   else if(kind==='skirt')put(i,skirt(position.getX(i),position.getY(i)));
   else if(kind==='torso')put(i,torso(position.getY(i)));
   else put(i,[[kind==='chest'?2:4,1]])
 }
 for(let i=0;i<count;i++)if(!done[i])put(i,position.getY(i)>1.5?[[4,1]]:torso(position.getY(i)));
 geometry.setAttribute('rigBones',new T.BufferAttribute(bones,4));
 geometry.setAttribute('rigWeights',new T.BufferAttribute(weights,4,true));
 return geometry
}
