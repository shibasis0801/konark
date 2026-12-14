// Fits a skeleton to the villager mesh and binds every body vertex to it.
//
//   node scan/rig.mjs
//
// The mesh in src/cast.bin has no rig, only three sculpted poses that share
// one topology. Pose 0 stands with the arms down, pose 1 raises both arms to
// carry a basket. Each joint of the arm is recovered as the fixed point of
// the rigid motion between the two poses, and the shoulder weights of the
// shirt are the share of that motion each vertex takes. Legs, spine and neck
// follow the proportions of the mesh. Writes src/rig.bin and src/rig.json.
import fs from 'node:fs';

const bytes=fs.readFileSync('src/cast.bin');
const view=new DataView(bytes.buffer,bytes.byteOffset);
const n=view.getUint32(0,true),f=view.getUint32(4,true);
const pose=k=>Float32Array.from(new Int16Array(bytes.buffer.slice(bytes.byteOffset+8+6*k*n,bytes.byteOffset+8+6*k*n+6*n)),x=>x/16000);
const rest=pose(0),raised=pose(1);
const uv=new Uint16Array(bytes.buffer.slice(bytes.byteOffset+8+18*n,bytes.byteOffset+8+22*n));
const index=new Uint16Array(bytes.buffer.slice(bytes.byteOffset+8+22*n,bytes.byteOffset+8+22*n+6*f));
const at=(a,i)=>[a[3*i],a[3*i+1],a[3*i+2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a));
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const apply=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];

// Parts of the mesh: head and neck, two bare arms, the shirt, two lower legs.
const parent=Int32Array.from({length:n},(_,i)=>i);
const find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i};
const welded=new Map();
for(let i=0;i<n;i++){
 const key=at(rest,i).map(x=>Math.round(x*4000)).join()+(uv[2*i]<24000?'s':'c');
 if(welded.has(key))parent[find(i)]=find(welded.get(key));else welded.set(key,i)
}
for(let i=0;i<index.length;i+=3){parent[find(index[i])]=find(index[i+1]);parent[find(index[i])]=find(index[i+2])}
const parts=new Map();
for(let i=0;i<n;i++){
 const r=find(i);if(!parts.has(r))parts.set(r,{list:[],low:[9,9,9],high:[-9,-9,-9],skin:uv[2*i]<24000});
 const part=parts.get(r),p=at(rest,i);part.list.push(i);
 for(let k=0;k<3;k++){part.low[k]=Math.min(part.low[k],p[k]);part.high[k]=Math.max(part.high[k],p[k])}
}
const kind=new Uint8Array(n); // 1 head, 2 left arm, 3 right arm, 4 shirt, 5 left leg, 6 right leg
for(const part of parts.values()){
 const centre=(part.low[0]+part.high[0])/2;
 const k=!part.skin?4:part.low[1]>1.4?1:part.high[1]<.5?(centre<0?5:6):(centre<0?2:3);
 for(const i of part.list)kind[i]=k
}
const count=k=>kind.reduce((s,x)=>s+(x===k),0);
if(parts.size!==6||count(2)!==count(3)||count(5)!==count(6))throw Error('The villager mesh has changed shape');

// Rigid motion from the standing pose to the raised pose, by Horn's method.
function motion(list){
 const a=[0,0,0],b=[0,0,0];
 for(const i of list)for(let k=0;k<3;k++){a[k]+=rest[3*i+k]/list.length;b[k]+=raised[3*i+k]/list.length}
 const S=new Float64Array(9);
 for(const i of list){
   const p=sub(at(rest,i),a),q=sub(at(raised,i),b);
   for(let r=0;r<3;r++)for(let c=0;c<3;c++)S[3*r+c]+=p[r]*q[c]
 }
 const [xx,xy,xz,yx,yy,yz,zx,zy,zz]=S;
 const N=[[xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],[zx-xz,xy+yx,yy-xx-zz,yz+zy],[xy-yx,zx+xz,yz+zy,zz-xx-yy]];
 const shift=Math.abs(xx)+Math.abs(yy)+Math.abs(zz)+2*(Math.abs(xy)+Math.abs(xz)+Math.abs(yz)+Math.abs(yx)+Math.abs(zx)+Math.abs(zy));
 let q=[1,.01,.02,.03];
 for(let step=0;step<900;step++){
   const next=N.map((row,r)=>row.reduce((s,x,c)=>s+x*q[c],0)+shift*q[r]),l=Math.hypot(...next);
   q=next.map(x=>x/l)
 }
 const [w,x,y,z]=q;
 const R=[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
 const t=sub(b,apply(R,a));
 let error=0;
 for(const i of list)error+=len(sub(add(apply(R,at(rest,i)),t),at(raised,i)))**2;
 return {R,t,error:Math.sqrt(error/list.length),angle:2*Math.acos(Math.min(1,Math.abs(w)))*180/Math.PI,move:p=>add(apply(R,p),t)}
}
// The point nearest to `near` that two motions carry to the same place.
function pivot(first,second,near){
 const A=first.R.map((x,i)=>x-second.R[i]),b=sub(sub(second.t,first.t),apply(A,near));
 const At=[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]];
 const M=new Float64Array(9);
 for(let r=0;r<3;r++)for(let c=0;c<3;c++){for(let k=0;k<3;k++)M[3*r+c]+=At[3*r+k]*A[3*k+c];if(r===c)M[3*r+c]+=1e-4}
 const v=apply(At,b);
 const [a,b2,c,d,e,f2,g,h,i]=M,det=a*(e*i-f2*h)-b2*(d*i-f2*g)+c*(d*h-e*g);
 const inv=[(e*i-f2*h)/det,(c*h-b2*i)/det,(b2*f2-c*e)/det,(f2*g-d*i)/det,(a*i-c*g)/det,(c*d-a*f2)/det,(d*h-e*g)/det,(b2*g-a*h)/det,(a*e-b2*d)/det];
 return add(near,apply(inv,v))
}
const still={R:[1,0,0,0,1,0,0,0,1],t:[0,0,0]};
const centroid=list=>list.reduce((s,i)=>add(s,mul(at(rest,i),1/list.length)),[0,0,0]);
const within=(k,low,high)=>{const list=[];for(let i=0;i<n;i++)if(kind[i]===k&&rest[3*i+1]>=low&&rest[3*i+1]<high)list.push(i);return list};

const bones=['pelvis','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','toesL','thighR','shinR','footR','toesR'];
const parents=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,13,0,15,16,17];
const joints=bones.map(()=>[0,0,0]),tips={};
const report=[];
const arms={};
// The elbow has no landmark under the skin of this mesh. It sits where the
// fitted pivot and the usual limb proportions agree. The wrist is the
// narrowest section between the forearm and the palm.
function section(k,y){
 const list=within(k,y-.011,y+.011);if(list.length<6)return null;
 let low=9,high=-9;for(const i of list){low=Math.min(low,rest[3*i]);high=Math.max(high,rest[3*i])}
 return {centre:centroid(list),width:high-low}
}
for(const [side,k,first] of [['L',2,5],['R',3,8]]){
 const upper=motion(within(k,1.19,1.4)),fore=motion(within(k,.92,1.02));
 const top=centroid(within(k,1.27,1.4));
 const shoulder=pivot(still,upper,add(top,[0,.09,0])),fitted=pivot(upper,fore,centroid(within(k,1.06,1.14)));
 const bend=section(k,1.12).centre;
 let narrow=null;
 for(let y=.84;y<.96;y+=.01){const cut=section(k,y);if(cut&&(!narrow||cut.width<narrow.width))narrow=cut}
 let low=0;for(let i=0;i<n;i++)if(kind[i]===k&&(!low||rest[3*i+1]<rest[3*low+1]))low=i;
 joints[first]=shoulder;joints[first+1]=[bend[0],1.12,bend[2]];joints[first+2]=narrow.centre;tips['hand'+side]=at(rest,low);
 arms[side]={upper,first};
 report.push(`arm ${side}: upper arm fit ${(upper.error*1000).toFixed(1)} mm over ${upper.angle.toFixed(0)}°, fitted elbow height ${fitted[1].toFixed(3)}, wrist width ${(narrow.width*1000).toFixed(0)} mm`)
}
// The two arms hang differently in the standing pose, so each keeps its own joints.
const ankle=centroid(within(6,.07,.11)),shank=centroid(within(6,.3,.456));
let heel=-9,toe=9;for(let i=0;i<n;i++)if(kind[i]===6){heel=Math.max(heel,rest[3*i+2]);toe=Math.min(toe,rest[3*i+2])}
const ball=heel-.72*(heel-toe);
const leg={hip:[.092,.93,.004],knee:[(shank[0]+.092)/2+.004,.5,shank[2]-.012],ankle:[ankle[0],.088,ankle[2]+.012],ball:[ankle[0]+.004,.022,ball]};
for(const [s,first] of [[-1,11],[1,15]]){
 joints[first]=[s*leg.hip[0],leg.hip[1],leg.hip[2]];joints[first+1]=[s*leg.knee[0],leg.knee[1],leg.knee[2]];
 joints[first+2]=[s*leg.ankle[0],leg.ankle[1],leg.ankle[2]];joints[first+3]=[s*leg.ball[0],leg.ball[1],leg.ball[2]]
}
joints[0]=[0,.965,.004];joints[1]=[0,1.085,.006];joints[2]=[0,1.25,.002];joints[3]=[0,1.452,-.002];joints[4]=[0,1.538,-.006];

// Weights. Each vertex names up to four bones.
const skin=new Uint8Array(8*n);
function store(i,pairs){
 const best=pairs.filter(p=>p[1]>.004).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const sum=best.reduce((s,p)=>s+p[1],0);
 let left=255;
 best.forEach(([bone,w],k)=>{
   const q=k===best.length-1?left:Math.min(left,Math.round(255*w/sum));
   skin[8*i+k]=bone;skin[8*i+4+k]=q;left-=q
 })
}
const torso=y=>{
 const pelvis=1-smooth(.93,1.07,y),chest=smooth(1.1,1.27,y);
 return [[0,pelvis],[1,1-pelvis-chest],[2,chest]]
};
let sleeves=0;
for(let i=0;i<n;i++){
 const p=at(rest,i),k=kind[i];
 if(k===1){
   const tilted=p[1]-.34*p[2];
   const head=smooth(1.478,1.545,tilted),chest=1-smooth(1.44,1.476,p[1]);
   store(i,[[4,head],[2,chest*(1-head)],[3,(1-chest)*(1-head)]])
 }else if(k===2||k===3){
   const first=k===2?5:8,[S,E,W]=[joints[first],joints[first+1],joints[first+2]];
   const along=unit(add(unit(sub(E,S)),unit(sub(W,E)))),palm=unit(sub(W,E));
   const fore=smooth(-.042,.042,dot(sub(p,E),along)),hand=smooth(-.024,.026,dot(sub(p,W),palm));
   store(i,[[first,1-fore],[first+1,fore*(1-hand)],[first+2,fore*hand]])
 }else if(k===4){
   const side=p[0]<0?'L':'R',{upper,first}=arms[side];
   const swept=sub(upper.move(p),p),moved=sub(at(raised,i),p),reach=dot(swept,swept);
   let arm=reach>1e-4?Math.min(1,Math.max(0,dot(moved,swept)/reach)):0;
   if(len(moved)<.0005)arm=0;
   arm=smooth(.04,.96,arm);
   if(arm>.5)sleeves++;
   store(i,[...torso(p[1]).map(([bone,w])=>[bone,w*(1-arm)]),[first,arm]])
 }else{
   const first=k===5?11:15,A=joints[first+2],B=joints[first+3];
   const forward=A[2]-p[2];
   const shin=smooth(-.025,.035,p[1]-A[1]-.6*Math.max(0,forward-.02));
   const toes=(1-shin)*smooth(-.012,.02,B[2]-p[2])*(1-smooth(.05,.075,p[1]));
   store(i,[[first+1,shin],[first+2,1-shin-toes],[first+3,toes]])
 }
}
// Smooth the shirt across its own surface so the shoulder seam does not crease.
{
 const near=Array.from({length:n},()=>new Set());
 for(let i=0;i<index.length;i+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){near[index[i+a]].add(index[i+b]);near[index[i+b]].add(index[i+a])}
 let w=new Float32Array(n*bones.length);
 for(let i=0;i<n;i++)for(let k=0;k<4;k++)w[i*bones.length+skin[8*i+k]]+=skin[8*i+4+k]/255;
 for(let pass=0;pass<3;pass++){
   const next=w.slice();
   for(let i=0;i<n;i++){
     if(kind[i]!==4||!near[i].size)continue;
     for(let b=0;b<bones.length;b++){
       let s=0;for(const j of near[i])s+=w[j*bones.length+b];
       next[i*bones.length+b]=.5*w[i*bones.length+b]+.5*s/near[i].size
     }
   }
   w=next
 }
 for(let i=0;i<n;i++)if(kind[i]===4){
   skin.fill(0,8*i,8*i+8);
   store(i,bones.map((_,b)=>[b,w[i*bones.length+b]]))
 }
}
for(let i=0;i<n;i++)if(skin[8*i+4]+skin[8*i+5]+skin[8*i+6]+skin[8*i+7]!==255)throw Error('Unbound vertex '+i);
fs.writeFileSync('src/rig.bin',skin);
const round=p=>p.map(x=>+x.toFixed(4));
fs.writeFileSync('src/rig.json',JSON.stringify({bones,parents,joints:joints.map(round),ball:+ball.toFixed(4),heel:+heel.toFixed(4)})+'\n');
for(const line of report)console.log(line);
bones.forEach((name,i)=>console.log(name.padEnd(7),round(joints[i]).map(x=>x.toFixed(3).padStart(7)).join(' ')));
console.log('fingertip',round(tips.handR).join(' '),'· sleeve vertices',sleeves,'· wrote',skin.length,'bytes');
