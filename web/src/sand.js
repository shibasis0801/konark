import {tracks} from './tracks.js';
import {huts,skiffs} from './moorings.js';
import {stalls} from './market.js';

// Local occlusion imprint at 24 texels per metre for thin contacts that fall
// between the sky probes. Gaussian lobes overlap in transmittance space.
function shadeSand(){
 const w=2208,h=816,field=new Uint8Array(w*h).fill(255);
 function stamp(x,z,rx,rz,a){
   const u=(x+34)*24,v=(z-56)*24,du=rx*24,dv=rz*24;
   for(let j=Math.max(0,Math.floor(v-1.56*dv));j<Math.min(h,v+1.56*dv);j++)
   for(let i=Math.max(0,Math.floor(u-1.56*du));i<Math.min(w,u+1.56*du);i++){
     const value=a*Math.exp(-2*(((i+.5-u)/du)**2+((j+.5-v)/dv)**2)),k=j*w+i;
     field[k]=Math.round(field[k]*(1-value))
   }
 }
 for(const [i,[x,z]] of stalls.entries()){
   stamp(x,z+.89,4.87,2.14,.61);
   for(const s of [-1,1])for(const p of [-1,1]){
     stamp(x+3.23*s,z+1.88*p,.25,.27,.87);
     stamp(x+2.25*s,z+.921+.571*p,.373,.352,.71);
   }
   for(let j=0;j<2;j++){
     const X=x+(i%2?1:-1)*(2.732-j*.656),r=.494-.09*j;
     stamp(X,z+1.593,r,r,.93);stamp(X,z+1.593,r*2,r*2,.58)
   }
   for(let j=0;j<3;j++)stamp(x+2.1-j*.527,z-.66,.46,.46,.85)
 }
 for(const s of [-1,1])stamp(12+s*3.7,59,2.8,2.39,.7);
 for(const [x,z,w,d] of huts){
   stamp(x,z,w*1.45,d*1.64,.74);
   for(const s of [-1,1])for(let j=0;j<=4;j++)stamp(x+(j-2)*w*.5,z+d*s,.356,.36,.84)
 }
 for(const [x,z,yaw,s,dry] of skiffs)if(dry)for(let j=-12;j<=12;j++){
   const t=j/12,X=x+sin(yaw)*t*3.88*s,Z=z+cos(yaw)*t*3.88*s;
   const r=.51+.84*s*(1-t*t);
   stamp(X,Z,r,r,.463-.235*t*t)
 }
 stamp(12,86.27,3.97,4.93,.69);
 const map=new T.DataTexture(field,w,h,T.RedFormat);
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;return map
}
import * as T from 'three';
import {dice,col,v,PI,sin,cos,TAU,grid,mesh,Batch} from './geometry.js';
import {strew} from './props.js';
import {levels} from './detail.js';

// Shell grit, compacted golden sand, and a wet strip at the high-water line.
// All three scales use the same metre coordinates as the coast mesh.
export function sand(m){
 m.traces=tracks();const contacts=shadeSand();
 const mat=new T.MeshStandardMaterial({map:m.tex.beach,normalMap:m.tex.patina,
   normalScale:new T.Vector2(.68,.68),vertexColors:true,roughness:.81,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{
   s.uniforms.trailHeight={value:m.traces.map};s.uniforms.footShade={value:contacts};
   s.uniforms.grit={value:m.tex.grain};
   s.uniforms.sandFine={value:m.tex.sandfine};s.uniforms.sandDamp={value:m.tex.sanddamp};
   s.uniforms.mirrorSampler=m.mirror.map;s.uniforms.mirrorMatrix=m.mirror.matrix;
   s.vertexShader='varying vec3 dune;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      dune=position;vNormalMapUv=dune.xz*.791;
   `);
   s.fragmentShader='varying vec3 dune;uniform sampler2D grit, trailHeight, footShade, mirrorSampler, sandFine, sandDamp;uniform mat4 mirrorMatrix;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`
       vec2 p=dune.xz;
       float grains=texture2D(grit,p*vec2(1.28,.99)).g;
       vec2 bank=mat2(.77,.63,-.63,.77)*p;
       float drift=texture2D(grit,bank*.039,2.).g;
       vec2 uv=bank*.263+drift*.041;
       vec3 pebble=texture2D(map,uv).rgb;
       vec3 shell=texture2D(map,p*.951).rgb;
       float sandLine=12.+sin(p.y*.4)*.54+cos(p.y*.783)*.083;
       float packed=(1.-smoothstep(1.14,3.35,abs(p.x-sandLine)+pebble.r*2.3-grains))*smoothstep(52.,59.,p.y);
       packed=max(packed,(1.-smoothstep(.81,2.35,abs(p.y-68.-sin(p.x*.75)*.399)))*(1.-smoothstep(11.,24.,abs(p.x-12.))));
       float wet=1.-smoothstep(.02,1.18,dune.y+1.74*(drift-.139)+.122*pebble.r);
       float salt=smoothstep(.059,.285,grains+drift-.14);
       float ridge=sin(bank.x*27.+3.1*sin(bank.y*.87)+2.45*drift+pebble.g);
       vec3 fine=vec3(1.22,.939,.657)*(.257+grains*1.58+salt*.052);
       vec3 base=mix(pebble*1.863,shell*2.4,.32);
       base=mix(base,fine,.39+packed*.361);
       base*=mix(vec3(1.07,1.,.885),vec3(1.2,1.09,.93),packed);
       base*=(.781+1.61*drift+ridge*.031)*mix(vec3(1.),vec3(.63,.57,.5),wet);
       // Well-worn tread between the market and the temple gate.
       float track=(1.-smoothstep(.15,.38,abs(abs(p.x-sandLine)-.864)))*
                    packed*smoothstep(58.,75.,p.y);
       base*=1.-.147*track;
       vec2 stampUV=(p+vec2(4.,-60.))/vec2(32.,24.);
       float nearby=1.-smoothstep(6.5,16.,length(vViewPosition));
       vec2 press=vec2(0.);
       if(nearby>0.&&all(greaterThan(stampUV,vec2(0.)))&&all(lessThan(stampUV,vec2(1.)))){
         vec3 e=vec3(1./1536.,1./1152.,0.);
         float depression=texture2D(trailHeight,stampUV).r-.251;
         press=vec2(texture2D(trailHeight,stampUV+e.xz).r-texture2D(trailHeight,stampUV-e.xz).r,
                    texture2D(trailHeight,stampUV+e.zy).r-texture2D(trailHeight,stampUV-e.zy).r)*nearby;
         base*=1.-nearby*(.61*depression-.227*(press.x-press.y));
       }
       float darkening=texture2D(footShade,(p+vec2(34.,-56.))/vec2(92.,34.)).r;
       base*=.13+.87*darkening;
       // Windblown shell grit piles up outside the traffic lane.
       float ruts=texture2D(grit,bank*.143+vec2(.28,.19)).g;
       base*=vec3(1.16,.975,.79)*(.75+.95*ruts+.16*salt);
       // Swept khondalite-ochre earth & coastal turf inside the temple compound
       // flanking the carved flagstones (replaces uniform flat sand in the court).
       float court=(1.-smoothstep(45.,57.,p.y))*(1.-smoothstep(74.,104.,abs(p.x-12.)))*smoothstep(3.8,4.9,dune.y);
       if(court>.01){
         float chip=texture2D(grit,p*2.65).g;
         float turf=smoothstep(.26,.74,drift*1.45+ruts*.65-.35);
         vec3 earth=mix(vec3(.88,.72,.56),vec3(.62,.58,.39),turf*.55)*(.76+.52*chip+.24*pebble.r);
         base=mix(base,earth,court*.68);
       }
       // Scanned sand at the size it was found, where the eye is near enough
       // to see it: trodden and dry up the beach, smooth and pitted where the
       // sea has just been. Two turns of the dry scan hide its repeat.
       float underfoot=1.-smoothstep(6.,38.,length(vViewPosition));
       vec2 lie=vec2(p.x,-p.y);
       const mat2 askew=mat2(.8,.6,-.6,.8);
       // Only fetch scans with nonzero weight. Evaluate the gradients
       // outside the branches to keep the mip footprint on the waterline.
       vec2 dx=dFdx(lie),dy=dFdy(lie),lumps=vec2(0.);
       if(underfoot>0.){
         float swap=smoothstep(.1,.2,drift);
         vec3 trod=vec3(0.),other=vec3(0.),swept=vec3(0.);
         if(wet<1.){
           if(swap<1.)trod=textureGrad(sandFine,lie/1.5,dx/1.5,dy/1.5).rgb;
           if(swap>0.)other=textureGrad(sandFine,askew*lie/2.07+.37,askew*dx/2.07,askew*dy/2.07).rgb;
         }
         if(wet>0.)swept=textureGrad(sandDamp,lie*.5,dx*.5,dy*.5).rgb;
         // The second scan lies turned, so its slope is turned back.
         lumps=mix(mix(trod.xy*2.-1.,(other.xy*2.-1.)*askew,swap),swept.xy*2.-1.,wet);
         base*=mix(1.,2.*mix(mix(trod.b,other.b,swap),swept.b,wet),underfoot*.86);
       }
       diffuseColor.rgb*=base;
     `).replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       roughnessFactor=clamp(.873-grains*.29-packed*.079-wet*.493,.293,.9);
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec2 d=texture2D(normalMap,uv*6.1).rg-.5;
       vec3 detail=mat3(viewMatrix)*vec3(d.x+.039*ridge+press.x*.736,0.,d.y+press.y*.736);
       normal=normalize(normal+detail*.746+mat3(viewMatrix)*vec3(lumps.x,0.,-lumps.y)*(1.15*underfoot));
     `).replace('#include <opaque_fragment>',`
       // Sand the last wave has just left holds a film of water. It
       // mirrors the sky, the hulls and the palms until it drains.
       float film=(1.-smoothstep(.1,.62,dune.y+.9*(drift-.139)))*smoothstep(-.4,.02,dune.y);
       if(film>.003){
         vec3 seen=normalize(vViewPosition);
         float graze=1.-clamp(dot(seen,normal),0.,1.);
         float mirrorPart=film*(.045+.955*pow(graze,4.3))*.93;
         vec2 ripplePush=(texture2D(normalMap,p*.37).rg-.5)*.012+press*.02;
         vec4 mc=mirrorMatrix*vec4(dune.x,0.,dune.z,1.);
         vec3 image=texture2D(mirrorSampler,clamp(mc.xy/mc.w+ripplePush,vec2(.004),vec2(.996))).rgb;
         outgoingLight=mix(outgoingLight,image,mirrorPart);
       }
       #include <opaque_fragment>
     `)
 };
 return mat
}
// Wind-blown fragments collect against the edges of the path. The two
// halves of each dried leaf turn independently around the central vein.
// The fragments large enough to be told apart are stones photographed in the
// round (props.js). Sand grit stays as it was.
export function scatter(parent,height,m){
 const rand=dice(732168),b=new Batch(),stones=[];
 for(let i=0;i<2100;i++){
    const side=rand()>.5?1:-1,along=i<1250;
    const x=along?12+side*(.81+rand()**.62*7.8):-42+rand()*115;
    const z=along?56.1+rand()*29.9:69+rand()*13;
    const y=height(x,z)+.003,a=TAU*rand(),h=.009+rand()**3*.076;
    if(i%5===1){
       const u=v(cos(a)*h*1.37,.027*rand(),sin(a)*h*1.37);
       const w=v(-sin(a)*h*.57,.012,cos(a)*h*.57),p=v(x,y,z);
       const mid=v(0,.008,0).add(p);
       const c=col(i%3===0?0x865f28:0xae8b45,.83+.64*rand());
       for(const s of [-1,1])b.face(p.clone().sub(u),mid.clone().addScaledVector(w,s),p.clone().add(u),mid,c)
    }else{
       const tone=.53+.98*rand();
       if(h>.03){
         const k=Math.min(1,(i%4?.66:.5)+.3*tone);
         stones.push({kind:'stone',x,y:y-.004,z,pick:(i*.618)%1,turn:a,span:2.1*h,sink:.24*h,tint:[k,k*.97,k*.9]})
       }else b.egg(x,y-.004,z,h,h*.37,h*.65,col(i%4?0xb29568:0x715336,tone),[.12,a,.27],5)
    }
 }
 const gritMesh=b.put(parent,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.846}),false);
 gritMesh.userData.noMirror=true;gritMesh.geometry.computeBoundingBox();
 levels(gritMesh,gritMesh.geometry.boundingBox,[[44,new T.BufferGeometry()]]);
 strew(parent,m,stones,{near:7,mid:20,far:72,cell:18,shadow:false})
}
