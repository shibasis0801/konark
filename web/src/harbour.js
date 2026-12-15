import {landing} from './landing.js';
import {incense} from './incense.js';
import {dyedCotton,marketStall,stalls} from './market.js';
import {strew,craft} from './props.js';
import {surface} from './surface.js';
import {panels,levels} from './detail.js';
import * as T from 'three';
import {v,Batch,grid,at,mesh,dice,col,TAU,PI,mix,smooth,clamp,cos,sin} from './geometry.js';
import {floorRise,carving} from './plan.js';
import {height} from './coast.js';
import {citizen as sailor,company} from './cast.js';
import {cloth,flowers,travellers,porters} from './life.js';
import {parcels,hearth,shrine} from './navigation.js';
import {lightLevel,shore} from './sea.js';
import {elder} from './keeper.js';
import {hand} from './hand.js';
import {lamps} from './firelight.js';
import {flotilla} from './boita.js';
import {floatShip} from './swell.js';
import {rescue} from './rescue.js';

export function ground(x,z){
 if(z>=82&&z<96.5&&Math.abs(x+14.5)<2.55)return Math.max(1.474,height(x,z)+.04);
 if(z>83.8&&Math.abs(x-12)<2.25)return Math.max(1.42,height(x,z)+.045);
 if(z>56&&Math.abs(x)<100)return height(x,z)+.04;
 return (Math.abs(x-10)>89?height(x,z):5)+.065+floorRise(x,z)
}
import {bellMetal,tallLamp as brazier,clayLamp,oilBowl} from './metal.js';
export function fire(group,points,time,ignition){
 // Multi-zone turbulent blackbody oil-lamp flame & scattering halo billboard.
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 geo.instanceCount=points.length;
 geo.setAttribute('wick',new T.InstancedBufferAttribute(new Float32Array(points.flatMap(a=>a.slice(0,4))),4));
 geo.setAttribute('delay',new T.InstancedBufferAttribute(new Float32Array(points.map(a=>a[4]??-5)),1));
 const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{time,ignition},vertexShader:`
       attribute vec4 wick;
       attribute float delay;
       uniform float time,ignition;
       varying float spark,phase,seed;
       varying vec2 tex;
       void main(){
         vec4 p=modelViewMatrix*vec4(wick.xyz,1.);
         seed=fract(sin(wick.x*127.1+wick.z*311.7+wick.y*74.7)*43758.5453);
         phase=seed*62.83+time*(7.4+3.2*seed);
         spark=smoothstep(delay,delay+.23,ignition);
         float breath=1.+.075*sin(phase)+.055*cos(1.73*phase+seed*9.)+.032*sin(3.1*phase);
         float scale=wick.w*breath;
         p.xy+=(position.xy+vec2(0.,.055))*scale*2.9;
         gl_Position=projectionMatrix*p;tex=uv-.5;
       }`,
    fragmentShader:`
       varying float spark,phase,seed;
       varying vec2 tex;
       float fHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
       float fNoise(vec2 p){
         vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
         return mix(mix(fHash(i),fHash(i+vec2(1.,0.)),f.x),mix(fHash(i+vec2(0.,1.)),fHash(i+1.),f.x),f.y);
       }
       void main(){
          vec2 p=tex;
          float d=length(p);
          float h=clamp((p.y+.058)/.185,0.,1.5);
          // Rising buoyant turbulence & gentle breeze curl unique to each lamp
          float n1=fNoise(vec2(p.x*22.+seed*11.,p.y*28.-phase*1.15))-.5;
          float n2=fNoise(vec2(p.x*46.-seed*7.,p.y*58.-phase*2.1))-.5;
          float sway=(.145*sin(phase*.78+h*3.6)+.085*cos(phase*1.45-h*6.2)+(n1*.22+n2*.11))*max(0.,p.y+.035);
          vec2 q=vec2(p.x+sway,p.y);
          // Natural teardrop taper narrowing to licking turbulent tongues at the tip
          float width=mix(1.,1.+max(0.,q.y)*17.5,.85)*(1.-.18*n1*smoothstep(.25,1.0,h));
          float shape=length(vec2(q.x*3.35*width,(q.y-.006)*.84+n2*.008*h));
          // Three physical blackbody combustion zones:
          // 1) Oxygenated cobalt-blue reaction base right above the cotton wick
          float blueBase=1.-smoothstep(.005,.029,length((q+vec2(0.,.033))*vec2(2.4,2.2)));
          // 2) Incandescent white-gold inner core
          float core=1.-smoothstep(.003,.030,length((q+vec2(0.,.018))*vec2(2.75,1.45)+vec2(n1*.004,0.)));
          // 3) Turbulent glowing amber-orange mantle & crimson-gold licking tip
          float mantle=pow(1.-smoothstep(.002,.064,shape+n1*.011*smoothstep(.15,.95,h)),.78);
          float tipLick=smoothstep(.45,1.15,h)*(1.-smoothstep(.0,.052,shape+n2*.014));
          // Soft atmospheric light scatter halo around the flame
          float halo=exp(-d*11.5)*.38+exp(-d*26.)*.34;
          vec3 c=vec3(1.18,.31,.032)*halo;
          c+=vec3(1.95,.46,.042)*mantle*1.65;
          c+=vec3(1.25,.16,.012)*tipLick*1.1;
          c+=vec3(4.1,2.65,.98)*core;
          c=mix(c,vec3(.14,.28,.96)+.42*c,blueBase*.82);
          // Occasional tiny detached flame-tip spark dancing upward
          float sparkDot=1.-smoothstep(.004,.014,length(q-vec2(n1*.025,.085+.04*fract(phase*.15+seed))));
          c+=vec3(2.4,.85,.18)*sparkDot*smoothstep(.2,.8,sin(phase*1.7+seed*19.));
          gl_FragColor=vec4(c,spark*(1.-smoothstep(.34,.499,d)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
       }`
 });
 const obj=mesh(group,geo,mat,false,false);obj.frustumCulled=false;obj.renderOrder=7;
}
export function harbour(scene,world,ships,m,time,camera){
 m.tentLights={value:[]};
 const wood=new Batch(2),details=new Batch(),clothwork=new Batch(2.5),metal=new Batch(),petals=new Batch();
 const r=dice(20175),lit=lamps,points=[];
 // Centimetre-scale, static occlusion on the pier. The larger sky field
 // cannot resolve the contact between a jar's foot and a single plank.
 const w=300,h=1680,shade=new Uint8Array(w*h).fill(255);
 function imprint(x,z,a,b,depth=.77,flat=1){
   const X=(x-9.5)*60,Z=(z-83.4)*60,A=60*a,B=60*b;
   for(let j=Math.max(0,Math.floor(Z-2*B));j<Math.min(h,Z+2*B);j++){
     for(let i=Math.max(0,Math.floor(X-2*A));i<Math.min(w,X+2*A);i++){
       const k=j*w+i,d=((i+.5-X)/A)**(flat*2)+((j+.5-Z)/B)**(flat*2);
       shade[k]=Math.round(shade[k]*(1-depth*Math.exp(-1.6*d)))
     }
   }
 }
 const occlusion=new T.DataTexture(shade,w,h,T.RedFormat);
 occlusion.generateMipmaps=true;occlusion.minFilter=T.LinearMipmapLinearFilter;
 occlusion.magFilter=T.LinearFilter;occlusion.needsUpdate=true;
 const pier=m.wood.clone(),woodShader=m.wood.onBeforeCompile;
 pier.onBeforeCompile=s=>{
   woodShader(s);s.uniforms.prints={value:occlusion};
   s.fragmentShader='uniform sampler2D prints;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(lumber.z>83.4 && lumber.z<111.4 && lumber.y>1.29 && lumber.y<1.46){
        vec2 deckUV=(lumber.xz-vec2(9.5,83.4))/vec2(5.,28.);
        outgoingLight*=.089+.911*texture2D(prints,deckUV).r;
      }
      #include <opaque_fragment>`)
 };
 const floatLights=flotilla(scene,m,time);
 const walk=travellers(world,m,time);
 const brass=bellMetal(m);
 const stage=at(world);
 // Two low timber landings outside the marked approach. The legs continue
 // below the trough. Keep the playable jetty and its original collision.
 const abutments=new Batch(1.88),goods=[];
 for(const x of [28]){
   const start=shore(x)+2.5;
   abutments.box(x,.057,start-2.38,2.63,1.84,2.36,0xf0daca);
   for(let j=0;j<3;j++){
     const z=start+2.21*j;
     goods.push({kind:'posts',x,y:-2.35,z,squash:[.989,1,.715]},
       {kind:'boards',x,y:.927,z,turn:PI*(j%2),squash:[1,1,1.006]});
   }
   goods.push({kind:'jar',x:x+.61,y:1.007,z:start+2.28,span:.573,turn:.36},
     {kind:'jar',x:x+.59,y:1.007,z:start+1.715,span:.467,turn:-.25});
 }
 abutments.put(stage,surface(m,'seawall',1.72,.71));
 goods.push({kind:'jar',x:10.62,y:1.42,z:97.41,span:.622,turn:1.15},
   {kind:'ewer',x:10.53,y:1.42,z:97.98,span:.582,turn:1.58},
   {kind:'cup',x:10.95,y:1.42,z:97.81,span:.303});
 strew(stage,m,goods,{near:6,mid:20,far:118,cell:16});
 const rough=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79,
    normalMap:m.tex.patina,normalScale:new T.Vector2(.65,.65)});
 rough.onBeforeCompile=s=>{
   s.uniforms.wear={value:m.tex.grain};s.uniforms.canvasWeave={value:m.tex.linen};
   s.vertexShader='varying vec3 thrown;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     thrown=position;
     vNormalMapUv=vec2(position.x+position.z*.67,position.y-position.z*.579);
   `);
   s.fragmentShader='varying vec3 thrown; uniform sampler2D wear, canvasWeave;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=vec2(thrown.x+thrown.z*.576,thrown.y-thrown.z*.329);
     float flecks=texture2D(wear,p*5.38).r;
     float salt=texture2D(wear,p*.837).g;
     float string=texture2D(canvasWeave,p*1.258).r;
     float band=cos(thrown.y*573.+.92*sin(thrown.x*23.6)+salt);
     float rings=band*(1.-smoothstep(.002,.008,fwidth(thrown.y)));
     diffuseColor.rgb*=vec3(.924,1.,1.02)*(.486+.74*salt+.61*flecks+.625*string+.054*rings);
     if(thrown.z>83.4 && thrown.z<111.){
       vec2 uv=vec2(thrown.x+thrown.z*.724,thrown.y-thrown.z*.65);
       float ochre=texture2D(wear,uv*.89).r;
       float fiber=texture2D(canvasWeave,uv*2.14).b;
       float grit=texture2D(wear,uv*7.53).g;
       float basal=smoothstep(1.418,1.73,thrown.y+.073*ochre);
       float wash=smoothstep(.11,.349,ochre*.626+grit*.415);
       vec3 tint=diffuseColor.rgb;
       tint=mix(tint,vec3(dot(tint,vec3(.31,.55,.14)))*vec3(1.22,.943,.739),.28+.46*wash);
       diffuseColor.rgb=tint*(.28+.63*basal)*(.434+1.5*ochre+.99*grit+.63*fiber+.081*rings);
     }
   `)
 };
 const deckLit={value:-1};
 for(const ship of ships){
   const posts=new Batch();
   const lamps=[];
   for(const dir of [-1,1]){
     for(const [x,y,z] of [[2.78,2.51,5.86],[2.167,2.78,-7.69]]){
       posts.cyl(dir*x,y-.599,z,.046,.039,1.43,0xcf9042,7);
       posts.cyl(dir*x,y+.056,z,.138,.179,.157,0x9e4f12,13);
       posts.cyl(dir*x,y+.142,z,.177,.18,.027,0xffca61,14);
       lamps.push([dir*x,y+.215,z,1.17,.21])
     }
   }
   posts.put(ship,brass,false);fire(ship,lamps,time,deckLit)
 }
 // A lashed pier. The top courses merge into the rising beach.
 const facing=new Batch(2),under=new Batch(2);
 for(let j=0;j<96;j++){
   const z=83.7+j*.287,h=1.417+(r()-.5)*.022;
   const span=4.27+.13*r(),width=.268+.009*r(),color=col(0xf6cf9a,.66+.43*r()),angle=.003*sin(j*2);
   under.box(12,h-.079,z,span,.15,width,color,[0,angle,0]);
   // Worn arrises, a slightly bowed top, and broken corners. Orient the UVs
   // along each board and keep the same area of timber across the bevel.
   const profile=[[0,-.149],[0,-.022],[.004,-.011],[.011,-.006],[.021,-.004],[width*.5,-.003],
      [width-.021,-.004],[width-.011,-.006],[width-.004,-.011],[width,-.022],[width,-.149]];
   const board=grid(26,profile.length-1,(u,t,i,k)=>{
     const [run,base]=profile[k],x=(u-.5)*span;
     const loss=Math.pow(.5+.5*sin(j*13.53+i*1.337+k*1.27),6);
     const edge=Math.min(i,26-i),notch=edge===0?.014*loss:edge===1?.003*loss:0;
     const y=base-.003*loss+.0025*sin(4.8*u+j*1.12)-notch;
     const d=width*.5-run+(k===0||k===10?0:.002*sin(i*5.21+j));
     return [x,y,d,col(0xffffff,(.76+.24*smooth(-.023,-.004,y))*(1.-.081*loss)),(x+12)/2,(z+d)/2]
   });
   facing.add(board,12,h,z,1,1,1,color,[0,angle,0],false,1,1,true);board.dispose();
   for(let k of [-1,1])for(const dx of [.9,1.78])details.cyl(12+dx*k,h,z,.023,.024,.012,0x36261e,10)
 }
 const planks=facing.put(stage,pier);
 planks.geometry.computeBoundingBox();
 levels(planks,planks.geometry.boundingBox,[[15,under.build()]]);
 for(let s of [-1,1]){
   for(let dx of [.9,1.78])wood.box(12+s*dx,1.149,97.13,.16,.36,27.7,0x856441);
   for(let j=0;j<=10;j++){
     const x=12+1.985*s,z=84+j*2.665;
     wood.cyl(x,.31,z,.162,.149,4.23,0xd6ab72,28);
     wood.cyl(x,2.432,z,.149,.137,.014,0xbf9563,28);
     for(let k=0;k<6;k++){
        const a=k*2.4+j,d=.07+.043*sin(k*2.7);
        const start=v(x+.139*sin(a),2.439,z+.139*cos(a));
        details.beam(start,v(x+d*sin(a+.018),2.439,z+d*cos(a+.018)),.0019,0x442816,.00029,4)
     }
     imprint(x,z,.471,.453,.86);imprint(x,z,.227,.227,.95);
     const coil=grid(9,122,(u,t)=>{
       const a=TAU*(4.4+.41*cos(j*17+s))*t+s*j,k=TAU*u;
       const d=.168+.025*cos(k)+.002*sin(a*15+2*k);
       return [x+d*cos(a),2.053+.241*t+.025*sin(k)+.01*sin(a+j),z+d*sin(a)]
     });
     details.add(coil,0,0,0,1,1,1,col(0x996c40,.86+.21*sin(j*145-s)));coil.dispose();
     for(let i=0;i<3;i++){
       const a=i*.218+.05,x1=x-.15*s;
       details.beam(v(x1,2.273,z-.072+a*.18),v(x1-.039*s,2.071,z+.041+a*.14),.018,0xc0985e,.019,7)
     }
     if(j<10)for(let k=0;k<3;k++){
        const strand=grid(6,113,(u,t)=>{
          const twist=TAU*(k/3+12.27*t);
          const a=TAU*u,r=.021+.0019*sin(47*t+5*k);
          const sag=(.271+.028*cos(j*2.46+s))*sin(t*PI);
          return [x+.018*cos(twist)+r*cos(a),2.218-sag+.018*sin(twist)+r*sin(a),z+t*2.665]
        });
        details.add(strand,0,0,0,1,1,1,[0xae8149,0xc79a58,0x8c653e][k]);strand.dispose()
     }
     const edge=height(x,z);
     for(let n=0;n<23&&edge<1.1;n++){
       const a=n*2.4+j*2.31,h=.012+.015*(1+sin(17*n+j));
       details.egg(x+.152*sin(a),.422+.46*cos(2.013*n+j*13),z+.151*cos(a),h,h*.74,h,n%2?0xccac7b:0x876d4b,null,5)
     }
     if(j%2===0)points.push([x,2.47,z,.77])
   }
   const x=12+s*2.15;
   wood.cyl(x,3.933,110,.104,.055,6.61,0xf9d497);
   cloth(stage,m,time,x,6.612,110,2.84,.973,1.05,0xd5491e,.23);
   // Heaving lines. Three strands close around an elliptical spiral. The
   // leading end flattens onto the planks, free of the walking channel.
   for(let n=0;n<2;n++){
     const rx=12+s*(1.326+.084*n),rz=(s>0?91.22:94.71)+n*8.46;
     imprint(rx,rz,.467,.609,.847);
     const turns=7.7+.46*s-n*.83;
     for(let k=0;k<3;k++){
       const rope=grid(5,405,(u,t)=>{
         const tail=smooth(.863,1,t),a=TAU*turns*Math.min(.87,t)+n+.142*s;
         const twist=TAU*(k/3+91*t),r=.257+.014*cos(TAU*u)+.011*cos(twist)+.048*sin(11*t)+.019*cos(2*a);
         return [rx+s*r*sin(a)-s*tail*.379,
           1.449+.348*t*(1-tail)+.013*sin(TAU*u)+.011*sin(twist)+.012*cos(a*2+t),
           rz+r*1.52*cos(a)+tail*.82]
       });
       details.add(rope,0,0,0,1,1,1,[0xa87743,0x845c36,0xb68750][k]);rope.dispose()
     }
   }
 }
 // Fluted vessels, rolled mats, tightly bound bales and market canopies.
 function bundle(b,x,y,z,len,accent){
   if(y<1.5&&z>84){
     imprint(x,z,.662*len,.608*len,.88,3);imprint(x,z,.93*len,.833*len,.62)
   }
   b.box(x,y+.372*len,z,len,.733*len,.884*len,accent);
   for(let side of [-1,1]){
      b.box(x+.293*len*side,y+.372*len,z,.042*len,.759*len,.904*len,0xf4bc6a);
      b.box(x,y+.372*len,z+.254*len*side,1.024*len,.777*len,.046*len,0x935f32);
      b.box(x,y+(.365+.16*side)*len,z,1.013*len,.047*len,.911*len,0x572817)
   }
 }
 function pots(b,x,y,z,s){
   const seed=r(),width=s*(.77+.246*seed);
   if(z>84){imprint(x,z,.473*s,.473*s,.849);imprint(x,z,.233*s,.233*s,.91)}
   b.frame(x,y,z,seed*PI,s);
   const pot=new T.LatheGeometry([[0,0],[.128,.001],[.146,.009],[.15,.034],[.195,.087],[.27,.173],[.307,.25],
     [.319,.305],[.31,.397],[.279,.453],[.241,.493],[.163,.542],[.117,.593],[.102,.629],[.098,.683],
     [.129,.704],[.131,.719],[.12,.733],[.092,.729],[.086,.705],[.088,.67],[.1,.564],[.119,.506],[0,.49]]
     .map(([a,b])=>new T.Vector2(a*width/s,b)),38);
   b.add(pot,0,0,0,1,1,1,col(seed>.76?0x9c6336:0xc06d3d,.77+seed*.48));pot.dispose();
   for(let n=0;n<4;n++){
      const R=(.101+Math.abs(n-2)*.004)*width/s;
      b.cyl(0,.623+.017*n,0,R+.006,R+.006,.009,n%2?0x552c1a:0xecbb79,33)
   }
   for(const [Y,R,W] of [[.336,.317,.009],[.388,.313,.009],[.401,.308,.024],[.432,.293,.014]]){
      const hoop=new T.TorusGeometry(R*width/s,W*.48,5,36);
      b.add(hoop,0,Y,0,1,1,1,seed>.385?0x5c2c18:0xe0b469,[PI*.5,0,0]);hoop.dispose()
   }
   for(let j=0;j<28;j++){
      const a=j*TAU/28,R=.319*width/s;
      b.egg(R*sin(a),.362,R*cos(a),.013,.017,.006,0xde9a60,[0,a,.53],5)
   }
   b.cyl(0,.614,0,.095*width/s,.095*width/s,.005,0x271608,25);b.frame()
 }
 bundle(details,13.43,1.419,87.959,.764,0x986a3b);
 bundle(details,13.46,1.977,87.907,.545,0x976f50);
 bundle(details,10.565,1.416,96.562,.749,0x82522f);
 for(const [x,z,k] of [[10.68,89.1,1.09],[10.47,89.83,.84],[10.89,89.611,.611],[13.56,96.63,1.22],[13.15,96.05,.791],[13.65,95.85,.727]])pots(details,x,1.42,z,k);
 const dyed=dyedCotton(m,time),vendors=[],wares=[];
 const toy=at(stage,carving[0],height(...stalls[0])+.751,carving[1]);
 strew(toy,m,[{kind:'elephant',x:0,y:0,z:0,span:.18,turn:-.57}],{near:4,mid:9,far:29});
 for(let i=0;i<4;i++){
   const [x,z]=stalls[i],y=height(x,z);
   strew(stage,m,[
     {kind:'elephant',x:x+1.49,y:y+.751,z:z+.658,span:.238,turn:.39*i},
     {kind:'jar',x:x-2.19,y,z:z-.74,span:.61,turn:-.41},
     {kind:'ewer',x:x-1.71,y,z:z-.715,span:.639,turn:.16}],{near:5,mid:13,far:37,cell:0});
   const lamp=marketStall(stage,m,dyed,rough,brass,i,x,y,z,pots,wares);
   points.push(lamp);m.tentLights.value.push(v(lamp[0],lamp[1],lamp[2]))
   vendors.push([x-.35,y+.015,z-.107,PI+.26*sin(i+2.34),1.012])
 }
 company(stage,m,time,vendors);
 // The patches are one stall each: only the stall the walker stands at takes its finest models.
 strew(stage,m,wares,{near:5,mid:14,far:64,cell:6});
 // Dress the gate and the main threshold with flowers, brass and hanging cloth.
 for(let j=0;j<3;j++){
   flowers(petals,10.4+1.6*j,9.965,59.73,1.61,.946,26);
   flowers(petals,10.85+1.15*j,14.982,16.57,1.14,.621,21)
 }
 for(const s of [-1,1]){
   for(let j=0;j<17;j++){
     const z=29.27+1.357*j;
     if(j%3===0){
       const x=12+s*3.74;
       metal.cyl(x,6.83,z,.05,.035,3.69,0xa67530,10);
       cloth(stage,m,time,x,8.254,z,1.82,.669,1.114,j%2?0xb7340d:0xdd8c21,.268)
     }
   }
   for(let j=0;j<21;j++){
     const z=28.13+1.198*j;
     const x=12+s*(2.94+.043*sin(j*2));
     clayLamp(metal,x,5.055,z,.187);
     points.push([x,5.269,z,.571,j*.084+.99]);
     if(j%3===0)flowers(petals,x,5.107,z+.29,.66,.032,10)
   }
   for(let j=0;j<13;j++){
     const z=16.468+.727*j,y=5.02+(1-j/12)*4.7+.858;
     clayLamp(metal,12+s*3.349,y-.076,z,.225);
     points.push([12+s*3.349,y+.181,z,.848,.235+j*.071]);
   }
   for(const z of [60.66,51.13,41.29,29.725,26.763]){
     const x=12+s*(z===60.66?2.62:3.36),y=ground(x,z);
     brazier(metal,x,y,z,1.24);
     points.push([x,y+1.394,z,1.15,z>58?-5:1.03+.052*(z-26)])
   }
   for(let j=0;j<23;j++){
      const x=12+s*(8.17+.267*sin(j)),z=29+1.019*j,y=height(x,z);
      if(j%4===0)pots(details,x,y,z,.89+.55*r())
   }
 }
 // Door panels with bronze bosses and a central shaft of warm light.
 const doors=[];
 for(const s of [-1,1]){
   const px=12+s*1.59,pz=15.986,hinge=at(stage,px,0,pz);
   doors.push([hinge,s]);
   const wood=new Batch(2).frame(-px,0,-pz),metal=new Batch().frame(-px,0,-pz);
   for(let j=0;j<6;j++){
   const x=12+s*(.159+.266*j),z=15.986;
   wood.box(x,13.13,z,.261,6.82,.126,col(0x956645,.844+.096*cos(x*39.73)));
   for(const e of [-1,1])wood.box(x+e*.114,13.13,z+.061,.022,6.82,.025,0x915b35);
   for(let k=0;k<11;k++){
     if(j===0)metal.box(12+.806*s,10.043+k*.534,z+.076,1.602,.038,.039,0xc49a52);
     metal.egg(x,10.132+k*.535,z+.111,.048,.047,.04,0xb78535,null,8)
   }
 }
 // Forged mounting plates, petalled washers and pivoting ring handles.
   const x=12+.314*s;
   metal.box(12+.069*s,12.7,16.119,.064,5.945,.037,0x975e2d);
   for(const [y,sz] of [[11.542,1],[14.262,.75]]){
     for(const [r,z,d] of [[.181,.122,.046],[.161,.157,.041],[.136,.184,.028],[.103,.194,.033]]){
       metal.cyl(x,y,16+z,r*sz,r*sz,d,0xae7542,32,[PI*.5,0,0])
     }
     for(let j=0;j<14;j++){
       const a=j*TAU/14;
       metal.egg(x+.125*sz*cos(a),y+.125*sz*sin(a),16.202,.043*sz,.017*sz,.021,0xd7a662,[0,0,a],9)
     }
     metal.egg(x,y,16.222,.054,.059,.054,0x835129);
     if(sz===1){
       const ring=new T.TorusGeometry(.143,.019,9,42);
       metal.add(ring,x,y-.142,16.245,1,1,1,0xdbab6e,[.076,.176*s,0]);ring.dispose()
     }
   }
   wood.put(hinge,m.wood);metal.put(hinge,brass);
 }
 for(let j=0;j<4;j++)flowers(petals,12,12.7-j*.062,16.213,3.31,.708+.15*j,42,.14);
 const beacon=ground(...shrine)+.017;
 const stand=new Batch();
 stand.cyl(12,beacon-.176,17.19,.563,.54,.351,0xaf9278,24);
 stand.cyl(12,beacon-.039,17.19,.562,.552,.078,0xc0a68a,32);
 stand.put(stage,m.rock);
 brazier(metal,12,beacon,17.19,1.384);
 for(let j=0;j<12;j++){
   const a=TAU*j/12;
   points.push([12+.446*sin(a),beacon+1.532,17.19+.448*cos(a),.704,j*.039])
 }
 for(let j=0;j<16;j++)flowers(petals,12+.398*sin(TAU*j/16),beacon+.166,17.19+.419*cos(TAU*j/16),.14,.057,5);
 // Lamp keeper faces the arrival, with a light from the shore.
 const [hx,hz]=hearth,hy=ground(hx,hz);
 const keeper=at(stage,hx+.061,hy,hz-.22,2.688),body=new Batch();
 sailor(body,0,0,0,0,1,0xa13b1d,0xb16a43,'keeper');
 keeper.scale.setScalar(1.053);
 const greeting=elder(keeper,m,body);
 brazier(metal,hx-.286,hy,hz+.451,.993);
 points.push([hx-.286,hy+1.194,hz+.451,.759]);
 for(let j=0;j<3;j++)pots(details,15.33+j*.58,hy-.04,60.71,.951+j*.15);
 // Hoist and crown pennant, visible even from the outer roadstead.
 wood.cyl(-18,74.37,0,.13,.081,3.56,0xe0b16b,12);
 cloth(stage,m,time,-18,75.41,0,7.16,1.564,.49,0xc33913,.215);
 // Loose lotus petals and leaf cups around the lower lamps.
 const bloom=dice(96411);
 for(let i=0;i<1422;i++){
    const s=i%2?1:-1,j=Math.floor(bloom()*21);
    const a=TAU*bloom(),spread=.13+bloom()**2*.76;
    let x=12+s*(2.87+spread*cos(a)),z=28.13+1.198*j+spread*sin(a);
    const step=i<954?-1:Math.floor(bloom()*25);
    if(step>=0){
       x=12+s*(2.742-.317*spread-bloom()**3*1.938);
       z=25.30-(step+.28+.60*bloom())*.356;
    }
    if(Math.abs(x-12)>3.35&&z>29.6)continue;
    const scale=.007+.022*bloom(),y=step<0?5.061+.003*bloom():5.003+.188*(step+1)+.002*bloom();
    const u=v(cos(a)*scale,.003,sin(a)*scale),w=v(-sin(a)*scale*.51,.005,cos(a)*scale*.51),p=v(x,y,z);
    const tint=col([0xfde5c7,0xffc7ca,0xc94662,0xf7a0b5,0xfff5eb,0x687232][i%6],.72+.55*bloom());
    const mid=p.clone();mid.y+=.002;
    for(const s of [-1,1])petals.face(p.clone().sub(u),mid.clone().addScaledVector(w,s),p.clone().add(u),mid,tint)
 }
 wood.put(stage,pier);panels(details,stage,rough);panels(metal,stage,brass);
 const petalMesh=petals.put(stage,m.plain,false);
 petalMesh.geometry.computeBoundingBox();
 levels(petalMesh,petalMesh.geometry.boundingBox,[[38,new T.BufferGeometry()]]);
 fire(stage,points,time,lit);incense(stage,points,time,lit);
 const unload=porters(stage,m,bundle,ground);
 const skiff=rescue(scene,stage,ships,m,time,ground);
 // Floating cargo. The pennants and parcels follow the very same swell as the ship.
 const cargo=parcels.map(([x,z],i)=>{
    const g=at(scene,x,0,z),b=new Batch();
    for(let j=0;j<5;j++)b.cyl((j-2)*.4,.06,0,.221,.213,2.45,0x905023,9,[PI/2,0,0]);
    for(const k of [-1,1])bundle(b,.393*k,.236,0,.83,i===1?0xca7435:0xd3a259);
    b.cyl(0,1.64,.38,.048,.045,3.32,0xeaca94);
    b.put(g,rough);cloth(g,m,time,0,2.919,.38,1.813,.748,.47,0xc53d16,.145);
    return g
 });
 const aboard=parcels.map((a,j)=>{
    const g=at(ships[0],-.971+j*.979,2.407,-5.331),b=new Batch();
    bundle(b,0,0,0,.839,j===1?0xca7435:0xd3a259);b.put(g,rough);return g
 });
 // The carried lamp is a three dimensional oil bowl, fixed in camera space.
 scene.add(camera);
 const palm=at(camera);
 const home=landing(world,m,time,ground,fire,palm);
 const oil=at(palm),bowl=at(oil),gift=at(palm);
 bowl.scale.setScalar(.701);
 const handGlow={value:1};
 oilBowl(bowl,brass,m,time);hand(palm,brass,m,time,handGlow);fire(oil,[[.008,.053,.01,.311]],time,lit);
 const carved=craft(m).clone();
 carved.color.setRGB(1.68,1.55,1.43);
 strew(gift,m,[{kind:'elephant',x:0,y:-.021,z:0,turn:-.53,span:.18}],{far:0,shadow:false,material:carved});
 const ember=new T.PointLight(0xff8229,2.3,5.79,1.78),beaconLight=new T.PointLight(0xffaa4b,0,8.1,1.74);
 scene.add(ember,beaconLight);beaconLight.position.set(12,beacon+1.73,17.62);
 const keeperLight=new T.PointLight(0xff8e30,2.25,5,1.76);stage.add(keeperLight);keeperLight.position.set(hx-.29,hy+1.25,hz+.699);
 function update(g,t,visible,mode){
   const live=visible&&g;
   const gap=live?1-smooth(3.45,7.2,Math.hypot(g.x-12,g.z-15.986)):0;
   for(const [hinge,s] of doors)hinge.rotation.y=-s*1.566*gap;
   deckLit.value=lightLevel.value-1;
   floatLights(live&&g.release!==null?g.run-g.release:mode==='wishes'?8:-1,t);
   const sailing=live&&(g.phase==='sail'||g.phase==='ready');
   unload(live?g:null,sailing);skiff(live?g:null,t);
   walk(t,live&&!sailing);m.traces.tick(live?g:null,sailing,t);lit.value=live?g.phase==='lit'?g.celebrate:-2:4;
   const near=live&&!sailing&&Math.hypot(g.x-hx,g.z-hz)<8;
   greeting(t,near,live?g.run-g.gift:99);
   keeper.rotation.y=near?Math.atan2(hx-g.x,hz-g.z):2.688+.043*sin(t*1.7);
   keeper.rotation.x=near?-.018-.005*sin(t*3.6):.009*sin(t*1.66);
   keeperLight.intensity=1.883+.238*sin(t*11.68);
   const goodsInHand=home(live?g:null,t);
   const flame=live&&g.phase==='flame',carry=live&&g.carrying&&!goodsInHand;
   toy.visible=!live||!g.carrying&&g.offered==null;
   palm.visible=!!(flame||carry||goodsInHand);oil.visible=!!flame;gift.visible=!!carry;handGlow.value=flame?1:0;
   ember.intensity=flame?1.026+.095*cos(t*24):0;
   if(flame||carry||goodsInHand){
      palm.position.set(Math.min(.257,.195*camera.aspect)+.007*sin(g.stride*3),-.137+.006*sin(g.stride*6),-.463);
      palm.rotation.set(.11+.041*cos(t*1.65),.13,.035*sin(t*2.14));
      if(carry||goodsInHand){palm.position.y-=.051;palm.position.z-=.106}
      ember.position.copy(palm.position).add(v(0,.128,-.163)).applyMatrix4(camera.matrixWorld)
   }
   beaconLight.intensity=lit.value<0?0:(10.9+.965*sin(11*t))*smooth(0,.52,lit.value);
   for(let i=0;i<3;i++){
      const o=cargo[i];o.visible=!!live&&!g.found[i]&&(g.phase==='sail'||g.phase==='ready');
      aboard[i].visible=!!sailing&&g.found[i];
      if(live){
         const ship=ships[g.ship];
         if(aboard[i].parent!==ship)ship.add(aboard[i]);
         o.position.x=g.parcels[i][0];o.position.z=g.parcels[i][1]
      }
      if(o.visible)floatShip(o,.24*i+.31*sin(.44*t),t,.131)
   }
 }
 return {update}
}
