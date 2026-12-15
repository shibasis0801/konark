import * as T from 'three';
import {Batch,TAU,PI,v,clamp,sin,cos,col,mix,smooth} from './geometry.js';

// The outer primaries lag the wrist on the upstroke. Only the wing bones
// rotate. The body maintains its volume through banking and gliding.
export function birds(root){
 const b=new Batch(),colors=[0xc1c2bc,0x858888,0x353838,0xeae3d4];
 b.egg(0,0,0,.083,.074,.219,0xdddacf,[.079,0,0],14);
 b.egg(0,.039,-.158,.071,.066,.071,0xf0eae0,null,14);
 b.egg(0,.069,-.16,.061,.039,.064,0x383431,null,12);
 b.beam(v(0,.043,-.198),v(0,.029,-.299),.016,0xbf7e32,.0025,9);
 for(const s of [-1,1]){
    b.egg(s*.055,.048,-.192,.0065,.0063,.0062,0x261c16);

    b.egg(.041*s,.013,.208,.05,.013,.14,0xebded0,[.08,.24*s,0],10);
 }
 const feet=b.size;
 for(const s of [-1,1]){
   const heel=v(.035*s,-.137,.047);
   b.beam(v(.023*s,-.04,.04),v(.033*s,-.092,.075),.0072,0xab5422,.0058,6);
   b.beam(v(.033*s,-.092,.075),heel,.0056,0xbc621d,.0053,6);
   for(let n=-1;n<=1;n++)b.beam(heel,v(s*.035+.024*n,-.137,.008),.0054,0xc26524,.003,5)
 }
 const start=b.size;
 for(const s of [-1,1]){
   // A continuous leading edge, overlapping secondaries and tapered tips.
   const wing=[
    [0,.038,-.127,.144],[.153,.057,-.101,.141],[.262,.094,-.122,.081],
    [.314,.098,-.156,.054],[.446,.084,-.12,.024],[.568,.046,-.057,.009],
    [.639,.017,-.001,.021],[.714,.003,.052,.054]
   ];
   const at=(j,a,h=0)=>{
     const [x,y,u,w]=wing[j];
     return v(x*s,y+h,mix(u,w,a))
   };
   // Smooth tapered cambered wing airfoil & slender overlapping primary tips
   for(let j=0;j<wing.length-1;j++)for(let k=0;k<4;k++){
     const a=k/4,d=(k+1)/4,f=j>4?2:j===4?1:k===0?3:0;
     const camber=t=>.022*Math.sin(t*PI)*(1-.65*j/wing.length);
     b.face(at(j,a,camber(a)),at(j+1,a,camber(a)),at(j+1,d,camber(d)),at(j,d,camber(d)),
          colors[f],null,[.94,1.06,.90,.78])
   }
   for(let k=0;k<14;k++){
     const j=Math.min(wing.length-2,Math.floor(k/2.2)),u=(k/2.2)%1;
     const edge=at(j,.88).lerp(at(j+1,.88),u);
     const tip=edge.clone().add(v(s*(.022+.042*j/6),-.012,.052-.018*j/6));
     const gap=v(.015*s,-.002,-.004);
     b.face(edge.clone().sub(gap),edge.clone().add(gap),tip,tip.clone().addScaledVector(gap,-.42),
        col(j<3?0xe2ded8:j<5?0x7b7d7c:0x36393c,.86+.18*cos(k*4)))
   }
 }
 const g=b.build(),count=34;
 const flap=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
 const pin=new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1,start).fill(-1,feet,start),1);
 g.setAttribute('flight',flap);g.setAttribute('wing',pin);
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 material.onBeforeCompile=s=>{
   s.vertexShader='attribute vec3 flight;attribute float wing;varying float vWing;varying vec3 birdView;\n'+s.vertexShader
     .replace('#include <begin_vertex>',`#include <begin_vertex>
       vWing=wing;
       if(wing<-.5){
         // Legs trail backwards during flight, toes firmly on wood at rest.
         transformed.y+=.085*(1.-flight.z)*smoothstep(.04,.137,-position.y);
         transformed.z+=.139*(1.-flight.z)*smoothstep(.04,.137,-position.y);
       }
       if(wing>.5){
         float palm=abs(position.x),outboard=smoothstep(.235,.63,palm);
         float a=flight.x+flight.y*outboard;
         vec2 fore=vec2(palm,position.y-.037);
         fore=mat2(cos(a),sin(a),-sin(a),cos(a))*fore;
         transformed.xy=vec2(sign(position.x)*fore.x,fore.y+.037);
         transformed.z+=outboard*flight.y*.084;
         transformed.x*=1.-.91*flight.z;
         transformed.z+=palm*flight.z*.41;
         transformed.y=mix(transformed.y,.051-.066*palm,flight.z);
       }
     `).replace('#include <project_vertex>',`#include <project_vertex>
       birdView=-mvPosition.xyz;
     `);
   s.fragmentShader='varying float vWing;varying vec3 birdView;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     // Soft backlit sunlight transmission through outstretched gull feathers
     float rimFeather=pow(1.-abs(dot(normal,normalize(birdView))),2.1)*step(.5,vWing);
     outgoingLight+=diffuseColor.rgb*vec3(.34,.28,.19)*rimFeather;
     #include <opaque_fragment>
   `)
 };
 const flock=new T.InstancedMesh(g,material,count);
 flock.frustumCulled=false;root.add(flock);
 const o=new T.Object3D(),escape=new Float64Array(6).fill(-30);
 return (t,player)=>{
   if(!player||player.phase==='ready'){escape.fill(-30)}
   for(let j=0;j<count;j++){
     const phase=t*(.114+.006*(j%5))+j*.2943+2.08*(j%4);
     const r=22+7.79*(j%6),height=j<13?39:14;
     let x=18+cos(phase)*r+sin(j)*22,z=53+sin(phase)*r+j%4*16;
     let y=height+7.2*sin(j*12.5)+2.4*sin(phase*1.9);
     let turn=PI-phase,bank=.14+.062*sin(phase*2),pitch=.057*cos(phase);
     let power=smooth(.09,.66,cos(t*1.46+j)),fold=0;
     if(j>=19&&j<28){
       // Low groups quarter across the incoming boats with comfortable camera clearance.
       x=18+(t*9+31*j)%285-110;
       z=187+35*sin(j*5.31)+t*.46;
       y=5.6+.46*(j-19)+2.35*cos(t*.78+j);
       turn=-PI*.517;bank=.135*sin(t*.976+j)
     }
     const scale=.693+.119*cos(j*4.341);
     if(j>=28){
       const i=j-28,side=i%2===0?1:-1;
       const X=12+1.985*side,Z=84+[3,5,7,9,5,3][i]*2.665;
       const near=player&&player.phase!=='sail'&&player.phase!=='ready'&&Math.hypot(player.x-X,player.z-Z)<6.8;
       const call=player&&Math.hypot(player.x-X,player.z-Z)<65&&player.run-player.lastCall<1.76;
       if((near||call)&&escape[i]<0)escape[i]=t+i*.061;
       const f=escape[i]<0?0:Math.max(0,t-escape[i]);
       const flight=smooth(0,1,f),launch=smooth(0,.29,f);
       const a=Math.min(f,5.85),path=side*(.62+.13*i);
       x=X+sin(path)*a*6.99*flight;z=Z+cos(path)*a*7.61*flight;
       y=2.425+.136*scale+(1.95+.17*i)*a*launch+.17*launch;
       const loop=Math.max(f-5.85,0)*.244;
       x+=31*(cos(path)-cos(path+loop));
       z+=31*(sin(path+loop)-sin(path));
       turn=PI+path+loop+.1*sin(t+j)*(1.-flight);bank=.17*smooth(5,6.3,f);
       pitch=.29*flight*(1-smooth(5.,6.1,f));
       fold=1-smooth(0,.139,f);power=launch*(1.-smooth(4,7,f)*(1-power))
     }
     const beat=t*(14.2+.92*(j%4))+j*2.971;
     flap.setXYZ(j,.037+.77*sin(beat)*power,.27*cos(beat+.39)*power-.108,fold);
     o.position.set(x,y+.039*sin(beat-.915)*power,z);
     o.rotation.set(pitch,turn,bank,'YXZ');
     o.scale.setScalar(scale);o.updateMatrix();
     flock.setMatrixAt(j,o.matrix)
   }
   flap.needsUpdate=true;flock.instanceMatrix.needsUpdate=true
 }
}
