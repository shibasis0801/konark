import * as T from 'three';

// The two tangent components and the roughness share a linear texture.
// Keep the same UV derivatives for both, including on the moving ships.
export function surface(m,key,brightness=1,relief=.65,finish=1){
 const t=m.tex;
 const mat=new T.MeshStandardMaterial({map:t[key],normalMap:t[key+'form'],
   color:new T.Color(brightness,brightness,brightness),roughness:finish,vertexColors:true,
   normalScale:new T.Vector2(relief,relief),side:T.DoubleSide});
 const paving=key==='granite'||key==='redstone';
 mat.customProgramCacheKey=()=>paving?'flagstone-rg-roughness-b':'woven-normal-rg-roughness-b';
 mat.onBeforeCompile=s=>{
   if(paving){
     s.vertexShader='varying vec2 slabEdge;\n'+s.vertexShader.replace('#include <uv_vertex>',`
       #include <uv_vertex>
       vec2 span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
       slabEdge=min(uv,1.-uv)*span;
       vec2 hash=fract(instanceMatrix[3].xz*vec2(3.797,2.221)+instanceMatrix[3].zx*vec2(.347,4.551));
       vec2 tile=floor(hash*vec2(2.,4.));
       vec2 p=mix(uv,1.-uv,step(.5,fract(hash*9.)));
       vMapUv=(tile+.03125+.9375*p)*vec2(.5,.25);
       vNormalMapUv=vMapUv;
     `);
     s.fragmentShader='varying vec2 slabEdge; uniform sampler2D pore;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float d=min(slabEdge.x,slabEdge.y);
       float mineral=texture2D(pore,vMapUv*vec2(8.7,14.3)).g;
       float lip=smoothstep(-.006,.026+.019*mineral,d);
       diffuseColor.rgb*=mix(.62,1.,lip)*(.846+.987*mineral);
     `);
     s.uniforms.pore={value:t.grain};
   }
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
     vec3 fibre=texture2D(normalMap,vNormalMapUv).rgb;
     float roughnessFactor=clamp(roughness*fibre.b,.29,.99);
   `).replace('#include <normal_fragment_maps>',`
     vec2 slope=(fibre.rg*2.-1.)*normalScale;
     normal=normalize(tbn*vec3(slope,sqrt(max(.07,1.-dot(slope,slope)))));
   `)
 };
 return mat
}
