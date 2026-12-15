import * as T from 'three';
import {v,at,PI,TAU,cos,sin,col,clamp,smooth,dice,Batch,mesh,grid} from './geometry.js';
import {strew,craft} from './props.js';
import {surface} from './surface.js';
import {bellMetal,clayLamp} from './metal.js';
import {citizen,company,actorMaterial,rigged,simplify} from './cast.js';
import {levels} from './detail.js';
import {elder} from './keeper.js';
import {bone,restJoint} from './rig.js';
import rig from './rig.json';
import {sister,ferry,beat,pillar} from './home.js';
import {floatShip} from './swell.js';
import {offeringBoat} from './boita.js';
import {fishingBoat} from './strand.js';
import {flowers,cloth} from './life.js';

// Two different working poses after the boat reliefs. The hands follow the
// moving loom of the oar. Solve each elbow from its shoulder and wrist while
// the pelvis and the foot of the standing rower stay planted.
function rower(craft,m,seated){
 const outfit=new Batch(),side=seated?1:-1;
 citizen(outfit,0,0,0,0,1,seated?0xc9873d:0x328580,0xb5744a);
 const g=rigged(outfit);
 const mid=simplify(g),far=simplify(g,true);
 for(const cut of [g,mid,far]){
   cut.setAttribute('skinIndex',cut.attributes.rigBones);
   cut.setAttribute('skinWeight',cut.attributes.rigWeights)
 }
 const bones=rig.parents.map(()=>new T.Bone());
 const body=new T.SkinnedMesh(g,actorMaterial(m));
 for(const [i,parent] of rig.parents.entries()){
   const b=bones[i];b.position.copy(restJoint(i));
   if(parent<0)body.add(b);
   else{b.position.sub(restJoint(parent));bones[parent].add(b)}
 }
 body.bind(new T.Skeleton(bones));body.castShadow=body.receiveShadow=true;
 g.computeBoundingBox();
 levels(body,g.boundingBox,[[13,mid],[42,far]]);
 body.position.set(0,seated?-.443:.125,seated?1.536:-1.88);
 if(seated)for(const s of ['L','R']){
    bones[bone['thigh'+s]].rotation.x=1.53;
    bones[bone['shin'+s]].rotation.x=-1.33
 }
 craft.add(body);
 const stick=at(craft),b=new Batch(.92),axis=v(0,1,0);
 b.cyl(0,1.26,0,.032,.045,2.76,0xc58c51,10);
 b.egg(0,2.54,0,.145,.473,.046,0x874422,null,12);
 for(let i=0;i<11;i++)b.cyl(0,.61+i*.014,0,.045,.045,.012,0xe8bd7d,8);
 b.put(stick,m.rail);
 const arms=['L','R'].map((s,j)=>{
    const i=bone['arm'+s],shoulder=restJoint(i);
    const upper=restJoint(i+1).clone().sub(shoulder),lower=restJoint(i+2).clone().sub(restJoint(i+1));
    const a=upper.length(),b=lower.length(),bend=v(j?1:-1,-1.4,.34);
    const u=v(),hinge=v(),across=v(),tip=v(),q=new T.Quaternion();
    upper.normalize();lower.normalize();
    return (p,dir)=>{
      u.copy(p).addScaledVector(dir,(j?1:-1)*.135*side).sub(shoulder);
      const l=clamp(u.length(),.07,a+b-.001),x=(a*a-b*b+l*l)/(2*l);
      u.normalize();across.copy(bend).addScaledVector(u,-u.dot(bend)).normalize();
      hinge.copy(u).multiplyScalar(x).addScaledVector(across,Math.sqrt(Math.max(0,a*a-x*x)));
      const arm=bones[i].quaternion.setFromUnitVectors(upper,tip.copy(hinge).normalize());
      q.setFromUnitVectors(lower,u.multiplyScalar(l).sub(hinge).normalize());
      bones[i+1].quaternion.copy(arm).invert().multiply(q)
    }
 });
 const grip=v(),dir=v();
 return (a,power)=>{
    const reach=.276+.117*cos(a)*power;
    grip.set(.034*side,1.14+.052*sin(a),-reach);
    dir.set(side*(seated?.92:.78),-(seated?.274:.58)-.141*power*sin(a),.481*cos(a)*power).normalize();
    for(const arm of arms)arm(grip,dir);
    stick.position.copy(body.position).add(grip).addScaledVector(dir,-.205);
    stick.quaternion.setFromUnitVectors(axis,dir)
 }
}
function shuttle(world,m,time){
 const boat=at(world);
 fishingBoat(boat,m,time,2,true);
 const crew=[rower(boat,m,false),rower(boat,m,true)];
 const jars=[];
 for(let j=0;j<4;j++)jars.push({kind:'jar',x:.31*(j%2?1:-1),z:.076+.574*Math.floor(j/2),y:.12,span:.55,turn:j});
 strew(boat,m,jars,{cell:0,near:8,mid:17,far:90});
 const sacks=new Batch(.85);
 for(let i=0;i<3;i++){
    sacks.egg(.32*(i-1),.291,-.879,.205,.23,.39,0xfbd69d,null,10);
    sacks.cyl(.32*(i-1),.519,-.863,.046,.062,.095,0xab783a)
 }
 sacks.put(boat,m.bales[0]);
 return (g,t)=>{
   const {x,z,yaw}=ferry(g);
   boat.position.set(x,0,z);floatShip(boat,yaw,t,.316);
   boat.position.y*=.78;boat.rotation.z*=.71;
   const crossing=g?.part===2;
   const a=crossing?(g.run-g.began)*TAU/.74-PI/2:t*1.45;
   for(let i=0;i<2;i++)crew[i](a+.193*i,crossing?.66+g.pull*2:.097)
 }
}

function celadon(b,x,y,z,size){
 // Turned foot, thinning lip and a relief of leaves on the outside.
 const profile=[[0,0],[.078,0],[.079,.014],[.072,.02],[.132,.045],[.194,.098],[.232,.164],[.234,.172],[.227,.176],[.213,.157],[.17,.095],[.119,.059],[.073,.041],[0,.041]];
 const shape=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),48);
 b.add(shape,x,y,z,size,size,size,0x96bf9c,null,false);shape.dispose();
 for(let i=0;i<24;i++){
    const a=i*TAU/24,r=.168*size;
    b.egg(x+r*sin(a),y+.078*size,z+r*cos(a),.013*size,.062*size,.008*size,0x7da684,[.824,a,0,'YXZ'],6)
 }
}
function quay(world,m,clock,glaze){
 const bricks=new Batch(1.19),timber=new Batch(1.8),ties=new Batch(.5),brass=new Batch(),bowls=new Batch();
 const rand=dice(3007),x=-14.5;
 bricks.box(x,.162,89.82,4.64,2.44,12.76,0x93614c);
 for(let j=0;j<43;j++)for(let i=0;i<9;i++){
   const X=x+(i-4)*.51,z=83.52+j*.296;
   bricks.box(X,1.415+.005*rand(),z,.505,.116,.29,col(0xfad8b3,.81+.39*rand()),[0,.012*(rand()-.5),0])
 }
 for(const s of [-1,1])for(let i=0;i<6;i++){
    const z=84.52+i*2.218,X=x+s*2.317;
    timber.cyl(X,.256,z,.158,.128,3.79+.28*rand(),0x9d6847,11);
    for(let n=0;n<6;n++)ties.cyl(X,1.72+n*.046,z,.159,.158,.043,0xe0b880,11);
    if(i%2===0)timber.beam(v(X,1.242,z),v(X,.222,z+2.26),.096,0x975f3d)
 }
 const goods=[];
 for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const X=-15.92+k*.62,z=90.25+j*.699;
    goods.push({kind:'jar',x:X,y:1.474,z,span:.717,turn:rand()*TAU});
    for(let q=0;q<3;q++)ties.cyl(X,1.848+q*.021,z,.28,.278,.016,0xd0a55c,13)
 }
 strew(world,m,goods,{cell:0,near:9,mid:27,far:106});
 // The scale is side-on to the arriving boat. Each brass pan hangs
 // vertically as the beam rocks. The stone weights settle it one at a time.
 const bx=-15.48,bz=86.83,table=2.286;
 timber.box(bx,table-.049,bz,1.16,.1,2.08,0xad7139);
 for(const s of [-1,1])for(const k of [-1,1])timber.box(bx+.461*s,table-.452,bz+.88*k,.096,.83,.085,0x633818);
 timber.cyl(bx-.215,2.91,bz,.081,.063,1.38,0x9e6a36,12);
 timber.beam(v(bx-.22,3.563,bz),v(bx+.24,3.563,bz),.06,0x6c4525);
 const pivot=at(world,bx+.087,3.448,bz),pans=[];
 brass.box(0,0,0,.064,.043,1.61,0xb68a41);
 brass.beam(v(0,-.12,0),v(0,.272,0),.022,0xf0b85a,.011);
 for(const i of [-1,1]){
   const pan=at(pivot,0,-.014,i*.74),metal=new Batch(),load=new Batch();
   pans.push(pan);
   metal.cyl(0,-.651,0,.101,.273,.043,0xc99142,28);
   for(let j=0;j<3;j++)metal.beam(v(),v(.259*cos(j*TAU/3),-.632,.259*sin(j*TAU/3)),.005,0xe5bb7d,.005,4);
   metal.put(pan,m.rail);
   if(i===1){celadon(load,0,-.626,0,1);load.put(pan,glaze)}
 }
 const weights=[-.11,.11].map((z,i)=>{
    const b=new Batch();b.cyl(0,.072,z,.085,.066,.144,0xb09378,12);
    b.cyl(0,.163,z,.031,.041,.042,0xe3b775,10);return b.put(pans[0],m.rock)
 });
 brass.put(pivot,bellMetal(m));
 for(let j=0;j<5;j++)celadon(bowls,bx+.22,table+j*.048,bz-.58,.863);
 bowls.put(world,glaze);
 bricks.put(world,surface(m,'laterite',2.31,.64));
 timber.put(world,m.wood);ties.put(world,m.rail,false);
 cloth(world,m,clock,x-2.28,4.91,84.49,2.97,.76,.033,0x8e2b1f,.09);
 const pole=new Batch();pole.cyl(x-2.28,3.06,84.49,.085,.049,4.25,0xbb8b54,10);pole.put(world,m.wood);
 return g=>{
   const n=g?.part===3?g.hits:g?.crossed?2:0;
   const tilt=g?.part===3?.21*beat(g).needle:n===2?0:-.188;
   pivot.rotation.x=tilt;
   for(let j=0;j<2;j++){pans[j].rotation.x=-tilt;weights[j].visible=j<n;weights[j].position.y=-.626}
 }
}

 function kitchen(root,m,clock,fire){
 const stone=new Batch(1.4),timber=new Batch(2),straw=new Batch(1.27),metal=new Batch(),food=[],pots=[],utensils=[],flames=[];
 const rng=dice(6117);
 // Deep well, courses of cut voussoirs, sheave and rope.
 const well=at(root,68,5.051,34),ring=new Batch(1.43);
 for(let j=0;j<5;j++)for(let i=0;i<24;i++){
    const a=TAU*(i+(j%2)/2)/24;
    ring.box(.97*cos(a),.107+j*.207,.97*sin(a),.257,.201,.333,col(0xf6e3c7,.73+.48*rng()),[0,-a-PI/2,0])
 }
 ring.cyl(0,.021,0,.86,.853,.079,0x16252c,36);ring.put(well,m.rock);
 const supports=new Batch();
 for(const i of [-1,1])supports.cyl(i*1.05,1.52,0,.094,.065,3.12,0x80451d,12);
 supports.beam(v(-1.26,3.001,0),v(1.26,3.001,0),.069,0x95612e);
 supports.cyl(0,2.914,0,.204,.204,.124,0xa98450,24,[0,0,PI/2]);supports.put(well,m.rail);
 const jar=at(well,0,.119,.19),rope=new Batch(.54);
 strew(jar,m,[{kind:'jar',x:0,y:0,z:0,span:.51}],{cell:0,near:9,mid:24,far:88});
 for(let i=0;i<3;i++)rope.cyl(.009*cos(i*2.09),-.5,.01*sin(i*2.09),.01,.01,1,0xd7af79,5);
 const cord=rope.put(at(well,0,2.96,.19),m.rail);
 // Open-sided cookhouse. A hot pot, an idle hearth, fresh ginger,
 // baskets and water jars. The middle fire takes a fresh charge of rice.
 const X=79,Z=37,Y=5.05;
 for(const b of [stone,timber,straw,metal])b.frame(X,Y,Z);
 stone.box(0,.085,0,9.05,.17,4.51,0xe7cab3);
 for(let j=0;j<3;j++)for(const s of [-1,1]){
    const x=(j-1)*4.21;
    timber.cyl(x,1.512,s*2.06,.109,.082,3.07,0x926538,12);
    timber.beam(v(x,2.956,s*2.06),v(x,4.215,0),.098,0xa78259);
    timber.beam(v(x,1.939,s*2.06),v(x+(x>0?-1:1),2.91,s*2.06),.076,0x96774d);
    if(j===1){
       timber.beam(v(-4.63,2.942,s*2.06),v(4.63,2.942,s*2.06),.109,0x916238);
       const roof=grid(44,9,(u,t)=>[(u-.5)*9.84,4.31-1.64*t-.118*sin(t*PI)+.053*sin(10*u),s*2.88*t,null,u*6.3,t*2.24]);
       straw.add(roof,0,0,0,1,1,1,0xe4b77e,null,false);roof.dispose();
       for(let l=0;l<287;l++){
          const x=-4.9+l*.034;
          straw.beam(v(x,2.87,s*2.55),v(x+.094*rng(),2.51+.18*rng(),s*(2.89+.085*rng())),.023,0xe0bb85,.006,3)
       }
    }
 }
 timber.beam(v(-5,4.281,0),v(5,4.281,0),.121,0x996238);
 for(let j=0;j<3;j++){
   const x=(j-1)*1.94,z=.78;
   for(let k=0;k<9;k++){
      const a=TAU*k/9;
      stone.box(x+.433*cos(a),.357,z+.433*sin(a),.212,.38,.271,0xb27c53,[0,-a,0])
   }
   for(let k=0;k<4;k++){
      timber.beam(v(x-.22+k*.112,.212,z+1.009),v(x,.25,z-.18),.061,0x61351b);
      flames.push([X+x-.2+.13*k,Y+.316,Z+z+.54,.98])
   }
   pots.push({kind:'pot',x:X+x,y:Y+.514,z:Z+z,span:1.044});
   clayLamp(metal,x+.706,.166,z+.82,.134);
   flames.push([X+x+.706,Y+.304,Z+z+.82,.67]);
   utensils.push({kind:'spoon',x:X+x+.69,y:Y+.174,z:Z+.53,span:.493,turn:1.35});
   for(let i=0;i<2;i++)food.push({kind:'hamper',x:X+(j===0?-3.51:3.52),y:Y+.172,z:Z+(j===2?-1.4:.61)+.84*i,span:.762,turn:i})
 }
 for(let i=0;i<22;i++)food.push({kind:i%3===0?'ginger':'onion',x:82.51+.203*cos(i*2.4),y:5.672+.085*rng(),z:37.61+.24*sin(i*2.4),span:.141,turn:i*1.02});
 // Fire-blackened terracotta cooking cauldrons: heavy wood-smoke soot around
 // the rounded belly over the flames, warm terracotta slip at the lip, and
 // direct flickering hearth under-glow from the embers beneath each pot.
 const cookPot=craft(m).clone();
 cookPot.customProgramCacheKey=()=>'kitchen-cookpot';
 cookPot.onBeforeCompile=s=>{
   s.uniforms.time=clock;
   s.vertexShader='varying vec3 potWorld, potNorm;\n'+s.vertexShader.replace('#include <project_vertex>',`
     potWorld=(modelMatrix*vec4(transformed,1.)).xyz;
     potNorm=normalize(mat3(modelMatrix)*objectNormal);
     #include <project_vertex>`);
   s.fragmentShader='uniform float time;varying vec3 potWorld, potNorm;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       float h=potWorld.y-${(Y+.514).toFixed(3)};
       float soot=1.-smoothstep(.04,.72,h+.08*sin(potWorld.x*11.+potWorld.z*9.));
       diffuseColor.rgb*=mix(vec3(1.02,.70,.50),vec3(.13,.095,.075),soot*.88);`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=clamp(mix(roughnessFactor*.84,.96,1.-smoothstep(.06,.68,potWorld.y-${(Y+.514).toFixed(3)})),.35,.98);`)
     .replace('#include <opaque_fragment>',`
       float low=1.-smoothstep(.0,.42,potWorld.y-${(Y+.514).toFixed(3)});
       float under=smoothstep(.45,-.35,potNorm.y);
       float pulse=.84+.16*sin(time*7.3+potWorld.x*4.)*cos(time*11.1+potWorld.z*3.);
       outgoingLight+=vec3(1.,.32,.05)*low*under*.24*pulse;
       #include <opaque_fragment>`);
 };
 strew(root,m,pots,{cell:0,far:86,material:cookPot});
 strew(root,m,food,{cell:0,far:86});strew(root,m,utensils,{cell:0,far:47});
 // Glowing hardwood charcoal ember beds inside the three clay hearths.
 const coals=new Batch();
 for(let j=0;j<3;j++){
   const x=(j-1)*1.94,z=.78;
   for(let k=0;k<11;k++){
     const a=k*2.399,r=.06+.23*Math.sqrt(k/11);
     coals.egg(X+x+r*cos(a),Y+.205+.024*rng(),Z+z+r*sin(a),.078+.035*rng(),.042,.068+.03*rng(),0x3a180d,[rng()*.5,a,0],6);
   }
 }
 const coalMat=new T.ShaderMaterial({uniforms:{time:clock},
   vertexShader:`varying vec3 wp;varying vec3 wn;
     void main(){wp=(modelMatrix*vec4(position,1.)).xyz;wn=normalize(mat3(modelMatrix)*normal);
       gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
   fragmentShader:`uniform float time;varying vec3 wp;varying vec3 wn;
     void main(){
       float crack=.5+.5*sin(wp.x*27.+wp.z*23.)*cos(wp.x*19.-wp.z*31.+wp.y*17.);
       float breath=.74+.26*sin(time*3.8+wp.x*5.1)+.12*cos(time*8.7+wp.z*6.3);
       float heat=smoothstep(.16,.84,crack)*breath*(.55+.45*max(0.,wn.y));
       vec3 ash=vec3(.07,.045,.035);
       vec3 ember=mix(vec3(1.15,.16,.02),vec3(2.8,.86,.16),pow(heat,1.6));
       gl_FragColor=vec4(mix(ash,ember,heat),1.);
     }`});
 const emberMesh=coals.put(root,coalMat,false,false);emberMesh.userData.noMirror=true;
 // Warm flickering hearth light illuminating the thatch underside, timber rafters & cooks.
 const hearthLight=new T.PointLight(0xff761e,3.8,11.5,1.6);
 hearthLight.position.set(X,Y+1.22,Z+.92);
 root.add(hearthLight);
 for(const mesh of [stone.put(root,m.rock),timber.put(root,m.wood),straw.put(root,m.thatch),metal.put(root,bellMetal(m))])mesh.userData.noMirror=true;
 const cook=at(root);fire(cook,flames,clock,{value:6});
 // Sunlit curling hearth steam plumes billowing from the simmering rice pots.
 const steam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{time:clock,boiling:{value:0}},
   vertexShader:`uniform float time, boiling;
   varying vec2 p; varying float alpha, seed, life;
   void main(){
      float i=float(gl_InstanceID),t=fract(time*.28+i*.61803);
      seed=i*1.73;life=t;
      vec3 o=vec3(79.+1.94*(mod(i,3.)-1.)+.14*sin(i*93.+t*3.7)+t*t*.48,6.36+t*2.05,37.78+.18*cos(i*17.+t*4.5));
      vec4 eye=viewMatrix*modelMatrix*vec4(o,1.);
      p=uv-.5;alpha=.175*(1.-t)*smoothstep(.0,.22,t)*(1.+boiling);
      eye.xy+=position.xy*(.34+t*1.12);
      gl_Position=projectionMatrix*eye;
   }`,fragmentShader:`uniform float time;varying vec2 p;varying float alpha, seed, life;
   void main(){
      float r2=dot(p,p);
      float curl=.5+.5*sin(p.x*11.+seed+life*4.5+sin(p.y*9.-time*1.8+seed));
      float wisp=.55+.45*cos(p.y*13.-p.x*7.+seed*2.-time*1.3);
      float density=exp(-r2*15.5)*smoothstep(.24,.04,r2)*(.58+.52*curl*wisp);
      vec3 lit=mix(vec3(.82,.80,.78),vec3(1.16,.98,.79),smoothstep(-.35,.38,p.x+p.y*.55));
      gl_FragColor=vec4(lit,alpha*density);
   }`
 }),66);
 steam.frustumCulled=false;steam.userData.noMirror=true;root.add(steam);
 return (g,t)=>{
   const lift=g?.part===5?g.hits/2:g?.part===6?1:0;
   jar.position.y=.087+1.29*lift+.021*sin(3*t);
   cord.scale.y=2.98-jar.position.y-.468;
   const boil=g?.poured?2*(1-smooth(1,7,g.run-g.poured)):0;
   steam.material.uniforms.boiling.value=boil;
   hearthLight.intensity=(3.6+boil*.9)*(.88+.12*sin(t*7.8)+.06*cos(t*13.4))
 }
}
export function landing(world,m,clock,ground,fire,palm){
 // 13th-century Song / Longquan celadon stoneware (excavated at Khalkattapatna):
 // thick glassy translucent jade glaze pooling darker in carved lotus flutes,
 // thinning pale along the lip, delicate hairline crazing, and unglazed stoneware foot.
 const glaze=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.14,metalness:.02,
   clearcoat:1.,clearcoatRoughness:.055,reflectivity:.95,ior:1.54,side:T.DoubleSide});
 glaze.customProgramCacheKey=()=>'song-celadon';
 glaze.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 celUv;varying vec3 celWorld;\n'+s.vertexShader
     .replace('#include <begin_vertex>',`#include <begin_vertex>
       celUv=uv;celWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
   s.fragmentShader='varying vec2 celUv;varying vec3 celWorld;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       float isBowl=smoothstep(.41,.48,vColor.g);
       float foot=(1.-smoothstep(.085,.155,celUv.y))*isBowl;
       float rim=exp(-pow((celUv.y-.495)/.055,2.))*isBowl;
       float pool=isBowl*(smoothstep(.65,.95,celUv.y)+smoothstep(.16,.38,celUv.y)*(1.-smoothstep(.38,.48,celUv.y))*.55);
       float c1=sin(celWorld.x*165.+sin(celWorld.z*140.+celWorld.y*120.));
       float c2=cos(celWorld.z*175.-sin(celWorld.x*150.-celWorld.y*130.));
       float crackle=smoothstep(.92,.995,abs(c1*c2))*(1.-smoothstep(.5,3.8,length(vViewPosition)));
       vec3 jade=diffuseColor.rgb*mix(vec3(.78,.99,.87),vec3(.50,.76,.64),clamp(pool*.78,0.,1.));
       jade=mix(jade,vec3(.74,.87,.76),rim*.38);
       jade*=1.-crackle*.11;
       vec3 biscuit=vec3(.56,.48,.40);
       diffuseColor.rgb=mix(jade,biscuit,foot);`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       float footR=(1.-smoothstep(.085,.155,celUv.y))*smoothstep(.41,.48,vColor.g);
       roughnessFactor=mix(roughnessFactor,.86,footR);`)
     .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
       #ifdef USE_CLEARCOAT
       material.clearcoat*=mix(1.,smoothstep(.095,.16,celUv.y),smoothstep(.41,.48,vColor.g));
       #endif`);
 };
 const weigh=quay(world,m,clock,glaze),cook=kitchen(world,m,clock,fire),row=shuttle(world,m,clock);
 const tapoi=at(world),body=new Batch();
 citizen(body,0,0,0,0,1,0x206f70,0xa36b47,'sister');
 const greet=elder(tapoi,m,body);
 tapoi.scale.set(.956,.965,.961);
 const model=offeringBoat().put(palm,m.plain,false);
 model.position.y=-.024;model.scale.setScalar(.305);model.rotation.y=-1.032;
 const bench=at(world,-16.972,ground(-16.972,71.06)+.018,71.06,.741),table=new Batch();
 table.box(0,.648,0,.798,.059,1.12,0xd2a66e);
 for(const x of [-.315,.315])for(const z of [-.445,.445])table.cyl(x,.314,z,.048,.056,.627,0x9a7855);
 for(let i=0;i<5;i++)table.cyl(.237+.047*(i%2),.702+.04*Math.floor(i/2),0,.025,.019,.887,0xc7be77,9,[PI/2,.014*i,0]);
 table.put(bench,m.wood);
 const assembling=model.clone();bench.add(assembling);
 assembling.position.set(0,.676,0);assembling.scale.setScalar(.739);assembling.rotation.y=0;
 const lashings=new Batch();
 for(let j=0;j<2;j++)for(let k=0;k<4;k++){
    const hoop=new T.TorusGeometry(.097,.0053,6,16);
    lashings.add(hoop,0,.754,(j?1:-1)*(.106+.011*k),.856,.498,1,k%2?0xbb342a:0xc48036);
    hoop.dispose()
 }
 const tied=lashings.put(bench,m.rail);
 const dish=new Batch(),garden=new Batch(.66);
 celadon(dish,0,0,0,.439);
 const bowl=dish.put(palm,glaze,false);
 const jug=at(palm);strew(jug,m,[{kind:'jar',x:0,y:-.018,z:0,span:.235,turn:.76}],{far:0,shadow:false});
 const buds=at(palm);
 for(let j=0;j<6;j++)flowers(garden,-.029,.012+.012*j,-j*.011,.188,.06,.188/.014);
 garden.put(buds,m.plain,false);
 const wreath=at(world,pillar[0],5.62,0);
 const jasmine=new Batch();
 for(let j=0;j<3;j++)flowers(jasmine.frame(0,0,0,PI/2),0,.47+.073*j,1.26,2.441,.337,57,.081);
 jasmine.put(wreath,m.plain,false);
 const station=at(world);
 company(station,m,clock,[[-16.191,1.48,88.39,-2.125,1,1.1],[80.39,5.239,36.42,PI,.947,2],[76.7,5.24,36.84,2.87,1,1.06],[70,5.062,32.16,2.54,.92,2.7],[139.1,5.18,-6.83,-2.62,.975,1.2]],null,2);
 return (g,t)=>{
    row(g,t);weigh(g);cook(g,t);
    const late=g?.part===10||g?.part===11&&g?.z<84;
    const [x,z]=late?[-18.57,70.822]:sister;
    const close=!!g&&Math.hypot(g.x-x,g.z-z)<6;
    tapoi.position.set(x,ground(x,z),z);
    tapoi.rotation.y=close?Math.atan2(x-g.x,z-g.z):late?-PI/2:PI;
    greet(t,close,g?.part===1?g.run-g.began:99);
    wreath.visible=!!g?.garland;
    bowl.visible=g?.part===4;jug.visible=g?.part===5||g?.part===6;buds.visible=g?.part===7;
    assembling.visible=g?.part!==11&&g?.release==null;
    tied.visible=assembling.visible&&g?.part===10&&g.hits>0;
    model.visible=g?.part===11;
    return bowl.visible||jug.visible||buds.visible||model.visible
 }
}

