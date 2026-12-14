import * as T from 'three';
import {v,clamp,mix,sin,cos,PI,TAU,dice,Batch,grid,col,at} from './geometry.js';
import {height,swellShader} from './swell.js';
import {shore} from './sea.js';

// Stylised plantain-stem offerings inspired by Boita Bandana.
// Geometry, fire and reflected light share each boat's live transform.
export function flotilla(scene,m,time){
 const count=202,rand=dice(97122),node=new T.Object3D();
 const group=at(scene),b=new Batch();
 const keel=t=>.046+.182*Math.abs(t)**3;
 for(let i=0;i<20;i++){
   const x=2*i/20-1,z=2*(i+1)/20-1;
   const pt=(t,w,h)=>v(w*(1-t*t)*(.081+.038*h),keel(t)+h*(.085-.036*t*t),t*.416);
   b.face(pt(x,-1,0),pt(x,1,0),pt(z,1,0),pt(z,-1,0),0x786525);
   for(const k of [-1,1]){
      b.face(pt(x,k,0),pt(x,k,1),pt(z,k,1),pt(z,k,0),0x8d9a31);
      b.beam(pt(x,k,1),pt(z,k,1),.012,0xffcb64,.012,5);
      b.beam(pt(x,k,0),pt(z,k,0),.031,0xcdb25b,.031,5)
   }
 }
 b.cyl(0,.291,-.125,.009,.007,.5,0xe3cc67,6);
 b.cyl(0,.111,.059,.026,.096,.078,0xe98d29,11);
 b.face(v(0,.245,-.124),v(0,.52,-.124),v(.073,.491,.023),v(.116,.264,.056),0xff4719);
 b.face(v(.116,.264,.056),v(.073,.491,.023),v(.082,.436,.171),v(.14,.294,.187),0xfdb731);
 for(let i=0;i<12;i++)b.egg(sin(i*2.4)*.064,.117,-.212+.052*cos(i*2.4),.025,.026,.029,i%2?0xee4919:0xf9951c,null,6);
 const mat=m.plain.clone();
 mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight+=diffuseColor.rgb*vec3(1.,.374,.067)*.71;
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
        varying float flash;
        ${swellShader}
        void main(){
          vec4 lamp=instanceMatrix*vec4(0.,.181,.062,1.);
          float scale=length(instanceMatrix[0].xyz);
          float flicker=sin(time*10.1+float(gl_InstanceID)*15.49);
          flash=.97+.128*flicker;
          point=uv-.5;
          ${surface?`
          vec2 dir=normalize(cameraPosition.xz-lamp.xz);
          vec2 p=lamp.xz+vec2(-dir.y,dir.x)*position.x*scale*1.8+dir*position.y*scale*4.84;
          lamp.xyz=vec3(p.x,swell(p)+.053,p.y);
          flash*=.74+.26*sin(p.x*12.+p.y*18.+time*2.7);
          gl_Position=projectionMatrix*viewMatrix*lamp;`:`
          vec4 proj=viewMatrix*lamp;
          proj.xy+=(position.xy+vec2(.014*flicker,.018))*scale*2.19;
          gl_Position=projectionMatrix*proj;`}
        }`,
     fragmentShader:`
       varying vec2 point;
       varying float flash;
       void main(){
         ${surface?`
         float d=length(point*vec2(1.26,1.));
         vec3 c=vec3(1.,.219,.02)*1.48*exp(-d*9.4)*(.78+.22*sin(point.y*107.));`:`
         float d=length(point);
         vec3 c=vec3(1.23,.355,.024)*(exp(-d*12.)*.64+smoothstep(.952,1.,1.-d)*2.76);
         c+=vec3(3.,2.13,.67)*(1.-smoothstep(.011,.042,length(point*vec2(2.,.86))));`}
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

