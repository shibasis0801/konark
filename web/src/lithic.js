import {lamps,spill} from './firelight.js';
import * as T from 'three';
// A shared geological field across joints and differently oriented carvings.
// Image detail is used as a modulation of reflectance, with direct illumination
// and the scale of the mineral grain independent of the source photograph.
// Each carved surface comes from a different photograph, exposed for a
// different hour. Measured mean tone of each source (luminance to the power
// 0.7); dividing by it sets every panel to the one reflectance of the wall.
const exposure={carved:.351,spoke04:.292,spoke05:.259,boss:.23,rim:.222,procession:.298,elephants:.298,surya:.298,
 sun:.532,door:.345,court:.349,faces:.222,gallery:.274,shrine:.341,wall:.276,axle:.401};
export function lithic(mat,m,profile='sculpture',source=''){
 const carving=profile==='sculpture';
 const level=(.2/(exposure[source]||.3)).toFixed(4);
 const core=profile==='core';
 const key=mat.customProgramCacheKey.bind(mat)();
 mat.customProgramCacheKey=()=>key+'-lithic-'+profile+level;
 const previous=mat.onBeforeCompile;
 mat.onBeforeCompile=function(s,r){
   previous.call(this,s,r);
   s.uniforms.stoneGrain={value:m.tex.grain};
   s.uniforms.grainNormal={value:m.tex.patina};
   s.vertexShader='varying vec3 mineralPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
    vec4 slab=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     slab=instanceMatrix*slab;
    #endif
    mineralPoint=(modelMatrix*slab).xyz;
    #include <project_vertex>
   `);
   s.uniforms.lightingWave=lamps;
   s.fragmentShader=spill+`
     varying vec3 mineralPoint;
     uniform sampler2D stoneGrain, grainNormal;
     float gritAt(vec2 p){return texture2D(stoneGrain,p).g;}
     float mineralHash(vec2 p){
        vec3 t=fract(p.xyx*.1031);
        t+=dot(t,t.yzx+33.33);
        return fract((t.x+t.y)*t.z);
     }
     float stratum(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mineralHash(i),mineralHash(i+vec2(1,0)),f.x),
                   mix(mineralHash(i+vec2(0,1)),mineralHash(i+1.),f.x),f.y);
     }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 raw=diffuseColor.rgb;
     vec3 M=mineralPoint;
     vec2 coords=vec2(M.x+.685*M.z,M.y-.48*M.z+.08*M.x);
     vec2 a=coords*vec2(1.51,3.48);
     // Reuse fast 2-octave stratum + cached mineral texture for geological variation
     float weather=stratum(a*.083)+.52*stratum(a*.35)-.76;
     float ferric=stratum(vec2(a.x*.76,a.y*.18)+.38*weather);
     vec2 gUV=coords*.879+vec2(.21,.018)*weather;
     vec2 gDetail=mat2(4.21,2.61,-2.61,4.21)*coords;
     float pore=gritAt(gUV);
     float crystal=gritAt(gDetail);
     float lum=dot(raw,vec3(.24,.62,.14));
     ${carving?`
       // Recover the softer colour of the host rock, retaining the shadows in
       // fine perforations where the depth grid is too coarse to resolve them.
       float k=pow(max(.00001,lum),.70)*${level};
       diffuseColor.rgb=mix(k*vec3(1.32,1.04,.799),raw*(${level}/.73),.2);
     `:core?`
       diffuseColor.rgb=mix(lum*vec3(1.29,1.035,.799),raw,.21)*1.08;
     `:`
       diffuseColor.rgb=mix(vec3(1.29,1.035,.82)*lum,raw,.42)*1.08;
     `}
     diffuseColor.rgb*=clamp(.778+.804*pore+.53*crystal+.245*weather,.57,1.46);
     diffuseColor.rgb*=mix(vec3(.947,.995,1.1),vec3(1.077,.984,.902),ferric);
     diffuseColor.rgb+=vec3(.052,.049,.045)*smoothstep(.31,.61,crystal);
     // Vertical monsoon weathering streaks strictly on upper tower tiers (skip on lower walls/wheels)
     if(M.y>9.5){
       float streak=stratum(vec2(coords.x*2.85+weather*.6,coords.y*.22))*(.55+.45*pore);
       float rainBand=smoothstep(9.5,24.,M.y)*smoothstep(.34,.76,streak);
       diffuseColor.rgb*=1.-rainBand*vec3(.14,.15,.16);
     }
     // Warm mineral ochre cavity enrichment inside deep carved perforations
     float cavityDark=1.-smoothstep(.08,.34,lum);
     diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,.96,.85),cavityDark*.45);
     float nearWall=smoothstep(15.67,15.865,abs(M.z))*(1.-smoothstep(16.48,16.73,abs(M.z)));
     float base=(1.-smoothstep(5.03,5.51+weather*.46,M.y))*nearWall;
     diffuseColor.rgb*=1.-base*vec3(.31,.305,.29);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     // Quartz/garnet flecks and worn khondalite edges catch dry coastal sun while deep carvings stay dusty matte
     roughnessFactor=clamp(.88-.24*smoothstep(.34,.72,crystal)-.09*smoothstep(.5,.9,pore)+.08*base,.56,.96);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     // Two layers of grain and chisel pits follow the tangent plane in metres.
     float grainFade=1.-smoothstep(9.,38.,length(vViewPosition));
     if(grainFade>.01){
       vec2 fine=texture2D(grainNormal,gDetail).xy*2.-1.;
       vec2 mid=texture2D(grainNormal,gUV).xy*2.-1.;
       vec2 grain=(fine*.44+mid*.55)*grainFade;
       vec3 slopes=mat3(viewMatrix)*vec3(grain.x,grain.y,.685*grain.x-.48*grain.y);
       normal=normalize(normal+slopes-normal*dot(slopes,normal));
     }
   `).replace('#include <opaque_fragment>',`
     vec3 worldStoneN=inverseTransformDirection(normal,viewMatrix);
     // Sunlit khondalite dust settling on upward-facing carved ledges & plinth tops
     float ledgeDust=smoothstep(.64,.96,worldStoneN.y)*smoothstep(6.,22.,mineralPoint.y);
     outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.09,1.03,.94)+vec3(.018,.014,.009),ledgeDust*.36);
     outgoingLight+=diffuseColor.rgb*warmth(mineralPoint)*1.57;
     #include <opaque_fragment>
   `);
 };
 return mat
}
export function sculpt(m,key,strength=.0028){
 const map=m.tex[key];
 return lithic(new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,
   roughness:.82,metalness:0,bumpMap:map,bumpScale:strength}),m,'sculpture',key)
}

