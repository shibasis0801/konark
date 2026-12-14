import * as T from 'three';

// The centre and four outer taps classify a broad region of shade or
// sunlight. Keep Three's full kernel in the penumbra and for photographs.
export function movingFilter(scene){
 const name='shadowmap_pars_fragment';
 const src=T.ShaderChunk[name],mode={value:false,bias:{value:0}};
 const out=src.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
 const start=src.indexOf('shadow = (',src.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'));
 if(start<0||out<start)throw Error('Unexpected shadow filter interface');
 // Classify with the centre and corners. In partial shadow, finish
 // the kernel with the twelve other taps instead of fetching five twice.
 const taps=src.slice(start,out).split('\n').map(s=>s.trim().replace(/\s*\+$/,'')).filter(s=>s.startsWith('texture2DCompare('));
 if(taps.length!==17)throw Error('Unexpected PCF kernel');
 const first=new Set([0,2,8,14,16]);
 const group=selected=>taps.filter((_,i)=>first.has(i)===selected).join(' +\n');
 const decision=`
   float corners = ${group(true)};
   if(interactiveShadows && (corners==0. || corners==5.)) shadow=corners*.2;
   else shadow = (corners + ${group(false)}) * (1.0 / 17.0);
 `;
 T.ShaderChunk[name]='uniform bool interactiveShadows;\n'+src.slice(0,start)+decision+src.slice(out);
 // Match the texture footprint to the accumulated samples. Never bias
 // shadow maps, visibility fields, photos or an explicitly biased lookup.
 const biased=[T.ShaderChunk.map_fragment,T.ShaderChunk.normal_fragment_maps].map(code=>
   code.replaceAll('map, vMapUv )','map, vMapUv, sampleBias )')
       .replaceAll('normalMap, vNormalMapUv )','normalMap, vNormalMapUv, .54*sampleBias )'));
 const seen=new Set();
 scene.traverse(o=>{
   const mat=o.material;
   if(!mat||seen.has(mat)||!o.receiveShadow)return;
   seen.add(mat);
   if(mat.isShaderMaterial){mat.uniforms.interactiveShadows=mode;return}
   const prepare=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-shadow-filter';
   mat.onBeforeCompile=function(shader,r){
     prepare.call(this,shader,r);
     shader.uniforms.interactiveShadows=mode;
     shader.uniforms.sampleBias=mode.bias;
     shader.fragmentShader='uniform float sampleBias;\n'+shader.fragmentShader
       .replace('#include <map_fragment>',biased[0])
       .replace('#include <normal_fragment_maps>',biased[1])
       .replace('texture2D(stoneGrain,p)','texture2D(stoneGrain,p,sampleBias)')
       .replace('texture2D(map,uv*vec2(12.83,14.4))','texture2D(map,uv*vec2(12.83,14.4),sampleBias)')
       .replace('texture2D(map,g2+.73)','texture2D(map,g2+.73,sampleBias)')
   }
 });
 return mode
}
