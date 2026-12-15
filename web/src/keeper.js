import * as T from 'three';
import {actorMaterial,portrait,simplify} from './cast.js';
import {expressions} from './expression.js';
import {closeup} from './closeup.js';
import {levels} from './detail.js';
import {sin,PI,smooth,clamp} from './geometry.js';

export function elder(parent,m,body){
 const {count,sister}=body.principal;
 const material=actorMaterial(m),motion={value:[0,0,0,0]},reaction={value:[0,0,0,0]};
 material.onBeforeCompile=s=>{
   portrait(s,m);
   s.uniforms.gesture=motion;s.uniforms.reaction=reaction;
   s.vertexShader=`uniform vec4 gesture,reaction;
    attribute vec3 lids,cheeks,lips;
    varying vec2 address;
    vec3 turnHead(vec3 p,float head) {
      float u=gesture.x*head,w=gesture.y*head;
      p.yz=mat2(cos(u),sin(u),-sin(u),cos(u))*p.yz;
      p.xz=mat2(cos(w),-sin(w),sin(w),cos(w))*p.xz;
      return p;
    }
   `+s.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      objectNormal=turnHead(objectNormal,smoothstep(1.442,1.51,position.y));`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     float head=smoothstep(1.442,1.51,position.y);
     vec3 hinge=vec3(0.,1.451,-.014);
     vec3 p=position-hinge;
     address=vec2(0.);
     if(head>.0){
       p+=.0002*(lids*gesture.z+cheeks*reaction.z+lips*reaction.w);
       if(uv.x>127.&&uv.x<131.){
          // Compensate the nod in eye space. The ball remains under the lid.
          address=reaction.xy+vec2(gesture.y,-gesture.x)*.62;
          p.z+=.0038*gesture.z;
       }
     }
     transformed=turnHead(p,head)+hinge;
     transformed.y+=gesture.w*smoothstep(.85,1.4,position.y);
    `);
   s.fragmentShader='varying vec2 address;\n'+s.fragmentShader.replace('e.y+=.092;','e-=address;')
 };
 material.customProgramCacheKey=()=>'harbour-greeting';
 const mid=expressions(body.build()),far=simplify(mid),fine=closeup(mid,count);
 const empty=new T.BufferAttribute(new Int8Array(far.attributes.position.count*3),3);
 for(const label of ['lids','cheeks','lips'])far.setAttribute(label,empty);
 const actor=new T.Mesh(fine,material);
 actor.castShadow=actor.receiveShadow=true;parent.add(actor);
 mid.computeBoundingBox();
 levels(actor,mid.boundingBox,[[3.15,mid],[19,far]]);
 return (time,near,taken)=>{
   const nod=sin(PI*clamp(taken/1.73));
   const t=Math.abs((time+.39*sin(.418*time)+(sister?.36:0))%4.86-2.32);
   motion.value[0]=(near?.032:0)-nod*.16+.016*sin(time*1.48);
   motion.value[1]=.032*sin(time*1.28)+(!near?.18*sin(.63*time):0);
   motion.value[2]=.048+.88*(1-smooth(.01,.105,t));
   motion.value[3]=.004*sin(1.91*time);
   const tick=time*.739,fix=Math.floor(tick)+smooth(.94,1,tick%1);
   reaction.value[0]=(near?.029:.105)*sin(fix*7.12);
   reaction.value[1]=-.038+.021*sin(fix*2.39);
   reaction.value[2]=clamp((sister?.372:.12)+(near?.31:0)+.11*sin(time*2.56)+.24*nod);
   reaction.value[3]=.10+.072*sin(time*2.14)+.15*nod
 }
}
