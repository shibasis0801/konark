// Turns motion capture into loops for the villagers' skeleton.
//
//   node scan/motion.mjs <folder of .asf and .amc files> [--stats]
//
// The recordings are from the Carnegie Mellon University Motion Capture
// Database (mocap.cs.cmu.edu). Each clip named below is retargeted from the
// subject's skeleton to the joints in src/rig.json, cut to a window, closed
// into a loop and written to src/motion.bin at thirty poses a second. The
// game interpolates the poses again when it loads.
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';

const folder=process.argv[2];
if(!folder)throw Error('Name the folder that holds the .asf and .amc files');
const stats=process.argv.includes('--stats');
const rig=JSON.parse(fs.readFileSync('src/rig.json','utf8'));
const RATE=30,rad=Math.PI/180;

// Clips. `from` and `to` are seconds in the recording.
const clips=[
 {name:'walk',file:'07_01',gait:true},
 {name:'stroll',file:'07_04',gait:true},
 {name:'stand',file:'113_21',from:.5,to:10.8},
 {name:'explain',file:'18_08',from:2,to:15.5},
 {name:'gesture',file:'19_08',from:2,to:15.5},
 {name:'laugh',file:'13_14',from:.3,to:7.5}
];
const rates={77:60};

function skeleton(file){
 const text=fs.readFileSync(file,'latin1').split(/\r?\n/);
 const bones={root:{name:'root',parent:null,dof:['tx','ty','tz','rx','ry','rz'],frame:new T.Quaternion(),vector:new T.Vector3()}};
 let unit=1,mode='',bone=null;
 for(const raw of text){
   const line=raw.trim(),w=line.split(/\s+/);
   if(line.startsWith(':')){mode=w[0];continue}
   if(mode===':units'&&w[0]==='length')unit=.0254/+w[1];
   if(mode===':bonedata'){
     if(w[0]==='begin')bone={dof:[]};
     else if(w[0]==='name')bone.name=w[1];
     else if(w[0]==='direction')bone.direction=new T.Vector3(+w[1],+w[2],+w[3]);
     else if(w[0]==='length')bone.length=+w[1];
     else if(w[0]==='axis')bone.frame=new T.Quaternion().setFromEuler(new T.Euler(+w[1]*rad,+w[2]*rad,+w[3]*rad,'ZYX'));
     else if(w[0]==='dof')bone.dof=w.slice(1);
     else if(w[0]==='end'){bone.vector=bone.direction.clone().multiplyScalar(bone.length*unit);bones[bone.name]=bone}
   }
   if(mode===':hierarchy'&&w.length>1&&w[0]!=='begin')for(const child of w.slice(1))bones[child].parent=w[0]
 }
 const order=[];
 const visit=name=>{order.push(name);for(const b of Object.values(bones))if(b.parent===name)visit(b.name)};
 visit('root');
 return {bones,order,unit}
}
function recording(file){
 const frames=[];let frame=null;
 for(const raw of fs.readFileSync(file,'latin1').split(/\r?\n/)){
   const w=raw.trim().split(/\s+/);
   if(/^\d+$/.test(w[0])&&w.length===1){frames.push(frame={});continue}
   if(frame&&w.length>1&&!w[0].startsWith(':')&&!w[0].startsWith('#'))frame[w[0]]=w.slice(1).map(Number)
 }
 return frames
}
// The recordings face +z with the left side on +x. The villagers face -z.
const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
// Rotation of every bone away from the rest pose, and where each bone starts.
function solve(body,frame){
 const world={},start={},q=new T.Quaternion(),e=new T.Euler();
 for(const name of body.order){
   const b=body.bones[name],values=frame[name]||[];
   let rx=0,ry=0,rz=0,tx=0,ty=0,tz=0;
   b.dof.forEach((d,i)=>{const x=values[i]||0;if(d==='rx')rx=x;else if(d==='ry')ry=x;else if(d==='rz')rz=x;else if(d==='tx')tx=x;else if(d==='ty')ty=x;else if(d==='tz')tz=x});
   q.setFromEuler(e.set(rx*rad,ry*rad,rz*rad,'ZYX'));
   const local=b.frame.clone().multiply(q).multiply(b.frame.clone().invert());
   if(!b.parent){world[name]=local;start[name]=new T.Vector3(tx,ty,tz).multiplyScalar(body.unit)}
   else{
     world[name]=world[b.parent].clone().multiply(local);
     start[name]=start[b.parent].clone().add(body.bones[b.parent].vector.clone().applyQuaternion(world[b.parent]))
   }
 }
 const pose={q:{},p:{}};
 for(const name of body.order){
   pose.q[name]=turn.clone().multiply(world[name]).multiply(turn);
   pose.p[name]=start[name].clone().applyQuaternion(turn)
 }
 return pose
}

// Villager bones, the recorded bone each one follows, and its limb.
const follow={pelvis:'root',spine:'upperback',chest:'thorax',neck:'lowerneck',head:'head',
 armL:'lhumerus',foreL:'lradius',handL:'lhand',armR:'rhumerus',foreR:'rradius',handR:'rhand',
 thighL:'lfemur',shinL:'ltibia',footL:'lfoot',toesL:'ltoes',thighR:'rfemur',shinR:'rtibia',footR:'rfoot',toesR:'rtoes'};
const down=new T.Vector3(0,-1,0);
const joint=name=>new T.Vector3(...rig.joints[rig.bones.indexOf(name)]);
const between=(a,b)=>new T.Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
// A limb hangs straight down in a neutral stance. The recorded rest pose
// swings each limb out as one piece, so one rotation per limb undoes it. A
// second rotation per bone takes the villager's own rest pose to neutral.
function fitting(body){
 const fit={};
 const limb=root=>between(down,body.bones[root].direction.clone().applyQuaternion(turn));
 const straight=(a,b)=>between(joint(b).sub(joint(a)),down);
 for(const side of ['L','R']){
   const s=side.toLowerCase(),arm=limb(s+'humerus'),leg=limb(s+'femur');
   const fore=straight('fore'+side,'hand'+side);
   fit['arm'+side]=arm.clone().multiply(straight('arm'+side,'fore'+side));
   fit['fore'+side]=arm.clone().multiply(fore);fit['hand'+side]=arm.clone().multiply(fore);
   fit['thigh'+side]=leg.clone().multiply(straight('thigh'+side,'shin'+side));
   fit['shin'+side]=leg.clone().multiply(straight('shin'+side,'foot'+side));
   fit['foot'+side]=leg.clone();fit['toes'+side]=leg.clone()
 }
 const hip=joint('thighR'),knee=joint('shinR'),ankle=joint('footR');
 const mine=hip.distanceTo(knee)+knee.distanceTo(ankle);
 const theirs=body.bones.rfemur.vector.length()+body.bones.rtibia.vector.length();
 return {fit,scale:mine/theirs}
}
const parents=rig.parents,rest=rig.joints.map(p=>new T.Vector3(...p));
// Positions of the villager's joints for one set of bone rotations.
function place(q,root){
 const p=[];
 for(let i=0;i<rest.length;i++)p[i]=parents[i]<0?root.clone():p[parents[i]].clone().add(rest[i].clone().sub(rest[parents[i]]).applyQuaternion(q[parents[i]]));
 return p
}
function retarget(body,frames){
 const {fit,scale}=fitting(body);
 return frames.map(frame=>{
   const pose=solve(body,frame);
   const q=rig.bones.map(name=>fit[name]?pose.q[follow[name]].clone().multiply(fit[name]):pose.q[follow[name]].clone());
   return {q,root:pose.p.root.clone().multiplyScalar(scale),source:pose}
 })
}
// Turn the whole take about the vertical so that `forward` points along -z.
function face(take,forward){
 const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(forward.x,forward.z)+Math.PI).invert();
 for(const f of take){f.root.applyQuaternion(yaw);for(const q of f.q)q.premultiply(yaw)}
}
const difference=(a,b)=>{let s=0;for(let i=0;i<a.q.length;i++)s+=a.q[i].angleTo(b.q[i])**2;return s};
// Close a window into a loop by spreading the mismatch of its two ends.
function loop(take,a,b,drift=true){
 const out=[],n=b-a,gap=take[a].q.map((q,i)=>q.clone().multiply(take[b].q[i].clone().invert()));
 const shift=take[a].root.clone().sub(take[b].root);
 if(!drift)shift.set(0,shift.y,0);
 const back=gap.map(q=>q.clone().invert()),none=new T.Quaternion();
 for(let k=0;k<n;k++){
   const u=k/n-.5,f=take[a+k];
   out.push({q:f.q.map((q,i)=>none.clone().slerp(u<0?back[i]:gap[i],Math.abs(u)).multiply(q)),root:f.root.clone().addScaledVector(shift,u)})
 }
 return out
}
// Sample a loop at even steps.
function resample(frames,count){
 const out=[];
 for(let k=0;k<count;k++){
   const x=k*frames.length/count,i=Math.floor(x),t=x-i,a=frames[i],b=frames[(i+1)%frames.length];
   out.push({q:a.q.map((q,j)=>q.clone().slerp(b.q[j],t)),root:a.root.clone().lerp(b.root,t)})
 }
 return out
}
// Rest the lowest foot joint on the ground over the whole loop.
function ground(frames){
 const feet=['footL','toesL','footR','toesR'].map(name=>rig.bones.indexOf(name));
 let low=9;
 for(const f of frames){const p=place(f.q,f.root);for(const i of feet)low=Math.min(low,p[i].y-rest[i].y)}
 for(const f of frames)f.root.y-=low
}

const bodies={},out=[],table=[];
let total=0;
for(const clip of clips){
 const subject=clip.file.split('_')[0],rate=rates[+subject]||120;
 const body=bodies[subject]??=skeleton(path.join(folder,subject+'.asf'));
 const take=retarget(body,recording(path.join(folder,clip.file+'.amc')));
 const heading=f=>new T.Vector3(0,0,-1).applyQuaternion(f.q[0]).setY(0).normalize();
 if(stats){
   const span=new T.Box3().setFromPoints(take.map(f=>f.root));
   console.log(clip.file.padEnd(7),(take.length/rate).toFixed(1).padStart(5)+' s',rate+' fps','· pelvis roams',(span.max.x-span.min.x).toFixed(2),'×',(span.max.z-span.min.z).toFixed(2),'m, height',span.min.y.toFixed(2),'to',span.max.y.toFixed(2));
   for(let s=0;s+2<=take.length/rate;s+=2){
     const part=take.slice(Math.round(s*rate),Math.round((s+2)*rate)),box=new T.Box3().setFromPoints(part.map(f=>f.root));
     let hands=0,turns=0;
     for(const f of part){const p=place(f.q,f.root);hands=Math.max(hands,p[7].y-p[5].y,p[10].y-p[8].y)}
     turns=heading(part[0]).angleTo(heading(part[part.length-1]))*180/Math.PI;
     console.log('    ',String(s).padStart(3)+' s','roam',Math.hypot(box.max.x-box.min.x,box.max.z-box.min.z).toFixed(2),'m · hand above shoulder',hands.toFixed(2),'m · turns',turns.toFixed(0)+'°')
   }
   continue
 }
 let frames,stride=0;
 if(clip.gait){
   // One whole stride: the pair of frames that are most alike a cycle apart.
   let best=null;
   for(let a=4;a<take.length-rate*.8;a+=2)for(let b=a+Math.round(rate*.8);b<Math.min(take.length-2,a+rate*1.7);b++){
     const d=difference(take[a],take[b])+.5*difference(take[a+2],take[b+2]);
     if(!best||d<best.d)best={a,b,d}
   }
   const {a,b}=best,travel=take[b].root.clone().sub(take[a].root).setY(0);
   stride=travel.length();
   face(take,travel);
   const n=b-a;
   for(let k=0;k<=n;k++)take[a+k].root.z+=stride*k/n;
   frames=loop(take,a,b);
   // Start the stride so that the right foot is furthest forward a quarter of the way in.
   let lead=0,reach=-9;
   frames.forEach((f,k)=>{const p=place(f.q,f.root),x=p[0].z-p[17].z;if(x>reach){reach=x;lead=k}});
   const first=((lead-Math.round(n/4))%n+n)%n;
   frames=[...frames.slice(first),...frames.slice(0,first)];
   const side=frames.reduce((s,f)=>s+f.root.x/n,0),along=frames.reduce((s,f)=>s+f.root.z/n,0);
   for(const f of frames){f.root.x-=side;f.root.z-=along}
   clip.seconds=n/rate
 }else{
   let a=Math.round(clip.from*rate),b=Math.round(clip.to*rate);
   // Slide the end to the pose most like the start.
   let best=null;
   for(let e=b-Math.round(rate*1.5);e<Math.min(take.length-1,b+Math.round(rate*1.5));e++){
     const apart=take[a].root.clone().sub(take[e].root).setY(0).length();
     const d=difference(take[a],take[e])+(apart/.06)**2;
     if(!best||d<best.d)best={e,d,apart}
   }
   clip.apart=best.apart;
   b=best.e;
   const forward=new T.Vector3();
   for(let k=a;k<b;k+=8)forward.add(heading(take[k]));
   face(take,forward);
   frames=loop(take,a,b);
   const side=frames.reduce((s,f)=>s+f.root.x/frames.length,0),along=frames.reduce((s,f)=>s+f.root.z/frames.length,0);
   for(const f of frames){f.root.x-=side;f.root.z-=along}
   clip.seconds=(b-a)/rate
 }
 const count=Math.max(8,Math.round(clip.seconds*RATE));
 frames=resample(frames,count);
 ground(frames);
 table.push({name:clip.name,first:total,count,seconds:+clip.seconds.toFixed(4),stride:+stride.toFixed(4)});
 total+=count;out.push(...frames);
 console.log(clip.name.padEnd(8),clip.file.padEnd(7),count,'poses',clip.seconds.toFixed(2)+' s',stride?'stride '+stride.toFixed(3)+' m, '+(stride/clip.seconds).toFixed(2)+' m/s':'ends '+(clip.apart*100).toFixed(1)+' cm apart')
}
if(!stats){
 const bones=rig.bones.length,size=4*bones+3,data=new Int16Array(total*size);
 out.forEach((f,k)=>{
   f.q.forEach((q,i)=>{const s=q.w<0?-1:1;data.set([q.x,q.y,q.z,q.w].map(x=>Math.round(s*x*32767)),k*size+4*i)});
   data.set([f.root.x,f.root.y,f.root.z].map(x=>Math.round(x*8192)),k*size+4*bones)
 });
 fs.writeFileSync('src/motion.bin',Buffer.from(data.buffer));
 fs.writeFileSync('src/motion.json',JSON.stringify({rate:RATE,clips:table})+'\n');
 console.log('wrote',data.byteLength,'bytes,',total,'poses')
}
