import {actorMaterial,portrait} from './cast.js';
import {sin,PI,smooth,clamp} from './geometry.js';

export function elder(parent,m,body){
 const material=actorMaterial(m),motion={value:[0,0,0,0]};
 material.onBeforeCompile=s=>{
   portrait(s,m);
   s.uniforms.gesture=motion;
   s.vertexShader='uniform vec4 gesture;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 p=position-vec3(0.,1.451,-.014);
     float head=smoothstep(1.428,1.493,position.y);
     float blink=(1.-smoothstep(.006,.012,abs(position.y-1.5973)))*
       (1.-smoothstep(.012,.022,abs(abs(position.x)-.029)))*(1.-smoothstep(-.105,-.096,position.z));
     p.y+=blink*gesture.z*(1.597-position.y);
     float u=gesture.x*head,w=gesture.y*head;
     p.yz=mat2(cos(u),sin(u),-sin(u),cos(u))*p.yz;
     p.xz=mat2(cos(w),-sin(w),sin(w),cos(w))*p.xz;
     transformed=p+vec3(0.,1.451,-.014);
     transformed.y+=gesture.w*smoothstep(.85,1.4,position.y);
    `)
 };
 body.put(parent,material);
 return (time,near,taken)=>{
   const nod=sin(PI*clamp(taken/1.73));
   const t=Math.abs((time+.39*sin(.418*time))%4.86-2.32);
   motion.value[0]=(near?-.038:0)-nod*.235+.023*sin(time*1.48);
   motion.value[1]=.047*sin(time*1.28)+(!near?.18*sin(.63*time):0);
   motion.value[2]=1-smooth(.01,.105,t);
   motion.value[3]=.005*sin(1.91*time)
 }
}
