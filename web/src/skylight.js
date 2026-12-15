// Low-frequency light transport from scan/skylight.mjs. Unlike the screen
// pass this also works on occluders behind the player, and on both render
// paths. A moving body samples the same field as the paving beneath it.
import {lightLevel} from './firelight.js';
export const cloudProjection=`
 vec2 highCloud(vec3 d, float seconds){
   vec3 drift=vec3(.00083,.000012,-.00033)*(seconds-1.);
   vec3 ray=normalize(d-drift*smoothstep(-.03,.38,d.y));
   return vec2(atan(ray.z,ray.x)*.159154943+.682,
               .5+max(0.,asin(clamp(ray.y,-1.,1.)))*.405);
 }
 float sunCover(sampler2D skyMap,vec3 p, vec3 ray,float seconds){
   vec3 column=normalize(ray*461.+p);
   vec3 sampleSky=textureLod(skyMap,highCloud(column,seconds),3.6).rgb;
   return smoothstep(.24,.61,sampleSky.r+.43*(sampleSky.r-sampleSky.b));
 }
`;
const ambient=`
 varying vec3 bakedPoint;
 uniform sampler2D visibilityGrid, cloudSheet;
 uniform vec3 coastOrigin, skyRay;
 uniform float cloudTime, skyPhase;
 vec3 atLayer(vec2 xz, float i){
    vec2 tile=vec2(mod(i,8.),floor(i/8.));
    return texture2D(visibilityGrid,(tile+clamp(xz,vec2(.001563),vec2(.998437)))/vec2(8.,6.)).rgb;
 }
 vec3 skyVisible(vec3 p,vec3 n){
    // Offset towards the receiving hemisphere. On high roofs the spacing
    // increases quadratically. At walking height it is 37.5 cm vertically.
    p+=n*vec3(.373,.296+.213*min(8.,max(0.,p.y-14.)*.328),.373);
    p.y+=.094;
    vec2 st=(p.xz+vec2(68.,58.))/160.;
    float above=max(0.,p.y-14.);
    float slice=clamp(min(32.,(p.y-2.)/.375)+
            (sqrt(.140625+.976*above)-.375)/.488,0.,46.999);
    float bounds=max(max(abs(st.x-.5),abs(st.y-.5)),max((p.y-65.)*.05,(3.4-p.y)*.36));
    if(bounds>.5)return vec3(1.);
    vec3 a=atLayer(st,floor(slice)),b=atLayer(st,floor(slice)+1.);
    vec3 vis=mix(a,b,fract(slice));
    float hemisphere=clamp(vis.r+.622*dot(n.xz,vis.gb-vis.rr),0.,1.);
    // Warm reflected light from the sunlit khondalite paving and sand on
    // downward-facing overhangs and eaves; cooler zenith sky fill on top-facing stone.
    float access=1.-pow(1.-hemisphere,1.32);
    float night=clamp(skyPhase-1.,0.,1.);
    vec3 warmUnder=mix(vec3(.335,.222,.138),vec3(.19,.155,.13),night);
    vec3 coolOver=mix(vec3(.248,.224,.198),vec3(.18,.195,.235),night);
    vec3 cavity=mix(warmUnder,coolOver,clamp(n.y*.5+.5,0.,1.));
    vec3 bounceLift=vec3(.075,.042,.018)*clamp(-n.y*.65+.35,0.,1.)*(1.-night)*(1.-access*.6);
    vec3 irradiance=mix(cavity,vec3(1.06,1.032,1.022),access)+bounceLift;
    return mix(irradiance,vec3(1.),smoothstep(.454,.5,bounds));
 }
`;
export function skylight(world,m,time,sun){
 const done=new Set();
 world.traverse(o=>{
   const mat=o.material;
   if(!o.isMesh||done.has(mat)||(!mat.isMeshPhongMaterial&&!mat.isMeshStandardMaterial&&!mat.isMeshLambertMaterial))return;
   done.add(mat);
   const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-skyfield';
   mat.onBeforeCompile=function(s,r){
     prev.call(this,s,r);
     Object.assign(s.uniforms,{visibilityGrid:{value:m.tex.skylight},coastOrigin:{value:world.position},skyRay:{value:sun},
        skyPhase:lightLevel,cloudSheet:{value:m.tex.sky},cloudTime:time});
     s.vertexShader='varying vec3 bakedPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
       vec4 receiver=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         receiver=instanceMatrix*receiver;
       #endif
       bakedPoint=(modelMatrix*receiver).xyz;
       #include <project_vertex>
     `);
     s.fragmentShader=ambient+cloudProjection+s.fragmentShader.replace('#include <lights_fragment_end>',`
       #include <lights_fragment_end>
       vec3 outsideNormal=inverseTransformDirection(normal,viewMatrix);
       vec3 skyExposure=skyVisible(bakedPoint-coastOrigin,outsideNormal);
       vec3 courtP=bakedPoint-coastOrigin;
       if(courtP.z>59.5&&courtP.z<71.&&courtP.y<10.&&courtP.x>-11.&&courtP.x<31.){
          // One nearest hanging oil light, with an inverse square falloff.
          vec3 pt=courtP.x<-.87?vec3(-7.23,6.92,65.521):
            courtP.x<12.?vec3(5.2,6.93,65.831):
            courtP.x<22.6?vec3(20.69,6.945,64.501):vec3(24.27,6.89,67.901);
          vec3 delta=pt-courtP;
          float d2=dot(delta,delta);
          float facing=.15+.85*max(dot(outsideNormal,delta*inversesqrt(.003+d2)),0.);
          float lit=facing*(.719+.033*sin(cloudTime*8.331+pt.x))/(.147+d2);
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.395,.103)*lit*(1.-smoothstep(5.,11.,d2));
          // Soft warm bounce off ochre sand under the canopy.
          skyExposure*=mix(vec3(1.04,.883,.714),vec3(1.),smoothstep(.24,.899,skyExposure.r));
       }
       reflectedLight.indirectDiffuse*=skyExposure;
       if(courtP.z>64.6&&courtP.z<75.4&&(courtP.x< -12.||courtP.x>30.)&&courtP.y<10.){
         vec2 d=courtP.x< -23.?vec2(-27.81,67.171):courtP.x<0.?vec2(-18.33,71.86):
           courtP.x<42.?vec2(35.58,72.35):vec2(47.56,68.73);
         vec3 delta=vec3(abs(courtP.x-d.x)-2.68,courtP.y-6.57,courtP.z-d.y+.43);
         float glow=1./(.44+dot(delta,delta));
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.49,.162)*glow*2.45;
       }
       if(abs(courtP.x-60.)<9.8&&abs(courtP.z)<9.8&&courtP.y>8.46&&courtP.y<15.19){
          vec2 offset=abs(courtP.xz-vec2(60.,0.));
          vec2 wick=offset-vec2(5.17,6.74);
          float d=dot(wick,wick)+pow(abs(courtP.y-9.86),2.);
          float fall=(1.+.069*sin(cloudTime*9.43+offset.x))/(.48+d);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.249,.19,.145)+vec3(1.,.416,.09)*fall*2.56);
       }
       reflectedLight.indirectSpecular*=mix(skyExposure,vec3(1.),.215);
       if(skyPhase<.5){
          float cover=sunCover(cloudSheet,bakedPoint,skyRay,cloudTime);
          reflectedLight.directDiffuse*=1.-cover*.284;
          reflectedLight.directSpecular*=1.-cover*.43;
       }
     `);
   }
 })
}
