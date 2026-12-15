import {translucent} from './thin.js';
import {clipBatch} from './visibility.js';
import {basket} from './citrus.js';
import * as T from 'three';
import {Batch,grid,at,mesh,v,dice,col,TAU,PI,mix,clamp,smooth,sin,cos} from './geometry.js';
import {citizen as sailor,actorMaterial,portrait,contacts,simplify,rigged} from './cast.js';
import {pose,shadow,trail,follow,clips,slotAt,jointAt,carried,restJoint,bone} from './rig.js';
import {height} from './coast.js';

// What is carried goes where its bearer goes: a basket with its own place of
// a frame ago, a bale with the group that holds it.
const borne=trail(null,null,null,true),held=trail(null);

// Each walker has an independent route. The stride is a recorded one, read by
// the distance covered, so a planted foot stays where it was put down.
export function travellers(world,m,time){
 const routes=[
   [10.66,82,10.66,32],[12.82,38,12.82,77],[11.94,32,11.94,64],[11.32,27,11.32,47],
   [-35,28,59,28],[37,26.75,-7,26.75],[22,27,68,27],[72,23,26,23],
   [8,70,-19,77],[29,67,8,77],[-22,71,22,72],[18,80,39,71],
   [16.7,37,40,36],[-9,35,5,35],[45,15,45,33],[21,20,33,20],
   [18,46,34,46],[-28,33,-9,30],[64,35,51,30],[5,75,-29,76],
   [-64,47,-13,47],[31,-27,-27,-27],[82,-2.41,92,-2.41],[33,18,44,24],
   // A worshipper rounds the west side of the hall. Performers cross
   // the outer aisle while the householders pass between open doors.
   [5.31,-6.94,5.31,7.01,9.777],[-162,1,-119,1,5.059],
   [125,17,199,17,5.059],[65.25,5.3,65.25,-5.53,8.588],
   [-13.74,93.5,-13.74,85.2,1.475],[-15.38,80.7,-11.33,72.6],
   [70,34.8,77,34.04],[78.34,40.42,62.69,40.42]
 ];
 const feet=contacts(world,routes.length*2);
 const rand=dice(5417),profiles=[],locator=new T.Object3D();
 const fabrics=[0xbc4c25,0xe1ac4e,0x3c8187,0xf4d59c,0x97343a,0x57765c];
 for(let k=0;k<4;k++){
   const body=new Batch(),variant=k*.352,carrying=k===1||k===2;
   sailor(body,0,0,0,variant,1,fabrics[k],k%2?0xa45e3b:0x94532f,carrying?'porter':k===3?'weaver':'');
   const geometry=rigged(body,variant);
   const count=routes.length/4;
   const material=walkingMaterial(m,false,carrying);
   const coarseGeo=simplify(geometry),farGeo=simplify(geometry,true);
   const pools=[geometry,coarseGeo,farGeo].map((g,idx)=>{
     const gait=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
     g.setAttribute('gait',gait);
     // Where each was a frame ago, and in which pose, for the sharp picture.
     const gaitOld=new T.InstancedBufferAttribute(new Float32Array(count*3),3),placeOld=new T.InstancedBufferAttribute(new Float32Array(count*16),16);
     gaitOld.setUsage(T.DynamicDrawUsage);placeOld.setUsage(T.DynamicDrawUsage);
     g.setAttribute('gaitOld',gaitOld);g.setAttribute('instanceOld',placeOld);
     const mesh=new T.InstancedMesh(g,material,count);
     mesh.castShadow=idx<2;mesh.receiveShadow=true;mesh.customDepthMaterial=material.rigShadow;
     if(idx===2)mesh.userData.noMirror=true;
     mesh.boundingSphere=new T.Sphere();
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(clipBatch(mesh,1.1));
     // Motion-vector pass uses the simplified skeletal silhouette; distant walkers (>42m) skip trails.
     if(idx<2){
       const src=idx===0?coarseGeo:farGeo;
       const proxy=new T.BufferGeometry();
       proxy.setIndex(src.index);
       for(const nm in src.attributes)proxy.setAttribute(nm,src.attributes[nm]);
       proxy.setAttribute('gait',gait);proxy.setAttribute('gaitOld',gaitOld);proxy.setAttribute('instanceOld',placeOld);
       follow(mesh,material.rigTrail,proxy,50);
     }
     return {mesh,gait,gaitOld,placeOld,box:new T.Box3()}
   });
   const positions=new Float32Array(16*count),poses=new Float32Array(3*count),carry=new Float32Array(16*count);
   const positionsOld=new Float32Array(16*count),posesOld=new Float32Array(3*count),carryOld=new Float32Array(16*count);
   const pots=(k===1||k===2?basket(m,k===1):[]).map(([g,mat],i)=>{
     const obj=new T.InstancedMesh(g,mat,count),old=new T.InstancedBufferAttribute(new Float32Array(count*16),16);
     obj.castShadow=i!==1;obj.receiveShadow=true;
     obj.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(clipBatch(obj));
     old.setUsage(T.DynamicDrawUsage);g.setAttribute('instanceOld',old);follow(obj,borne);
     return obj
   });
   const anchor=new T.Vector3(),choice=new Uint8Array(count),basketTier=new Uint8Array(count);
   // Repack the two small instance lists by actual foot position. Keep
   // independent gait phases when people change distance or pass each other.
   pools[0].mesh.selectInstances=(camera,playing,bias)=>{
     for(const {mesh,box} of pools){mesh.count=0;box.makeEmpty()}
     for(const item of pots)item.count=0;
     for(let i=0;i<count;i++){
       anchor.fromArray(positions,i*16+12);
       const distance=anchor.distanceToSquared(camera.position);
       const tier=playing?(distance>((choice[i]===2?38:42)*bias)**2?2:distance>((choice[i]?14:16)*bias)**2?1:0):0;
       choice[i]=tier;
       if(pots.length){
          const small=playing&&distance>((basketTier[i]?11:13)*bias)**2;
          basketTier[i]=Number(small);
          for(let k=small?2:0;k<(small?3:2);k++){
             const item=pots[k],slot=16*item.count++;
             // The basket rides on the raised arms, which move with the chest.
             item.instanceMatrix.array.set(carry.subarray(i*16,i*16+16),slot);
             item.geometry.attributes.instanceOld.array.set(carryOld.subarray(i*16,i*16+16),slot)
          }
       }
       const {mesh,gait,gaitOld,placeOld,box}=pools[choice[i]],j=mesh.count++;
       box.expandByPoint(anchor);
       mesh.instanceMatrix.array.set(positions.subarray(i*16,i*16+16),j*16);
       gait.setXYZ(j,poses[i*3],poses[i*3+1],poses[i*3+2]);
       placeOld.array.set(positionsOld.subarray(i*16,i*16+16),j*16);
       gaitOld.setXYZ(j,posesOld[i*3],posesOld[i*3+1],posesOld[i*3+2])
     }
     for(const item of pots){
       item.visible=item.count>0;
       if(item.visible){item.instanceMatrix.needsUpdate=item.geometry.attributes.instanceOld.needsUpdate=true;item.computeBoundingSphere()}
     }
     for(const {mesh,gait,gaitOld,placeOld,box} of pools){
       mesh.visible=mesh.count>0;
       if(!mesh.visible)continue;
       box.expandByScalar(2.23).getBoundingSphere(mesh.boundingSphere);
       gait.needsUpdate=gaitOld.needsUpdate=placeOld.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true
     }
   };
   profiles.push({positions,poses,carry,positionsOld,posesOld,carryOld})
 }
 const actors=routes.map(([x,z,a,b],j)=>{
   const l=Math.hypot(a-x,b-z),pace=rand(),offset=rand()*l*2,scale=.879+.173*rand();
   // Most people stroll. A few without a load walk briskly.
   const clip=j%4!==1&&j%4!==2&&pace>.62?clips.walk:clips.stroll;
   return {id:j,x,z,a,b,l,yaw:Math.atan2(x-a,z-b),speed:clip.stride/clip.seconds*scale*(.9+.16*pace),offset,
     scale,clip,j:Math.floor(j/4),base:profiles[j%4]}
 });
 const chest=new T.Matrix4(),ankle=new T.Vector3(),planted=restJoint(bone.footR).y;
 let begun=false;
 function move(t,mark){
   for(const p of profiles){p.positionsOld.set(p.positions);p.posesOld.set(p.poses);p.carryOld.set(p.carry)}
   for(const {id,x,z,a,b,l,yaw,speed,offset,scale,clip,j,base} of actors){
     const u=(t*speed+offset)%(2*l);
     const r=(l-Math.abs(l-u))/l,angle=yaw+PI*(smooth(l-.49,l+.49,u)+smooth(2*l-.49,2*l,u)*.5-(1-smooth(0,.49,u))*.5);
     let X=mix(x,a,r),Z=mix(z,b,r);
     if(id===1)X-=.37*(1.-smooth(1.2,3.4,Math.abs(Z-60)));
     if(id===2)X-=.39*(1.-smooth(1.2,3.4,Math.abs(Z-60)));
     const turns=(t*speed+offset)/(clip.stride*scale),slot=slotAt(clip,turns),phase=turns*TAU;
     const y=routes[id][4]??(Z>56?height(X,Z)+.014:5.059);
     for(const s of [-1,1]){
       jointAt(slot,s>0?bone.footR:bone.footL,ankle);
       const rx=ankle.x*scale,rz=(ankle.z-.05)*scale;
       const u=X+rx*cos(angle)+rz*sin(angle),w=Z+rz*cos(angle)-rx*sin(angle);
       if(mark&&Z>60&&Z<84&&s*cos(phase)<-.714)
         m.traces.stamp(id*2+(s===1?1:0),u,w,-angle,s,Math.floor(phase/TAU+(s===1?0:.5)));
       const foot=clamp(1-(ankle.y-planted)*scale/.1,.48,1);
       feet(2*id+(s>0?1:0),u,Z>56?height(u,w)+.011:y,w,angle,.468*foot,.74*foot,(height(u,w-.22)-height(u,w+.22))/.44)
     }
     locator.rotation.set(0,angle,0,'YXZ');
     locator.position.set(X,y,Z);locator.scale.setScalar(scale);locator.updateMatrix();
     locator.matrix.toArray(base.positions,16*j);
     chest.multiplyMatrices(locator.matrix,carried(slot,bone.chest,chest)).toArray(base.carry,16*j);
     base.poses[3*j]=slot;base.poses[3*j+1]=0;base.poses[3*j+2]=j*3.52;
   }
   // Nobody was anywhere before the first step.
   if(!begun){begun=true;for(const p of profiles){p.positionsOld.set(p.positions);p.posesOld.set(p.poses);p.carryOld.set(p.carry)}}
 }
 move(time.value);return move
}

// Flowing plant-fibre cloth, anchored at the hoist and free on three edges.
export function cloth(parent,m,time,x,y,z,length,width,angle,color,slope=.16){
 const geo=grid(40,7,(u,t)=>{
   const end=(1-.52*u-.41*u**7*(1-2*Math.abs(t-.5)));
   return [length*u,width*(t-.5)*end-length*u*slope,.068*length*sin(u*11.41)*u,
      col((t<.1||t>.91||u<.092||(u>.19&&u<.22))?0xf2bc59:color,.84+.18*sin(t*PI)),u,t]
 });
 const mat=m.linen.clone();
 mat.onBeforeCompile=s=>{
   s.uniforms.clock=time;
   s.vertexShader='uniform float clock;\nvarying vec2 bannerUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    bannerUV=uv;
    float wave=uv.x*13.-clock*4.+.47*sin(clock*2.)+uv.y*.94;
    transformed.z+=uv.x*(.24*sin(wave)+.148*cos(wave*.61))*min(3.7,position.x+.85);
    transformed.y+=uv.x*(.169*cos(wave*.73)+.14*cos(clock*2.));
    transformed.x-=uv.x*.18*sin(wave)*sin(wave);`);
   s.fragmentShader='varying vec2 bannerUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    // Woven zari metallic-gold temple border shimmer & grazing silk-cotton sheen
    // (strictly incident-lit so banners stay naturally dark at night)
    float zari=clamp(step(bannerUV.y,.105)+step(.905,bannerUV.y)+step(bannerUV.x,.094)+step(.19,bannerUV.x)*step(bannerUV.x,.22),0.,1.);
    float sheenB=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.4);
    float brocade=.86+.14*sin(bannerUV.x*180.)*cos(bannerUV.y*64.);
    outgoingLight*=brocade*(1.+.24*sheenB);
    outgoingLight*=mix(vec3(1.),vec3(1.32,1.10,.74)*(1.+.52*sheenB),zari);
    #include <opaque_fragment>`)
 };
 translucent(mat,{pass:.6,tint:[1.1,.95,.8]});
 const flag=mesh(at(parent,x,y,z,angle),geo,mat,false);
 flag.frustumCulled=false;
 return flag
}

// Buds of jasmine with pink lotus petals interspersed across the lintels.
export function flowers(b,x,y,z,length,sag,n,depth=0){
 const rand=dice(Math.floor(82351*x+2719*y+31211*z)),len=length/n;
 const knot=t=>v(x+length*(t-.5),y-sag*4*t*(1-t),z+depth*4*t*(1-t));
 const line=[0];
 for(let j=1;j<=96;j++)line.push(line[j-1]+knot((j-1)/96).distanceTo(knot(j/96)));
 const count=Math.ceil(line[96]/len);
 let j=1,previous=knot(0);
 for(let i=0;i<=count;i++){
   const a=line[96]*i/count;
   while(j<96&&line[j]<a)j++;
   const u=(j-1+(a-line[j-1])/(line[j]-line[j-1]))/96;
   const p=knot(u);
   const R=len*(.562+.072*rand());
   const color=i%12===0?0x9aab52:(i%9<6?0xfff2d7:0xdf7783);
   if(i)b.beam(previous,p,.004,0x644320,.004,4);
   previous=p;
   b.egg(p.x,p.y,p.z,R,R*.961,R*.966,col(color,.56+.23*rand()),null,7);
   const local=z<18.6||z>59&&z<61;
   if(local){
     // Tiny crimped florets arranged in two whorls. Lighter edges catch
     // the lamps. There is a core behind every petal when viewed in profile.
     for(let k=0;k<19;k++){
       const f=2.399963*k+.3*i,dist=R*(k<12?.9:.496),c=cos(f),s=sin(f);
       const root=v(p.x+dist*c*.57,p.y+dist*s*.57,p.z+.646*R);
       const tip=v(p.x+c*dist*1.237,p.y+s*dist*1.21,p.z+R*(.65+.355*rand()+(k<12?0:.22)));
       const across=v(R*s*.319,-R*c*.319,0.);
       const edge=tip.clone().add(across),bend=tip.clone().sub(across);
       b.face(root.clone().addScaledVector(across,.342),edge,bend,root.clone().addScaledVector(across,-.342),col(color,.845+.61*rand()),null,[.5,1.34,1.216,.62])
     }
   }
   if(i%8===1&&len>.041){
     const A=v(p.x,p.y,p.z),B=v(p.x+.024,p.y-.067,p.z+.022);
     const E=v(p.x+.067,p.y-.172,p.z+.011);
     for(let sign of [-1,1]){
       const C=v(B.x+.027*sign,B.y+.011*sign,B.z-.008);
       b.face(A,C,E,B,col(0x778137,.69+.19*sign))
     }
   }
 }
}


function walkingMaterial(m,porter=false,carrying=false){
   const material=actorMaterial(m),name='walker'+(porter?'-unloading':carrying?'-carrying':'');
   // Arms that hold a load keep their sculpted pose and ride on the chest.
   const defines={...(porter?{UNLOADING:1}:{}),...(porter||carrying?{RIGID_ARMS:1}:{})};
   material.defines={...material.defines,...defines};
   const options={
     declare:(porter?'attribute vec3 relaxed;\n':'')+'attribute vec3 gait;\n',
     slot:'float rigSlot=gait.x;',
     pastDeclare:'attribute vec3 gaitOld;\n',
     past:'float rigSlotOld=gaitOld.x;',
     pastBlend:porter?'float rigRestOld=smoothstep(0.,.5,gaitOld.z);rigOld=rigOld*(1.-rigRestOld)+rigPose(gaitOld.y)*rigRestOld;':'',
     // A porter comes to rest as the bale goes down.
     blend:porter?'float rigRest=smoothstep(0.,.5,gait.z);rigNow=rigNow*(1.-rigRest)+rigPose(gait.y)*rigRest;':'',
     before:porter?`transformed=mix(transformed,relaxed,gait.z);
       transformed.z-=.337*sin(3.14159*gait.z)*smoothstep(.19,.276,abs(position.x));`:''
   };
   material.onBeforeCompile=s=>{portrait(s,m);pose(s,options)};
   material.customProgramCacheKey=()=>name;
   material.rigShadow=shadow(name,options,defines);
   // Each walker brings their own place of a frame ago. A porter is moved
   // by the group they stand in.
   material.rigTrail=trail(options,defines,null,!porter);
   return material
}

// On shore the rescued bales become physical cargo for the market. The
// porters fan out after the pier. Their stride follows distance on each path.
export function porters(stage,m,bundle,ground){
 const cloths=[0xb6412a,0x3e7a88,0xd59326];
 const goods=[0xd3a259,0xca7435,0xd3a259];
 const paths=[
   [[11.04,100.3],[11,86],[10,81],[5.4,74],[3.49,67.52]],
   [[12.85,102.7],[12.94,86],[13.5,80],[17.4,73],[18.88,66.25]],
   [[10.98,105.4],[11.05,86.46],[13.4,81],[23,76],[26.09,69.57]]
 ];
 const mat=walkingMaterial(m,true);
 const actors=paths.map((points,k)=>{
   const body=new Batch(),cargo=new Batch();
   sailor(body,0,0,0,0,1,cloths[k],0x975133,'porter');
   const geo=rigged(body);
   sailor(body,0,0,0,0,1,cloths[k],0x975133);
   body.rig=null;
   const rest=body.build();
   geo.setAttribute('relaxed',rest.attributes.position);
   rest.dispose();
   const gait=new T.InstancedBufferAttribute(new Float32Array(3),3),gaitOld=new T.InstancedBufferAttribute(new Float32Array(3),3);
   geo.setAttribute('gait',gait);geo.setAttribute('gaitOld',gaitOld);
   const man=new T.InstancedMesh(geo,mat,1);
   man.castShadow=man.receiveShadow=true;man.customDepthMaterial=mat.rigShadow;
   man.frustumCulled=false;follow(man,mat.rigTrail);
   const group=at(stage),patch=contacts(group,1);
   patch(0,0,0,0,0,.892,.81);
   group.add(man);
   bundle(cargo,0,0,0,.577,goods[k]);
   const parcel=cargo.put(group,m.plain);follow(parcel,held);
   const path=new T.CatmullRomCurve3(points.map(([x,z])=>v(x,0,z)));
   return {group,man,parcel,gait,gaitOld,path,length:path.getLength()}
 });
 const chest=new T.Matrix4(),load=new T.Vector3(),{walk,stand}=clips;
 return (g,atSea)=>{
    for(let i=0;i<3;i++){
      const {group,man,parcel,gait,gaitOld,path,length}=actors[i];
      group.visible=!!g&&!atSea&&g.found[i];
      if(!group.visible)continue;
      const s=(g.run-g.ashore)*(1.48+.035*i);
      const u=clamp(s/length),p=path.getPointAt(u),d=path.getTangentAt(u);
      const turns=Math.min(s,length)/walk.stride,slot=slotAt(walk,turns),phase=turns*TAU;
      const drop=smooth(0,1.78,s-length);
      const bearing=Math.atan2(-d.x,-d.z);
      group.position.set(p.x,ground(p.x,p.z),p.z);group.rotation.y=bearing;
      gaitOld.setXYZ(0,gait.getX(0),gait.getY(0),gait.getZ(0));gaitOld.needsUpdate=true;
      gait.setXYZ(0,slot,slotAt(stand,g.run/stand.seconds+.31*i),drop);gait.needsUpdate=true;
      man.rotation.x=.19*sin(drop*PI);
      // Let the worker step back from the bale as it meets the ground.
      man.position.z=drop*.29;
      // The bale rides on the raised arms until it is set down.
      load.set(0,1.734,-.046).applyMatrix4(carried(slot,bone.chest,chest));
      parcel.position.set(load.x*(1-drop),mix(load.y,.035,drop),mix(load.z,-.046,drop)-.612*smooth(0,.64,drop));
      parcel.rotation.x=.023*cos(phase)*(1-drop);
      parcel.rotation.z=.013*sin(phase)*(1-drop)
    }
 }
}

