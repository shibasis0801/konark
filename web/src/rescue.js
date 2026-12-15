// The fisher's skiff. It lies adrift beside each course with a red cloth on
// an upright oar. A ship that passes close can take it in tow and bring it
// to the jetty, where the fisher's family is waiting on the sand.
import * as T from 'three';
import {at,v,Batch,sin,cos,clamp} from './geometry.js';
import {floatShip} from './swell.js';
import {fishingBoat} from './strand.js';
import {company} from './cast.js';
import {loop,clips} from './rig.js';
import {cloth} from './life.js';

// Alongside the east face of the jetty, and the edge its line is made fast to.
const berth=[16.25,109.3,.07],cleat=[14.22,1.5,107.4];
// Where the family stands by the head of the jetty: x, z, size, loop.
export const welcome=[[15.55,82.75,1,1.75],[16.5,82.2,.97,2],[16.15,83.45,.8,.95]];
// The fisher's way home from his skiff: along the jetty and down to them.
const way=[[13.35,107.3],[13.35,85.4],[14.72,83.55]],pace=clips.walk.stride/clips.walk.seconds;
export function rescue(scene,stage,ships,m,time,ground){
 const skiff=at(scene);
 skiff.scale.setScalar(1.08);
 // The third of the four fishing boats carries no mast: this one lost hers.
 fishingBoat(skiff,m,time,2);
 const oar=new Batch();
 oar.beam(v(.04,.12,1.62),v(.1,3.42,1.86),.038,0xd9a55c,.027,7);
 oar.put(skiff,m.wood);
 cloth(skiff,m,time,.1,3.4,1.86,1.25,.62,.4,0xc53d16,.14);
 const fisher=at(skiff,0,.13,-.55);
 company(fisher,m,time,[[0,0,0,0,1,1.45]]);
 // His family see him from the sand and wave until he reaches them.
 const reunion={value:0},hail={clip:{value:loop('wave')},drawn:{value:0},reunion};
 const family=at(stage);
 company(family,m,time,welcome.map(([x,z,size,loop])=>[x,ground(x,z),z,Math.atan2(x-12.4,z-88),size,loop]),null,2,hail);
 family.visible=false;
 const stride={clip:{value:loop('walk')},drawn:{value:0},reunion};
 const walker=at(stage);
 company(walker,m,time,[[0,0,0,0,1,1.9]],null,0,stride);
 walker.visible=false;
 const legs=way.slice(1).map(([x,z],i)=>Math.hypot(x-way[i][0],z-way[i][1])),far=legs.reduce((a,b)=>a+b,0);
 let landed=-1,atSea=false,then=0;
 // One line of short segments serves as the tow at sea and the mooring ashore.
 const count=12,line=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5,1,true),new T.MeshLambertMaterial({color:0x987346}),count);
 line.frustumCulled=false;line.visible=false;scene.add(line);
 const finger=new T.Object3D(),axis=v(0,1,0),from=v(),to=v(),p=v(),q=v(),delta=v();
 function rope(sag){
   p.copy(from);
   for(let k=1;k<=count;k++){
     const u=k/count;
     q.lerpVectors(from,to,u);q.y=Math.max(-.04,q.y-4*u*(1-u)*sag);
     finger.position.lerpVectors(p,q,.5);delta.subVectors(q,p);
     const length=delta.length()||.001;
     finger.scale.set(.034,length+.004,.034);
     finger.quaternion.setFromUnitVectors(axis,delta.divideScalar(length));finger.updateMatrix();
     line.setMatrixAt(k-1,finger.matrix);p.copy(q)
   }
   line.instanceMatrix.needsUpdate=true;line.visible=true
 }
 return function update(g,t){
   const voyage=g&&!g.exploring,sea=voyage&&(g.phase==='sail'||g.phase==='ready');
   const home=voyage&&!sea&&g.rescued;
   skiff.visible=!!(sea?g.skiff.state!=='home':home);
   family.visible=walker.visible=!!home;line.visible=false;
   const dt=Math.min(.1,Math.max(0,t-then));then=t;
   if(sea){atSea=true;landed=-1;reunion.value=0}
   else if(home){
     // A voyage picked up again ashore finds him already with them.
     if(landed<0){landed=atSea?t:t-1e3;atSea=false}
     const arrival=t-landed-2.2-far/pace;
     reunion.value+=((arrival<6&&t-landed>.57?(arrival< -3?.61:1):.28)-reunion.value)*Math.min(1,dt*3.1);
     let gone=Math.min(far,Math.max(0,(t-landed-2.2)*pace)),k=0;
     const walking=gone>0&&gone<far;
     while(k<legs.length-1&&gone>legs[k])gone-=legs[k++];
     const [ax,az]=way[k],[bx,bz]=way[k+1],u=gone/legs[k],x=ax+(bx-ax)*u,z=az+(bz-az)*u;
     walker.position.set(x,ground(x,z),z);
     // He turns to them as he comes to a stop.
     const along=Math.atan2(ax-bx,az-bz),facing=Math.atan2(x-16.07,z-82.8);
     walker.rotation.y=walking?along:facing;
     stride.drawn.value+=((walking?1:0)-stride.drawn.value)*Math.min(1,dt*5);
     hail.drawn.value+=((t-landed>.6&&t-landed<2.2+far/pace+1.2?1:0)-hail.drawn.value)*Math.min(1,dt*2.6)
   }
   if(!skiff.visible)return;
   fisher.visible=!!sea;
   if(sea){
     const s=g.skiff;
     skiff.position.set(s.x,0,s.z);floatShip(skiff,s.yaw,t,.36);
     // The fisher keeps his face to the ship.
     fisher.rotation.y=Math.atan2(s.x-g.x,s.z-g.z)-s.yaw;
     if(s.state!=='tow')return;
     const ship=ships[g.ship];
     ship.updateMatrixWorld();skiff.updateMatrixWorld();
     ship.localToWorld(from.set(0,3.05,9.2));skiff.localToWorld(to.set(0,.8,-3.9));
     rope(.2+clamp((15.5-from.distanceTo(to))*.5,0,2.6))
   }else{
     const [x,z,turn]=berth;
     skiff.position.set(x+.07*sin(.58*t),0,z+.11*cos(.59*t));floatShip(skiff,turn+.03*sin(.42*t),t,.36);
     skiff.updateMatrixWorld();
     from.set(...cleat);skiff.localToWorld(to.set(0,.8,-3.9));
     rope(.24+.06*sin(.9*t))
   }
 }
}
