import {lamps,spill} from './firelight.js';
import * as T from 'three';
import {col,dice,grid,smooth,sin,cos,mix} from './geometry.js';

// A chipped perimeter, shallow crown, local depressions and joint undercut
// share the same topology. Heights are in metres. Each course stretches its
// stones independently and the mineral field is seeded per instance.
export function cutStone(id){
 const rng=dice(72345+71*id),phase=rng()*18,k=23,l=16;
 const leanX=(rng()-.5)*.007,leanZ=(rng()-.5)*.005;
 const chips=Array.from({length:24},()=>[rng(),Math.floor(rng()*4),.004+Math.pow(rng(),2.8)*.025,.006+.068*rng()]);
 const perimeter=[0,.001,.006,.013,.03,.064];
 function edge(i,n){
   if(i<6)return perimeter[i];
   if(n-i<6)return 1-perimeter[n-i];
   return .064+.872*(i-5)/(n-10)
 }
 function loss(j,t){
    let width=.002*(1+sin(86*t+j*3.3+phase)*.58+cos(71*t+phase*2)*.42);
    for(const [a,b,h,r] of chips)if(b===j)width+=h*Math.max(0,1-Math.abs(t-a)/r)**1.35;
    return width
 }
 return grid(k+10,l+10,(_,__,i,j)=>{
   let u=edge(i,k+10),v=edge(j,l+10);
   const x=u-.5,z=.5-v;
   const ex=loss(0,v),wx=loss(1,v),nz=loss(2,u),sz=loss(3,u);
   const bevel=Math.min(u,1-u,v*.7,(1-v)*.7);
   const corner=Math.max(0,.025-Math.min(u,1-u)-Math.min(v,1-v));
   const flake=Math.max(0,ex-u*.63,wx-(1-u)*.63,nz-v*.61,sz-(1-v)*.61)+corner*.36;
   const bend=.00147*sin(7.92*x+phase)*sin(11.93*z-phase)+.0012*cos(x*10.9+z*2.29+phase)
       +.00074*sin(12*x+z*16+phase)*cos(21*x-14*z)+.00045*sin(x*46-z*23)*cos(z*27+phase);
   const chamfer=1-smooth(0,.011+flake,bevel);
   const y=leanX*x+leanZ*z+bend+.00066*(rng()-.5)-.005*chamfer-.49*flake-(bevel===0?.028:0);
   u+=(ex*.37+corner*.25)*(1-smooth(0,.07,u))-(wx*.38+corner*.25)*smooth(.93,1,u);
   v+=(nz*.4+corner*.25)*(1-smooth(0,.07,v))-(sz*.39+corner*.25)*smooth(.93,1,v);
   const c=col(0xffffff,(.962+.064*rng())*(.46+.54*smooth(0,.008,bevel))*(1.-flake*7.2));
   return [u-.5,y,.5-v,c,u,v]
 })
}
export function floorFinish(mat){
 mat.onBeforeCompile=s=>{
   s.uniforms.lightingWave=lamps;
   s.vertexShader='varying vec2 floorPoint, piece, joint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 placed=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
     floorPoint=placed.xz;
     piece=(modelMatrix*instanceMatrix[3]).xz;
     vec2 noise=fract(piece*vec2(.764293,1.19458));
     vec2 course=(floorPoint-piece)*mix(.37,.76,noise.x);
     float a=6.2831853*noise.y;
     mat2 change=mat2(cos(a),-sin(a),sin(a),cos(a));
     vMapUv=change*course+noise;
     vNormalMapUv=vMapUv;
     joint=(.5-abs(position.xz))*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
     transformed.y+=.00135*sin(placed.x*10.9+piece.y)*cos(placed.z*7.1+piece.x*2.6);
   `);
   s.fragmentShader=spill+'varying vec2 floorPoint, piece, joint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 uv= vMapUv;
     vec2 seed=fract(piece*vec2(.764293,1.19458));
     vec2 g2=mat2(3.12,2.34,-2.34,3.12)*uv;
     float crystals=texture2D(map,g2+.73).g;
     float mica=texture2D(map,uv*14.2+vec2(.32,.82)).g;
     float sand=texture2D(map,floorPoint*.113).g;
     vec2 bump=texture2D(normalMap,uv*.161).rg-.5;
     vec2 veinUV=uv*.21+vec2(.31,.57)+bump*.009;
     float mottling=texture2D(map,veinUV,1.2).g;
     float line=texture2D(map,veinUV,.26).r;
     float warm=smoothstep(.138,.251,mottling);
     float grain=dot(diffuseColor.rgb,vec3(.25,.68,.07));
     vec3 c=mix(diffuseColor.rgb,grain*vec3(1.18,1.04,.926),.67);
     c*=vec3(.774+.84*crystals+.459*mica)*(.862+.88*sand);
     c*=mix(vec3(.928,1.01,1.115),vec3(1.14,1.04,.921),warm);
     float walk=1.-smoothstep(.47,2.21,abs(floorPoint.y-19.64+sin(.25*floorPoint.x)*.72));
     walk=max(walk,(1.-smoothstep(.53,1.73,abs(floorPoint.x-12.+.27*sin(.43*floorPoint.y))))*smoothstep(16.,26.,floorPoint.y));
     // Runoff at the plinth and small oil stains at the feet of the lamps.
     float runoff=(1.-smoothstep(.06,1.42,abs(abs(floorPoint.y)-16.59)))*smoothstep(.092,.256,sand+crystals*.37);
     vec2 lamp=vec2(abs(floorPoint.x-12.)-2.94,floorPoint.y-28.13);
     lamp.y-=1.198*clamp(floor(lamp.y/1.198+.5),0.,20.);
     float oil=(1.-smoothstep(.071,.31,length(lamp)+.142*mica-.358*crystals))*smoothstep(.056,.17,sand);
     float damp=clamp(oil+.469*runoff,.0,.91);
     c*=mix(vec3(1.),vec3(.442,.368,.261),damp);
     c*=.925+.169*seed.x+.061*walk;
     // Local polish on the path and fine ochre/calcite seams, eroded at joints.
     float seam=min(joint.x,joint.y);
     float bed=sin(uv.x*6.+1.9*sin(uv.y*2.27+seed.x*7.)+uv.y*5.+.29*mottling+.133*line+.05*crystals);
     float bright=1.-smoothstep(.001,.056,abs(bed));
     float split=1.-smoothstep(.001,.014,abs(bed+.29));
     c+=vec3(.039,.032,.024)*bright*smoothstep(.3,.74,seed.x);
     c*=1.-split*smoothstep(.67,.89,seed.y)*.429;
     c*=.9+.13*smoothstep(.001,.041,seam+(.19-mica)*.068);
     c+=vec3(.043,.034,.019)*smoothstep(.28,.54,mica+crystals*.41);
     float dust=(1.-smoothstep(.006,.046,seam))*(.1+.26*smoothstep(.11,.23,crystals));
     c=mix(c,vec3(.213,.163,.111)*(.63+1.41*sand),dust);
     float stage=1.-smoothstep(.02,.39+.27*sand,abs(abs(floorPoint.y)-16.26));
     c*=1.-.36*stage;
     diffuseColor.rgb=c;
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(.866-.487*crystals-.295*sand-.16*walk+.11*dust-.315*damp,.22,.93);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec2 ripple=texture2D(normalMap,g2+.73).rg-.5;
     vec2 pores=texture2D(normalMap,uv*14.2+vec2(.32,.82)).rg-.5;
     vec2 chisel=(ripple*.85+pores*.41+bump*.51)*(1.-.41*walk-.29*damp);
     vec3 slopes=mat3(viewMatrix)*vec3(chisel.x,0.,chisel.y);
     normal=normalize(normal+slopes-normal*dot(slopes,normal));
   `).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*warmth(vec3(floorPoint.x,5.065,floorPoint.y))*1.61;
     // The reflection of the nearest wick is displaced towards the eye.
     // Evaluate the lobe around the chipped, worn tangent of this slab.
     if(lightingWave>0.&&abs(floorPoint.x-12.)<7.&&floorPoint.y>24.&&floorPoint.y<56.){
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        vec3 ray=reflect(-V,n);
        float hitZ=floorPoint.y+.249*ray.z/max(.056,ray.y);
        float i=clamp(floor((hitZ-28.13)/1.198+.5),0.,20.);
        vec3 delta=vec3(sign(floorPoint.x-12.)*2.94+12.-floorPoint.x,.249,28.13+1.198*i-floorPoint.y);
        float enabled=smoothstep(.99+.084*i,1.26+.084*i,lightingWave);
        vec3 H=normalize(V+normalize(delta));
        float h=max(0.,dot(n,H));
        float gloss=pow(h,72.+169.*walk+56.*crystals);
        float spark=.41*pow(h,17.)+gloss*(1.36+1.13*damp);
        float fall=.349*enabled/(.326+dot(delta,delta));
        outgoingLight+=vec3(1.,.37,.064)*spark*fall*(.54+2.04*crystals);
     }
     #include <opaque_fragment>
   `)
 }
}

