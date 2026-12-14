// Sails, awnings and leaves are thin. Sunlight that falls on the far side
// comes through tinted by the weave or the leaf, brightest when the eye
// looks toward the sun. A waxy leaf also throws a glint off its near side.
export function translucent(mat,{pass=.5,tint=[1,1,1],sheen=0,gloss=24,rim=0}={}){
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 const tag='-thin'+[pass,tint,sheen,gloss,rim].join();
 mat.customProgramCacheKey=()=>key+tag;
 mat.defines={...mat.defines,THIN_SHEET:1};
 mat.onBeforeCompile=function(s,r){
   prev.call(this,s,r);
   s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',`
     #include <lights_fragment_begin>
     #if NUM_DIR_LIGHTS > 0
     {
       vec3 sunward=directionalLights[0].direction,sunLight=directionalLights[0].color*sunShade;
       float behind=max(0.,-dot(geometryNormal,sunward));
       float along=max(0.,dot(geometryViewDir,-sunward));
       float through=behind*(1.+1.7*along*along*along)+.2*along*along*step(0.,-dot(geometryNormal,sunward));
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(${tint.join()})*sunLight*(through*${pass.toFixed(4)}*RECIPROCAL_PI);
       #if ${sheen>0?1:0}
         vec3 halfway=normalize(sunward+geometryViewDir);
         float facing=max(0.,dot(geometryNormal,sunward));
         reflectedLight.directDiffuse+=sunLight*(pow(max(0.,dot(geometryNormal,halfway)),${gloss.toFixed(2)})*facing*${sheen.toFixed(4)});
       #endif
       #if ${rim>0?1:0} && NUM_HEMI_LIGHTS > 0
         float graze=pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),4.);
         reflectedLight.indirectDiffuse+=hemisphereLights[0].skyColor*(graze*${rim.toFixed(4)});
       #endif
     }
     #endif
   `)
 };
 return mat
}
// The crown of a palm rides its trunk in the sea breeze and every leaflet
// trembles. Height above the ground sets how far each point may travel.
export const sway=`
 vec3 palmSway(vec3 p,float seconds){
   float lift=smoothstep(2.2,14.,p.y),phase=seconds*.83+p.x*.05+p.z*.043;
   return lift*vec3(.17*sin(phase)+.05*sin(phase*2.7+1.3),0.,.12*cos(phase*.9+.7));
 }
 vec3 leafFlutter(vec3 p,float seconds){
   float lift=smoothstep(2.2,9.,p.y);
   return lift*vec3(.022*sin(seconds*3.9+p.x*4.1+p.z*3.3+p.y*2.),.028*sin(seconds*3.1+p.x*3.7+p.z*2.9),.018*cos(seconds*4.3+p.z*4.6+p.y*1.7));
 }
`;
