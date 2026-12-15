import * as T from 'three';
import {sin,cos,dice,clamp} from './geometry.js';
// Phase and dispersion are shared by the ocean surface, spray and ships.
const train=[[.248,.099,.178,1.26],[.124,-.226,.297,1.85],[.089,.376,.407,2.22],[.043,.753,-.105,-2.72],[.036,-.45,.946,3.11],[.021,1.22,1.06,3.83]];
export const swellShader='float swell(vec2 p){return '+train.map(([a,x,z,k])=>a+'*sin(dot(p,vec2('+x+','+z+'))+time*('+k+'))').join('+')+';}';
// Fold the finite-difference offset into the phase. Reusing sin and cos
// gives exactly the same forward differences without two more wave trains.
export const slopeShader='vec3 waveShape(vec2 p){vec3 result=vec3(0.);'+train.map(([a,x,z,k])=>{
 const d=q=>((Math.cos(q*.11)-1)*a/.11).toFixed(11);
 const c=q=>(Math.sin(q*.11)*a/.11).toFixed(11);
 return '{float phase=dot(p,vec2('+x+','+z+'))+time*('+k+');'+
    'result+=sin(phase)*vec3('+a+','+d(x)+','+d(z)+');'+
    'result.yz+=cos(phase)*vec2('+c(x)+','+c(z)+');}'
}).join('')+'return result;}';
export function height(x,z,t){
 let h=0;
 for(let j=0;j<5;j++){
   const [a,k,l,w]=train[j];
   h+=a*sin(x*k+z*l+t*w)
 }
 return h
}
// Approximate displacement by integrating fore, aft and beam samples. The
// longer hulls suppress the short-period component of pitch and roll.
export function floatShip(b,yaw,t,s){
 const x=b.position.x,z=b.position.z,c=cos(yaw),q=sin(yaw);
 const at=(u,v)=>height(x+s*(u*c+v*q),z+s*(v*c-u*q),t);
 const fore=at(0,-9),aft=at(0,9),port=at(-3,0),star=at(3,0);
 b.position.y=.29*at(0,0)+.16*(fore+aft)+.195*(port+star);
 const pitch=(fore-aft)/(18*s);
 const roll=(star-port)/(6*s);
 b.rotation.set(pitch*.89,yaw,roll*.47,'YXZ')
}
export function spray(scene,boats,time,speed,motion,lightLevel){
 const rand=dice(99268),count=320*boats.length;
 const geometry=new T.BufferGeometry();
 const seeds=new Float32Array(count*3);
 for(let j=0;j<count*3;j++)seeds[j]=rand();
 geometry.setAttribute('position',new T.BufferAttribute(seeds,3));
 const mat=new T.ShaderMaterial({
   uniforms:{boats:{value:boats},time,speed,motion,lightLevel},depthWrite:false,transparent:true,
   vertexShader:`
     uniform vec4 boats[7];
     uniform float time,speed,motion[7],lightLevel;
     varying float opacity,vAge,vSeed;
     ${swellShader}
     void main(){
       vec4 vessel=boats[gl_VertexID/320];
       float age=fract(position.x+time*(.86+.44*position.z));
       vAge=age;vSeed=position.y*17.3+position.z*31.7;
       float z=-13.81+position.y*position.y*9.4+age*3.5;
       float keel=clamp(1.-z*z/196.,0.,1.);
       float x=(2.58*pow(keel,.7)+.26+age*position.z*1.72)*((gl_VertexID%2)==0?1.:-1.);
       float s=sin(vessel.z),c=cos(vessel.z);
       vec2 at=vessel.xy+vec2(x*c+z*s,z*c-x*s)*vessel.w;
       float y=swell(at)+.075+age*(1.-age)*speed*position.z*(1.88-position.y);
       vec4 p=viewMatrix*vec4(at.x,y,at.y,1.);
       gl_Position=projectionMatrix*p;
       // Spray starts as dense droplets and atomises into wider sunlit mist puffs
       float puff=mix(1.,2.15,age);
       gl_PointSize=clamp((44.+86.*position.z)*puff/max(1.,-p.z),1.5,14.);
       opacity=smoothstep(0.,.12,age)*(1.-age)*(.46+.24*position.z)*speed*motion[gl_VertexID/320]*(1.-.38*max(0.,lightLevel-1.))*(1.-smoothstep(68.,195.,-p.z));
     }`,
   fragmentShader:`
     uniform float lightLevel;
     varying float opacity,vAge,vSeed;
     void main(){
       vec2 q=gl_PointCoord-.5;
       float r=length(q);
       if(r>.5)discard;
       float ang=atan(q.y,q.x)+vSeed;
       float wisp=.78+.22*sin(ang*3.+vSeed)*cos(r*11.-vAge*4.);
       float droplets=1.-smoothstep(.08,.48,r/wisp);
       float mist=exp(-r*r*9.5);
       float mask=mix(droplets,mist,smoothstep(.15,.75,vAge));
       float amber=clamp(lightLevel,0.,1.),night=clamp(lightLevel-1.,0.,1.);
       vec3 col=mix(vec3(.92,.96,.99),vec3(1.,.86,.69),amber);
       col=mix(col,vec3(.42,.52,.66),night);
       gl_FragColor=vec4(col,mask*opacity);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
 const particles=new T.Points(geometry,mat);particles.frustumCulled=false;scene.add(particles)
}

