import * as T from 'three';
import {dice,mesh} from './geometry.js';
import {lightLevel} from './firelight.js';

// Wisps have a fixed source on the actual wick. Their expansion, wind
// deflection and light falloff are parameterized by height above the bowl.
export function incense(root,points,time,ignition){
 const rand=dice(4217);
 const field=new T.DataTexture(Uint8Array.from({length:256*256},()=>rand()*256),256,256,T.RedFormat);
 field.wrapS=field.wrapT=T.RepeatWrapping;
 field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter;
 field.generateMipmaps=field.needsUpdate=true;
 const sources=points.filter((p,i)=>p[3]>=.72||i%2===0);
 function geometry(n,segments){
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,segments));
    const anchors=[],seeds=[];
    for(const point of sources)for(let i=0;i<n;i++){
      anchors.push(...point.slice(0,4));seeds.push(point[4]??-5,rand(),rand(),rand())
    }
    g.instanceCount=sources.length*n;
    g.setAttribute('wick',new T.InstancedBufferAttribute(new Float32Array(anchors),4));
    g.setAttribute('phase',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
    return g
 }
 const u={time,ignition,lightLevel,wind:{value:field}};
 const header=`
   uniform float time,ignition,lightLevel;
   attribute vec4 wick,phase;
   varying vec3 gas;
   varying vec2 st;
   float burn(){return smoothstep(phase.x,phase.x+.39,ignition);}
 `;
 const smoke=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:u,
   vertexShader:header+`
    void main(){
      vec4 source=modelViewMatrix*vec4(wick.xyz,1.);
      float enabled=burn()*(1.-smoothstep(39.,106.,-source.z));
      if(enabled<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
      float h=uv.y;
      float T=time*.79+phase.y*71.;
      float drift=sin(7.4*h-T*1.79)+.372*cos(16.*h-T*3.8);
      vec3 center=vec3(h*h*(.533+.22*phase.z),.116+h*2.36,h*h*.118);
      center.xz+=h*vec2(.142*drift,.143*cos(T*2.42-h*7.4));
      source+=modelViewMatrix*vec4(center*wick.w,0.);
      source.x+=position.x*(.147+1.64*h)*wick.w;
      gl_Position=projectionMatrix*source;
      st=vec2(uv.x,h);
      gas=vec3(T,enabled,wick.w);
    }`,
   fragmentShader:`
    varying vec3 gas; varying vec2 st;
    uniform sampler2D wind;uniform float lightLevel;
    void main(){
       float h=st.y;
       vec2 q=vec2(st.x*5.7,h*8.56-gas.x*2.24);
       float front=texture2D(wind,q/256.).r-.5;
       float swirl=texture2D(wind,vec2(st.x*11.4+front*1.6,h*14.2-gas.x*3.3)/256.).r-.5;
       q.x+=front*2.64+swirl*.85;
       float n=texture2D(wind,q*2.43/256.).r+.62*texture2D(wind,q*5.03/256.).r;
       float line=(st.x-.5)+.30*front+.09*swirl+.055*(n-.72);
       float ribbon=exp(-22.*line*line)*smoothstep(.12,.78,n);
       float wisp=exp(-7.5*line*line)*smoothstep(.35,.92,n)*.36;
       float alpha=gas.y*(ribbon+wisp)*smoothstep(.0,.12,h)*pow(1.-h,1.65)*(.135+.125*gas.z);
       float night=clamp(lightLevel-1.,0.,1.);
       vec3 tint=mix(vec3(.64,.62,.58),vec3(.16,.19,.26),night);
       // Warm backlit golden rim & flame-scatter glow rising from the wick
       tint+=vec3(1.15,.44,.11)*exp(-h*4.8)+vec3(.38,.25,.11)*(1.-night)*smoothstep(.18,.82,n)*smoothstep(.1,.7,h);
       gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.334,.491,abs(st.x-.5))));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }`
 });
 const obj=mesh(root,geometry(1,19),smoke,false,false);obj.frustumCulled=false;obj.renderOrder=6;
 // A few illuminated flecks rise near the larger burning bowls.
 const flecks=new T.ShaderMaterial({
   uniforms:u,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
   vertexShader:header+`
    void main(){
       float t=time*(.327+.298*phase.y),age=fract(t+phase.z*17.1);
       float phaseAngle=phase.z*31.+age*8.;
       vec3 p=vec3(.482*age*age+age*.217*cos(phaseAngle),.109+age*(1.271+.861*phase.w),.31*age*sin(phaseAngle));
       vec4 pos=modelViewMatrix*vec4(wick.xyz+p*wick.w,1.);
       float a=burn()*smoothstep(.03,.14,age)*(1.-smoothstep(.29,.97,age));
       a*=smoothstep(.51,.98,wick.w)*(1.-smoothstep(18.,51.,-pos.z));
       gas=vec3(a*(.86+.14*sin(time*15.+phaseAngle)),phase.y,age);
       pos.xy+=position.xy*vec2(.012,.025)*(.52+.8*phase.y);
       gl_Position=projectionMatrix*pos;st=uv;
    }`,
    fragmentShader:`
      varying vec2 st;varying vec3 gas;
      void main(){
        float d=length(st-.5);
        gl_FragColor=vec4(1.95,.685,.123,gas.x*(1.-smoothstep(.02,.48,d)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
 });
 const fire=mesh(root,geometry(5,1),flecks,false,false);fire.frustumCulled=false;fire.renderOrder=8
}
