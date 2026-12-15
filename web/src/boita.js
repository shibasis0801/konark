import * as T from 'three';
import {v,clamp,mix,sin,cos,PI,TAU,dice,Batch,grid,col,at} from './geometry.js';
import {height,swellShader} from './swell.js';
import {shore} from './sea.js';

// Stylised plantain-stem offerings inspired by Boita Bandana.
// Geometry, fire and reflected light share each boat's live transform.
export function flotilla(scene,m,time){
 const count=202,rand=dice(97122),node=new T.Object3D();
 const group=at(scene),b=offeringBoat();
 return afloat(group,b,m,time,count,rand,node)
}
export function offeringBoat(){
 const b=new Batch(.65);
 // Authentic plantain-bark (kadali patua) hulls with upturned prow curls,
 // lotus/jasmine petal trim, curved billowing translucent oiled-paper sails,
 // terracotta diya and fluttering pennant.
 const keel=t=>.042+.198*Math.abs(t)**2.7;
 for(let i=0;i<22;i++){
   const x=2*i/22-1,z=2*(i+1)/22-1;
   const pt=(t,w,h)=>v(w*(1-t*t)*(.088+.042*h),keel(t)+h*(.088-.034*t*t),t*.435);
   b.face(pt(x,-1,0),pt(x,1,0),pt(z,1,0),pt(z,-1,0),0x5a4c1d);
   for(const k of [-1,1]){
      b.face(pt(x,k,0),pt(x,k,1),pt(z,k,1),pt(z,k,0),i%2?0x7b892b:0x6d7a24);
      b.beam(pt(x,k,1),pt(z,k,1),.012,0xe8b54e,.012,5);
      b.beam(pt(x,k,0),pt(z,k,0),.028,0xa68e42,.028,5)
   }
 }
 // Upturned banana-stem prow & stern scrolls
 for(const end of [-1,1]){
   b.beam(v(0,keel(end)+.04,end*.43),v(0,keel(end)+.125,end*.465),.016,0xdcb452,.007,6);
   b.egg(0,keel(end)+.13,end*.455,.018,.022,.02,end<0?0xe84c18:0xf5a824,null,6)
 }
 // Bamboo mast, yardarm, terracotta diya lamp & brass oil cup
 b.cyl(0,.305,-.118,.0085,.0065,.54,0xcfb358,7);
 b.beam(v(-.02,.52,-.118),v(.105,.465,.175),.0055,0xb89643,.005,5);
 b.cyl(0,.111,.059,.026,.098,.076,0xb6591e,14);
 b.cyl(0,.145,.059,.076,.080,.012,0x3c1b09,12);
 // Curved billowing translucent paper/silk sail (8x6 grid with gentle wind camber)
 const paperSail=grid(8,6,(u,w)=>{
   const belly=sin(PI*u)*sin(PI*w)*.048;
   const x=mix(0,.135,u)*(.72+.28*(1-w))+belly;
   const y=mix(.245+.042*u,.535-.082*u,w);
   const z=mix(-.118,.192,u)+belly*.35;
   const tint=u<.48?0xe83b14:(u<.56?0xf6d57a:0xf49d1e);
   return [x,y,z,col(tint,.88+.14*sin(PI*w)),u,w]
 });
 b.add(paperSail,0,0,0,1,1,1,0xffffff,null,false);paperSail.dispose();
 // Lotus, hibiscus & jasmine petals packed around the offering deck
 for(let i=0;i<14;i++){
   const ang=i*2.399,rad=.026+.048*Math.sqrt(i/14);
   b.egg(sin(ang)*rad,.119,-.195+cos(ang)*rad*.95,.023,.022,.025,i%3===0?0xe85a6f:(i%3===1?0xfde5c7:0xffc7ca),null,6)
 }
 return b
}
function afloat(group,b,m,time,count,rand,node){
 const mat=m.plain.clone();
 mat.onBeforeCompile=s=>{
    s.uniforms.boitaTime=time;
    s.vertexShader='varying vec3 bPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      bPos=position;
    `);
    s.fragmentShader='varying vec3 bPos; uniform float boitaTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       // Physically graded warm candlelight transmitted through the thin paper sail & petals
       float dWick=length(bPos-vec3(0.,.19,.06));
       float isSail=smoothstep(.20,.25,bPos.y);
       float fibre=.90+.14*sin(bPos.z*120.+bPos.y*45.);
       float flick=.93+.07*sin(boitaTime*10.2+bPos.z*14.);
       float transmit=exp(-dWick*3.6)*mix(.52,1.45,isSail)*flick;
       outgoingLight=outgoingLight*fibre+diffuseColor.rgb*vec3(1.12,.38,.062)*transmit;
       #include <opaque_fragment>`)
 };
 const boats=new T.InstancedMesh(b.build(),mat,count);
 boats.frustumCulled=false;boats.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(boats);
 function emission(surface){
   const material=new T.ShaderMaterial({
     uniforms:{time},depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
     vertexShader:`
        uniform float time;
        varying vec2 point;
        varying float flash,idSeed;
        ${swellShader}
        void main(){
          vec4 lamp=instanceMatrix*vec4(0.,.181,.062,1.);
          float scale=length(instanceMatrix[0].xyz);
          idSeed=fract(float(gl_InstanceID)*.381966);
          float flicker=sin(time*(8.6+3.1*idSeed)+float(gl_InstanceID)*15.49)+.45*cos(time*15.7+idSeed*40.);
          flash=.96+.135*flicker;
          point=uv-.5;
          ${surface?`
          vec2 dir=normalize(cameraPosition.xz-lamp.xz);
          vec2 p=lamp.xz+vec2(-dir.y,dir.x)*position.x*scale*2.25+dir*position.y*scale*5.8;
          lamp.xyz=vec3(p.x,swell(p)+.053,p.y);
          flash*=.76+.28*sin(p.x*14.+p.y*21.+time*3.2);
          gl_Position=projectionMatrix*viewMatrix*lamp;`:`
          vec4 proj=viewMatrix*lamp;
          proj.xy+=(position.xy+vec2(.012*flicker,.024))*scale*2.28;
          gl_Position=projectionMatrix*proj;`}
        }`,
     fragmentShader:`
       uniform float time;
       varying vec2 point;
       varying float flash,idSeed;
       void main(){
         ${surface?`
         float d=length(point*vec2(1.32,1.));
         float waveBreak=.52+.48*sin(point.y*128.-time*4.5+idSeed*20.)*cos(point.x*26.+point.y*34.);
         float coreStrip=exp(-abs(point.x)*11.)*exp(-abs(point.y)*3.2);
         vec3 c=vec3(1.18,.32,.038)*1.55*exp(-d*8.4)*(.65+.55*waveBreak)+vec3(1.8,.78,.18)*coreStrip*waveBreak*.65;`:`
         vec2 q=point;
         q.x+=max(0.,q.y+.02)*(.14*sin(time*9.5+idSeed*31.+q.y*32.));
         float d=length(point);
         float shape=length(vec2(q.x*3.1*(1.+max(0.,q.y)*14.),(q.y-.004)*.88));
         float core=1.-smoothstep(.008,.038,length((q+vec2(0.,.012))*vec2(2.3,1.25)));
         float blue=1.-smoothstep(.006,.024,length((q+vec2(0.,.026))*vec2(2.2,2.2)));
         vec3 c=vec3(1.35,.38,.032)*(exp(-d*11.)*.58+pow(1.-smoothstep(.0,.068,shape),.8)*2.55);
         c+=vec3(3.6,2.35,.82)*core;
         c=mix(c,vec3(.16,.28,.92)+.45*c,blue*.75);`}
         gl_FragColor=vec4(c,flash*(1.-smoothstep(.35,.5,d)));
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
       }`
   });
   const sheet=new T.InstancedMesh(new T.PlaneGeometry(1,1,surface?4:1,surface?11:1),material,count);
   sheet.frustumCulled=false;sheet.instanceMatrix=boats.instanceMatrix;
   group.add(sheet)
 }
 emission(true);emission(false);
 const items=Array.from({length:count},(_,j)=>{
    const side=j%2?1:-1;
    const x=12+side*(3.4+Math.pow(rand(),1.64)*64);
    const z=shore(x)+4+rand()**1.32*36;
    return {x,z,side,sz:.62+rand()*.728,angle:rand()*TAU,d:j*.029+rand()*1.316,speed:.36+.79*rand()}
 });
 items[0]={x:8.96,z:107.26,sz:1.36,side:-1,angle:-.14,d:0,speed:.64};
 return (age,t)=>{
    group.visible=age>=0;if(!group.visible)return;
    const travel=Math.min(41,age);
    for(let i=0;i<count;i++){
       const {x,z,side,sz,angle,d,speed}=items[i];
       const elapsed=Math.max(0,travel-d),drift=(1-Math.exp(-elapsed*.067))*speed;
       let X=x+side*drift*6.15+.274*sin(.646*t+angle);
       let Z=z+drift*13.27+.328*cos(.35*t+angle);
       if(Math.abs(X-12)<4.1&&Z<111)X=12+side*(4.1+.21*sin(t*.61));
       const a=height(X,Z,t),dx=height(X+.126,Z,t),dz=height(X,Z+.126,t);
       node.position.set(X,a+.016,Z);
       node.rotation.set(Math.atan((a-dz)/.126),angle+.41*sin(t*.4+angle),Math.atan((dx-a)/.126),'ZXY');
       node.scale.setScalar(Math.max(.0001,clamp(elapsed*1.9))*sz);node.updateMatrix();
       boats.setMatrixAt(i,node.matrix)
    }
    boats.instanceMatrix.needsUpdate=true
 }
}

