import {strict as assert} from 'node:assert';
import {allowed,starts,floorRise,homes,market,nearby,place,shrines,instruments} from './src/plan.js';
import {navigation} from './src/navigation.js';
import {huts} from './src/moorings.js';

// Validate both directions at walking and sprint speed using the actual fixed
// step integrator. Avoid relying on bookmark placement as a test for doors.
function traverse(a,b,fast){
  const nav=navigation(()=>{}),{g}=nav;
  const [x,z]=a,[tx,tz]=b;
  const length=Math.hypot(tx-x,tz-z);
  Object.assign(g,{x,z,yaw:Math.atan2(tx-x,z-tz),phase:'lit',exploring:true});
  let left=length/(fast?6.73:3.71);
  while(left>0){
    const dt=Math.min(left,fast?.153:1/60);left-=dt;
    nav.step(dt,{forward:1,fast});
    assert(allowed(g.x,g.z),[a,b,g.x,g.z])
  }
  assert(Math.hypot(g.x-tx,g.z-tz)<.0001,'blocked '+a+' → '+b+' at '+[g.x,g.z])
}
const routes=[
 [[12,108],[12,29],[13.04,29],[13.04,0],[12,0],[12,-37]],
 [[12,0],[-16.68,0]], [[12,0],[83,0],[84,2.79],[90,2.79],[92,0],[113,0]],
 [[60,-20],[60,20]],[[60,0],[55,0]],
 [[12,8],[10.72,8]],
 [[-75,0],[-104,0]]
];
for(const [x,z,s] of shrines)routes.push([[x+18.25*s,z],[x+.43*s,z]]);
for(const [x,z,w] of huts)routes.push([[x+w+.672,z+1.059],[x,z+1.059],[x,z]]);
for(const [x,z,r] of homes)routes.push([[x,z+r+1.06],[x,z-1.35]]);
for(const route of routes)for(let i=1;i<route.length;i++)for(const fast of [false,true]){
    traverse(route[i-1],route[i],fast);traverse(route[i],route[i-1],fast)
}
for(const [name,[x,z]] of Object.entries(starts))assert(allowed(x,z),name);
for(const [x,z] of [[87,0],[80,4.23],[68,34],[79,37],[-19.6,.7],[15.8,3.8],[12,17.19],[15.8,12],[55,1],[-56-1.3,19],[14.13,3.8],[-21.77,3.89],[65.17,-6.74],[-56+.08*.92,19+1.76*.92],[-127+1.86,-7-1.44]])assert(!allowed(x,z),'solid '+[x,z]);
assert.equal(nearby({x:55,z:0}),2);
assert.equal(place(-18,0),'Sanctum');
// Flood the same planar collision space from the pier and ensure that every
// destination and every instrument can be reached from the voyage.
const density=3,nx=400*density,nz=170*density,N=nx*nz,queue=new Uint32Array(N),state=new Int8Array(N),level=new Float32Array(N);
let head=0,tail=1;
const index=(x,z)=>Math.round((x+192)*density)+nx*Math.round((z+55)*density);
queue[0]=index(12,108);state[queue[0]]=1;
while(head<tail){
 const i=queue[head++];
 for(const j of [i-1,i+1,i-nx,i+nx]){
    if(state[j])continue;
    const x=(j%nx)/density-192,z=Math.floor(j/nx)/density-55;
    if(!allowed(x,z)){state[j]=-1;continue}
    level[j]=floorRise(x,z);
    if(Math.abs(level[j]-level[i])>.22)continue;
    state[j]=1;queue[tail++]=j
 }
}
const all=[...Object.values(starts),...homes,...huts,...shrines,...market.map(([x,z])=>[x,z-.7]),[-16,0],[60,0]];
for(const [x,z] of all)assert.equal(state[index(x,z)],1,'isolated '+[x,z]+' '+place(x,z));
for(const [x,z,what,r] of instruments){
 let found=false;
 for(let a=0;a<6.3;a+=.3)if(state[index(x+.7*r*Math.cos(a),z+.7*r*Math.sin(a))]===1)found=true;
 assert(found,what+' unreachable')
}
console.log(routes.length+' bidirectional routes at two speeds, '+all.length+' destinations from jetty, '+instruments.length+' instruments passed')
