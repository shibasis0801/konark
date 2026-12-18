import {waterTiles} from './water-tiles.js';
import * as T from 'three';
import {sternField} from './wake.js';
import {cloudProjection} from './skylight.js';
import {sunlight} from './sunlight.js';
import {swellShader,slopeShader,spray} from './swell.js';
import {Water} from 'three/examples/jsm/objects/Water.js';
import {v,PI,TAU,cos,clamp,sin,grid,mesh,mix,smooth} from './geometry.js';
export const sun=v(.88,.51,.445).normalize();
// xy: how far the gust patches drift downwind each second, z: seconds, w: strength.
export const gustWind={value:new T.Vector4(0,0,0,0)};
import {lightLevel} from './firelight.js';
import {slim} from './stage.js';
export {lightLevel};
const moon='normalize(vec3(-.681,.154,.82))';
export const shore=x=>92+4.1*sin(.031*x)+2.1*cos(.073*x)+1.26*sin(.14*x);
export function atmosphere(scene,m,renderer,clock){
 const sky=new T.Mesh(new T.SphereGeometry(4250,48,24),new T.ShaderMaterial({
  uniforms:{skyTime:clock,sky:{value:m.tex.sky},amber:{value:m.tex.amber},veil:{value:m.tex.skyveil},lightLevel,star:{value:sun}},side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 ray;
    void main(){ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
  fragmentShader:`${cloudProjection}
    uniform float skyTime;
    uniform sampler2D sky,amber,veil;uniform float lightLevel;uniform vec3 star; varying vec3 ray;
    float skyHash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float skyNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(skyHash(i),skyHash(i+vec2(1.,0.)),f.x),mix(skyHash(i+vec2(0.,1.)),skyHash(i+1.),f.x),f.y);
    }
    float skyFbm(vec2 p){
      float v=0.,a=.5;mat2 r=mat2(.8,-.6,.6,.8);
      for(int i=0;i<4;i++){v+=a*skyNoise(p);p=r*p*2.04+vec2(7.3,4.1);a*=.5;}
      return v;
    }
    void main(){
      vec3 D=normalize(ray);
      float alt=asin(clamp(D.y,-1.,1.));
      vec2 p=highCloud(D,skyTime);
      vec3 c;
      vec2 veilUV=vec2(p.x+.000112*skyTime,clamp(alt*.637,.003,.995));
      vec3 vapour=texture2D(veil,veilUV).rgb-.5;
      // Optical-thickness step toward the sun for realistic silver-gold cloud rims
      vec2 sunStep=vec2((star.z*D.x-star.x*D.z)*.012,(star.y-D.y)*.018);
      vec3 vapourSun=texture2D(veil,vec2(veilUV.x+sunStep.x,clamp(veilUV.y+sunStep.y,.003,.995))).rgb-.5;
      float cover=smoothstep(.009,.123,alt)*(1.-smoothstep(1.21,1.55,alt));
      // Delicate high-altitude coastal cirrus projected on the curved upper dome
      float cirrus=0.;
      if(D.y>.025){
        vec2 domeUV=D.xz/(D.y+.17)*1.15+vec2(.0032,-.0014)*skyTime;
        float streak=skyFbm(domeUV*vec2(1.4,3.1)+vec2(skyFbm(domeUV*1.9)*.65));
        cirrus=smoothstep(.54,.84,streak)*smoothstep(.025,.2,D.y)*(1.-smoothstep(.88,1.,D.y));
      }
      float glare=max(0.,dot(D,star));
      // Silver lining on sunlit daytime cumulus rims + delicate cirrus streaks
      if(lightLevel<=.5){
        c=texture2D(sky,p).rgb;
        c*=1.+cover*(.39*vapour.x+.12*vapour.z);
        float rim=max(0.,vapour.x-vapourSun.x)*cover*(.35+1.1*pow(glare,4.));
        c+=vec3(1.,.96,.88)*(rim*.24+cirrus*.085*(.6+.6*pow(glare,3.)));
        c=mix(vec3(.831,.738,.604),c,smoothstep(-.006,.145,alt));
        c*=mix(vec3(1.),vec3(.76,.93,1.11),smoothstep(.035,.376,alt));
        c+=vec3(1.,.82,.63)*(.27*pow(glare,46.)+.53*pow(glare,410.)+12.*smoothstep(.99996,.999988,glare));
      }else{
        float az=.60046+atan(D.z*star.x-D.x*star.z,dot(D.xz,star.xz))*.15915494;
        az-=.000029*(skyTime-1.)*smoothstep(.046,.35,alt);
        float lookup=alt+(.10431-asin(star.y))*(1.-smoothstep(.25,1.5,alt));
        vec2 uvSun=vec2(az,clamp(lookup*.63662,.001,.998));
        vec3 dome=texture2D(amber,uvSun).rgb;
        // Suppress thin, high-frequency white streaks in the photographed
        // cloud dome while retaining structure in the large banks of cloud.
        vec3 base=textureLod(amber,uvSun,4.3).rgb;
        float mask=smoothstep(.104,.21,alt)*(1.-smoothstep(.29,.418,abs(az-.63)));
        dome=mix(dome,min(dome,base+.0035),.95*mask);
        vec3 skyLight=(exp2(dome*8.)-1.)*.125;
        float fall=smoothstep(.03,.45,alt);
        float glow=pow(glare,8.);
        vec3 gold=mix(vec3(.99,.54,.21),vec3(1.0,.835,.62),fall);
        vec3 blue=mix(vec3(.36,.45,.59),vec3(.24,.40,.61),fall);
        vec3 tone=mix(blue,gold,glow*(1.-.74*fall));
        float late=lightLevel-1.;
        // Roll the brightest cloud banks into the shoulder of the display curve
        // before adding the solar disk. This keeps colour in the sky and sea.
        c=skyLight*tone*mix(.47,.128,late);
        float wisps=mix(vapour.y,vapour.z,late);
        c*=1.+cover*(.335*wisps+.152*vapour.x);
        // Sun-marched warm apricot/gold silver-lining along sunrise cloud banks
        float cloudRim=max(0.,(vapour.y-vapourSun.y)*.75+(vapour.x-vapourSun.x)*.35)*cover;
        float mieRim=.25+1.65*pow(glare,5.);
        c+=cloudRim*mieRim*mix(vec3(.92,.46,.16),vec3(.07,.09,.15),late)*(1.-.65*late);
        c+=cover*max(wisps,0.)*mix(vec3(.165,.092,.038),vec3(.026,.032,.054),late);
        // High sunrise cirrus catching rose-gold light above the Bay of Bengal
        c+=cirrus*mix(vec3(.42,.22,.10)*(.45+1.1*pow(glare,3.)),vec3(.018,.025,.046),late);
        float energy=dot(c,vec3(.29,.61,.10));
        c/=1.+.235*max(energy-.72,0.);
        c*=mix(vec3(1.09,.93,.79),vec3(.70,.86,1.08),smoothstep(.113,.51,alt));
        c=mix(c,mix(vec3(.010,.032,.078),vec3(.52,.13,.04),glow),late*.36);
        c+=vec3(1.,.35,.08)*(.17*pow(glare,48.)+.20*pow(glare,350.))*(1.-late);
        c=mix(vec3(.201,.189,.16)*mix(1.,.197,late),c,smoothstep(-.036,.019,alt));
        float rSun=length(D-star),edgeSun=max(.00019,fwidth(rSun));
        float sunDisk=1.-smoothstep(.00465-edgeSun,.00465+edgeSun,rSun);
        c+=vec3(1.,.64,.25)*(33.*sunDisk+.68*exp(-rSun*44.))*(1.-late);
        if(late>.39 && alt>-.002){
          vec3 lunar=${moon};
          float g=max(0.,dot(lunar,D)),r=length(lunar-D);
          float phase=smoothstep(.39,.89,late);
          float moonRad=.0096;
          float edge=max(.00038,min(.0035,fwidth(r)));
          float sphere=1.-smoothstep(moonRad-edge,moonRad+edge,r);
          // Only the lunar disc needs the two four-octave noise fields.
          vec3 moonSurf=vec3(0.);
          if(sphere>0.){
            vec3 mRight=normalize(cross(vec3(0.,1.,0.),lunar));
            vec3 mUp=cross(lunar,mRight);
            vec2 mUV=vec2(dot(D-lunar,mRight),dot(D-lunar,mUp))/moonRad;
            float r2=clamp(dot(mUV,mUV),0.,1.);
            float limb=pow(max(0.,1.-r2),.32);
            float maria=skyFbm(mUV*2.35+vec2(1.4,-.7))*.68+skyFbm(mUV*5.8+vec2(-2.1,1.3))*.32;
            float darkBasalt=smoothstep(.42,.74,maria);
            float craters=skyNoise(mUV*14.5)*.14;
            moonSurf=mix(vec3(.56,.60,.69),vec3(1.06,1.03,.96),1.-darkBasalt*.52+craters)*(.58+.42*limb);
          }
          // Luminous atmospheric corona + subtle iridescent ice-crystal ring around the full moon
          float corona=pow(g,24.)*.085+pow(g,420.)*.18+pow(g,4800.)*.34;
          float haloRing=exp(-pow((r-.044)/.014,2.))*.026;
          vec3 haloCol=mix(vec3(.96,.85,.70),vec3(.58,.74,1.),smoothstep(.034,.054,r));
          c+=phase*(vec3(.76,.83,1.)*corona+haloCol*haloRing+sphere*moonSurf*1.85);
          // Moonlit silver glow on wisps near the moon
          c+=phase*cover*max(wisps,0.)*pow(g,5.)*vec3(.11,.15,.22);
          // Gossamer Kartika night Milky Way stardust band away from lunar glare
          if(alt>.16){
            vec3 mwAxis=normalize(vec3(.42,.68,-.60));
            float band=exp(-pow(dot(D,mwAxis)*4.4,2.));
            float mwCloud=skyFbm(vec2(atan(D.z,D.x)*2.4,D.y*5.2)+vec2(1.7,.9));
            float dustRift=smoothstep(.46,.68,skyFbm(vec2(atan(D.z,D.x)*5.1,D.y*9.6)));
            c+=phase*smoothstep(.16,.58,alt)*(1.-pow(g,3.))*band*(.018*mwCloud*(1.-.55*dustRift))*vec3(.68,.77,1.);
          }
          // Two-scale twinkling spectral starfield (avoiding the moon disk)
          float noMoon=1.-smoothstep(moonRad,moonRad*2.2,r);
          vec2 s=vec2(az*2590.,alt*432.);
          vec2 id=floor(s);
          vec3 hash=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
          hash+=dot(hash,hash.yzx+33.33);
          float starP=fract((hash.x+hash.y)*hash.z);
          float d=length(fract(s)-.5);
          float twinkle=.84+.16*sin(skyTime*(1.8+hash.y*2.6)+hash.z*62.8);
          vec3 starCol=mix(vec3(.82,.90,1.),vec3(1.,.90,.76),hash.x);
          c+=noMoon*smoothstep(.10,.70,alt)*phase*step(.9962,starP)*starCol*twinkle*(1.-smoothstep(.028,.205,d))*(.16+.64*hash.y);
          // Finer faint background stars
          vec2 s2=vec2(az*4920.,alt*810.);
          vec2 id2=floor(s2);
          vec3 h2=fract(vec3(id2.xyx)*vec3(.1031,.1030,.0973));
          h2+=dot(h2,h2.yzx+33.33);
          float st2=fract((h2.x+h2.y)*h2.z);
          float d2=length(fract(s2)-.5);
          c+=noMoon*smoothstep(.22,.82,alt)*phase*step(.9968,st2)*vec3(.86,.91,1.)*(1.-smoothstep(.04,.22,d2))*(.07+.22*h2.x);
        }
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }));
 sky.renderOrder=5;sky.frustumCulled=false;
 sky.onBeforeRender=(_r,_s,cam)=>{sky.matrixWorld.setPosition(cam.position)};
 scene.add(sky);
 // A coarse capture of the sky alone colours the haze in each direction.
 // Distant land and water then fade into the sky that lies behind them.
 // shape: sea mist at the ground, high haze, and the inverse of the height
 // over which each thins. beam: sunlight scattered toward the viewer.
 const air={shape:{value:new T.Vector4(.0009,.00016,1/18,1/520)},beam:{value:new T.Vector3()},probe:{value:null},dust:{value:.004}};
 const dome=new T.WebGLCubeRenderTarget(32,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const probeScene=new T.Scene(),probe=new T.CubeCamera(1,5000,dome);
 const twin=new T.Mesh(sky.geometry,sky.material);twin.frustumCulled=false;probeScene.add(twin);
 air.probe.value=dome.texture;
 // Open shade is never evenly lit. The ground sees the whole sky; a wall
 // sees half of it and the dimmer ground. Around a low sun the sky is far
 // brighter and warmer than the sky opposite. Shape the sky fill to match.
 const fill=T.ShaderChunk.lights_pars_begin;
 const fillLine='vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );';
 if(!fill.includes(fillLine))throw Error('Three.js hemisphere interface has changed');
 if(!fill.includes('skyFillSide'))T.ShaderChunk.lights_pars_begin=fill.replace(fillLine,fillLine+`
   #if NUM_DIR_LIGHTS > 0
     vec3 toSun=directionalLights[0].direction;
     float climb=dot(toSun,hemiLight.direction);
     vec3 level=toSun-hemiLight.direction*climb;
     float skyFillSide=dot(normal,level*inversesqrt(max(dot(level,level),.0001)));
     float low=1.-smoothstep(.1,.62,climb);
     irradiance*=mix(vec3(1.),mix(vec3(.76,.94,1.19),vec3(1.28,1.02,.74),.5+.5*skyFillSide)*(1.+.4*skyFillSide),low);
   #endif`);
 const hemi=new T.HemisphereLight(0xcce4ff,0xe8ccb0,1.135);scene.add(hemi);
 const phone=slim;
 const generator=phone?null:new T.PMREMGenerator(renderer);
 let surround=null;
 if(!phone){
   const env=generator.fromEquirectangular(m.tex.sky);
   scene.environment=env.texture;scene.environmentIntensity=.42;
   scene.environmentRotation.y=-.62;
 }
 const sunlit=sunlight(scene,renderer,sun,phone);
 scene.fog=new T.FogExp2(0xebdfcc,.00140);
 let phase=-1,probePhase=-1;
 function setTime(k){
   // Preserve shadow cache coherence. Step the light by less than a tenth of a degree.
   k=Math.round(k*95)/95;
   if(k===phase)return;phase=k;
   const dawn=k>=3,progress=clamp(k-3);
   if(dawn)k=mix(1.68,1.04,progress);
   lightLevel.value=k;
   const late=clamp(k-1);
   if(k===0)sun.set(.88,.51,.445).normalize();
   else if(dawn)sun.set(.45,.121-.14*late,.893).normalize();
   else sun.set(-.487,.121-.14*late,-.873).normalize();
   const key=sunlit.key;
   key.position.copy(sun).multiplyScalar(245);
   key.color.setHex(k?0xffb66d:0xffe7c7);
   key.intensity=k?5.02*(1-smooth(.045,.938,late)):4.26;
   hemi.color.setHex(k?0xd3daee:0xcce4ff).lerp(new T.Color(0x96c2f7),late);
   hemi.groundColor.setHex(k?0xf6ca9f:0xe8ccb0).lerp(new T.Color(0xdab492),late).multiplyScalar(.52);
   hemi.intensity=(k?mix(1.189,.446,late):1.13)*1.27;
   scene.environmentIntensity=k?mix(.395,.078,late):.413;
   scene.fog.color.setHex(k?0xe8c4a5:0xc7ced4).lerp(new T.Color(0x645573),late);
   if(!phone){
     air.beam.value.set(key.color.r,key.color.g,key.color.b).multiplyScalar(key.intensity*(k?.214:.2));
     air.shape.value.set(k?mix(.000514,.00122,late):.000355,k?mix(.00015,.00019,late):.00011,1/(k?mix(17,24,late):26),1/520);
     air.dust.value=k?.0021:.0009;
     if(probePhase<0||Math.abs(phase-probePhase)>=.038){
       probePhase=phase;
       probe.update(renderer,probeScene)
     }
   }
   sunlit.invalidate(sun)
 }
 return {sky,...sunlit,setTime,air}
}
// Store the stationary scalar lattice once. Cubic interpolation in UV
// preserves the shape of the foam cells and the mip chain averages distant
// bubbles instead of letting sub-pixel white specks crawl over the waves.
function foamLattice(){
 const data=new Uint8Array(512*512);
 let state=0x763a1103;
 for(let i=0;i<data.length;i++){
   state^=state<<13;state^=state>>>17;state^=state<<5;
   data[i]=state>>>24
 }
 const map=new T.DataTexture(data,512,512,T.RedFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map
}
export function ocean(scene,m,boats,clock,light,multi=false){
 // A dense patch follows the viewer. The outer strips stretch to the true horizon.
 const axis=t=>{const x=Math.abs(2*t-1);return Math.sign(t-.5)*(x*105+Math.pow(x,5)*372+Math.pow(x,32)*4700)};
 const geo=grid(224,224,(u,w)=>[axis(u),axis(w),0]);
 const water=new Water(geo,{textureWidth:2048,textureHeight:1152,waterNormals:m.tex.waternormals,side:T.FrontSide,sunDirection:sun,fog:true});
 water.renderOrder=3;water.rotation.x=-PI/2;water.frustumCulled=false;water.receiveShadow=true;
 let shader=water.material;
 if(multi){
    // Keep the original Water object, mirror, eye and photo hooks. Only
    // the child draws colour. Hiding the parent hides both in the mirror.
    water.add(waterTiles(geo,shader));
    geo.setDrawRange(0,0);
    performance.mark('konark-ocean-tiles')
 }
 shader.uniforms.lightLevel=lightLevel;
 shader.uniforms.waterBias={value:0};
 shader.uniforms.foamLattice={value:foamLattice()};
 shader.uniforms.coastDepth={value:light.key.shadow.map.depthTexture};
 shader.uniforms.deckDepth={value:light.detail.shadow.map.depthTexture};
 shader.uniforms.highSky={value:m.tex.sky};
 shader.uniforms.spectrum={value:m.tex.spectrum};
 shader.uniforms.sunDirection.value=sun;
 shader.uniforms.time=clock;shader.uniforms.boats={value:boats};
 // Rotate the 7 hull frames once per draw instead of once per water pixel.
 const axes=boats.map(()=>new T.Vector2());
 shader.uniforms.hullAxes={value:axes};
 shader.onBeforeRender=()=>{
   for(let i=0;i<boats.length;i++){
     const {z:angle,w:scale}=boats[i];
     axes[i].set(sin(angle)/(scale||1),cos(angle)/(scale||1))
   }
 };
 shader.uniforms.motion={value:new Float32Array(7).fill(1)};
 shader.uniforms.inshore=m.inshore;
 shader.uniforms.landShift={value:0};shader.uniforms.speed={value:1};
 shader.uniforms.ownHaze={value:1};
 shader.uniforms.gust=gustWind;
 // Wet sand above the waterline mirrors the same reflected world.
 m.mirror={map:shader.uniforms.mirrorSampler,matrix:shader.uniforms.textureMatrix};
 const waves=`
 ${swellShader}
 ${sternField}
 float coast(float x){return 92.+4.1*sin(.031*x)+2.1*cos(.073*x)+1.26*sin(.14*x);}
 float surge(vec2 p){return .1*sin(time*.81+.047*p.x+1.4*sin(p.x*.019))+.045*sin(time*1.37-.11*p.x);}
 `;
 shader.vertexShader=shader.vertexShader.replace('void main() {',waves+`
    void main() {
    // All patch positions are already local to this single water plane.
    #ifdef USE_BATCHING
      mat4 batchingMatrix=mat4(1.);
    #endif
    `).replace('worldPosition = mirrorCoord.xyzw;',`
      vec2 xz=mirrorCoord.xz;
      float off=xz.y-coast(xz.x);
      float a=(swell(xz)+disturbed(xz))*(.35+.65*smoothstep(-2.,17.,off));
      a*=1.-smoothstep(250.,670.,length(xz-cameraPosition.xz));
      // Each set of waves pushes a thin sheet of water up the beach and
      // draws it back. The waterline wanders by more than a metre.
      a+=surge(xz)*(1.-smoothstep(1.,17.,off));
      mirrorCoord.y+=a;
      worldPosition=mirrorCoord;
    `).replace('modelViewMatrix * vec4( position, 1.0 )','viewMatrix * worldPosition');
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',waves+`
   ${cloudProjection}
   ${slopeShader}
   uniform sampler2D highSky;
   // Advection of surface air and bubbles at three scales.
   uniform sampler2D foamLattice;
   float cloud(vec2 p,float lod){
      vec2 f=fract(p);
      return textureLod(foamLattice,(floor(p)+f*f*(3.-2.*f)+.5)/512.,max(0.,lod)).r;
   }
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
   uniform highp sampler2DShadow coastDepth,deckDepth;
   float visibility(highp sampler2DShadow atlas,DirectionalLightShadow light,vec4 coord){
     vec3 p=coord.xyz/coord.w;
     p.z+=light.shadowBias;
     if(any(greaterThan(abs(p-.5),vec3(.5))))return 1.;
     // Nine bilinear depth samples cover the penumbra without unpacking
     // 17 full RGBA values per water pixel. Keep the same light radius.
     vec2 strideUV=.74*light.shadowRadius/light.shadowMapSize;
     float sum=0.;
     for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)
       sum+=texture(atlas,vec3(p.xy+vec2(float(x),float(y))*strideUV,p.z));
     return mix(1.,sum/9.,light.shadowIntensity);
   }
   #endif
   // Water and stone see the same sun. Multiplying both shadow masks
   // double-darkened the overlap and ran two full PCF kernels everywhere.
   float seaShade(){
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
     if(!receiveShadow)return 1.;
     vec4 inset=vDirectionalShadowCoord[1];
     vec3 q=abs(inset.xyz/inset.w-.5);
     float w=1.-smoothstep(.425,.494,max(q.x,max(q.y,q.z)));
     float farVis=1.,nearVis=1.;
     DirectionalLightShadow a=directionalLightShadows[0],b=directionalLightShadows[1];
     if(w<.999)farVis=visibility(coastDepth,a,vDirectionalShadowCoord[0]);
     if(w>.001)nearVis=visibility(deckDepth,b,inset);
     return mix(farVis,nearVis,w);
   #else
     return getShadowMask();
   #endif
   }
   uniform vec4 boats[7];
   uniform vec2 hullAxes[7];
   uniform float landShift;
   uniform vec4 inshore[6];
   uniform float speed,lightLevel,waterBias,ownHaze;
   // Patches of stronger wind, the same ones that drive the ship (navigation.js).
   uniform vec4 gust;
   float gustField(vec2 p){
     vec2 q=p+gust.xy*gust.z;
     return gust.w*smoothstep(.2,.78,sin(.0171*q.x+1.9*sin(.0093*q.y+.7))*sin(.0127*q.y-.0061*q.x+2.4)+.3*sin(.031*q.x+.027*q.y));
   }
   uniform float motion[7];uniform sampler2D spectrum;
   void main() {`);
 shader.fragmentShader=shader.fragmentShader.slice(0,shader.fragmentShader.indexOf('vec4 noise = getNoise'))+`
   vec2 p=worldPosition.xz;
   vec3 look=normalize(eye-worldPosition.xyz);
   float dist=length(eye-worldPosition.xyz);
   vec2 tx=dFdx(p),ty=dFdy(p);
   float footprint2=max(dot(tx,tx),dot(ty,ty));
   float foamLod=.5*log2(max(footprint2,1.e-9));
   float shore=p.y-coast(p.x)+landShift;
   vec2 warped=p+vec2(1.32*sin(.126*p.y+.051*p.x),1.04*cos(.094*p.x-.057*p.y));
   vec3 g1=texture2D(normalSampler,warped*.101+vec2(-.012,.016)*time).xzy*2.-1.;
   vec3 g2=dist<170.?texture2D(normalSampler,warped.yx*.219+vec2(.016,.022)*time).yzx*2.-1.:vec3(0.);
   vec3 g3=texture2D(normalSampler,mat2(.0079,-.009,.009,.0079)*warped+vec2(.004,.007)*time).xzy*2.-1.;
   // Short wind ripples ride the swell. Flatten a ripple as it becomes smaller
   // than a pixel, so it does not flash or alias in the distance.
   vec2 bent=p+.63*g3.xz;
   vec3 ripple=texture2D(spectrum,bent/44.+vec2(.013,.051)*time,waterBias).rgb-.502;
   vec2 inv=mat2(.825,-.565,.565,.825)*bent;
   vec3 detail=texture2D(spectrum,inv/15.7+vec2(-.014,.075)*time,waterBias).rgb-.502;
   vec3 fine=dist<170.?texture2D(spectrum,p/4.4+vec2(.028,.162)*time,waterBias).rgb-.502:vec3(0.);
   vec3 trail=trailAt(p);
   float waveLift=.229*(trail.g-trail.b);
   vec3 wave=waveShape(p);
   float height=wave.x;
   vec2 deriv=wave.yz;
   if(trailArea.z>.5 && max(trail.r,max(trail.g,trail.b))>0.){
      vec2 q=vec2(.242,0.);
      deriv+=vec2(disturbed(p+q)-disturbed(p-q),disturbed(p+q.yx)-disturbed(p-q.yx))/.484;
   }
   height+=waveLift;
   float chop=1.-.47*smoothstep(94.,740.,dist);
   // A gust ruffles the surface with fine cat's-paw capillary ripples without turning muddy.
   float ruffle=gust.w>0.?gustField(p):0.;
   vec2 grad=((ripple.xy*.48+mat2(.825,.565,-.565,.825)*detail.xy*.34+fine.xy*.18)*(1.+.52*ruffle)+g1.xz*.09-deriv*.82)*chop;
   vec3 norm=normalize(vec3(grad.x,1.,grad.y));
   float f=clamp(dot(norm,look),0.,1.);
   vec2 uv=mirrorCoord.xy/mirrorCoord.w;
   vec2 dv=vec2(grad.x,.67*grad.y)*(.12+.56/max(dist,14.));
   vec2 st=clamp(uv+dv,vec2(.004),vec2(.996));
   vec2 blur=vec2(.0009,.00165)*(1.+smoothstep(28.,203.,dist));
   // 3-tap triangular anisotropic mirror filter: smoother on rippled water and 40% less texture bandwidth.
   vec3 reflected=(texture2D(mirrorSampler,st).rgb*2.+texture2D(mirrorSampler,st+vec2(blur.x,.5*blur.y)).rgb+texture2D(mirrorSampler,st+vec2(-blur.x,-.5*blur.y)).rgb)*.25;
   float amber=step(.5,lightLevel),late=max(0.,lightLevel-1.);
   float birdEye=smoothstep(55.,200.,eye.y);
   vec3 deep=mix(vec3(.003,.052,.073),vec3(.004,.037,.052),amber);
   vec3 shallow=vec3(.024,.147,.125);
   // Both perturbations together are bounded by 14 metres. Beyond
   // the blend band even the strongest ripple has the deep-water colour.
   vec3 water=deep;
   if(shore<80.){
     vec2 spread=texture2D(normalSampler,warped*.00275+time*.0007).xy-.5;
     water=mix(shallow,deep,smoothstep(-2.,66.,shore+spread.x*14.+g3.x*7.));
   }
   water*=(.82+.22*dot(sunDirection,norm)+.09*g3.z+.28*height+.23*ripple.z)*(1.-.09*ruffle);
   // Backlit emerald-jade subsurface scattering confined tightly to thin sunlit wave crests
   vec3 sunDirN=normalize(sunDirection);
   float backSun=pow(max(0.,dot(look,-normalize(sunDirN+vec3(0.,-.34,0.)))),3.4);
   float crestThin=smoothstep(.15,.54,height+.24*ripple.z+.16*detail.z);
   vec3 sssCol=mix(vec3(.011,.118,.102),vec3(.036,.165,.118),amber);
   water+=sssCol*crestThin*(.18+.82*backSun*(1.-late))*(.28+.72*(1.-f));
   water+=vec3(.007,.046,.040)*smoothstep(.07,.47,height+.45*ripple.z);
   water*=mix(1.,.24,late);
   float grazing=1.-f;
   float fr=.021+.957*grazing*grazing*grazing*grazing*grazing;
   // The beach continues under the water with the profile of the land.
   // A hand's depth of water is clear; a metre of it is turquoise.
   float bank=-shore;
   float bed=5.*smoothstep(-3.,30.,bank)-.65*(1.-smoothstep(1.,20.,bank));
   float depth=worldPosition.y-bed+landShift*.2;
   float clearWater=exp(-max(depth,0.)*2.15)*(1.-smoothstep(5.,11.,shore));
   // Use the same shadow sample for bottom caustics and surface glints.
   bool sunlit=late<.68 && dist<=165. && shore<=195.;
   float dry=late<.68 && (sunlit || clearWater>.004)?mix(seaShade(),1.,smoothstep(.19,.68,late)):1.;
   if(clearWater>.004){
     vec2 q=p+.22*norm.xz;
     float mottle=cloud(q*2.7,foamLod+1.43)*.55+cloud(q*.37,foamLod-1.43)*.5+cloud(q*11.,foamLod+3.46)*.22;
     vec3 skyFill=getHemisphereLightIrradiance(hemisphereLights[0],hemisphereLights[0].direction);
     // Refraction gathers sunlight into a moving net on the bottom.
     float net=texture2D(spectrum,q/3.1+vec2(.031,.047)*time).b+texture2D(spectrum,q.yx/2.3-vec2(.043,.021)*time).b;
     float caustic=smoothstep(1.02,1.31,net)*smoothstep(.03,.3,depth);
     vec3 sunFill=directionalLights[0].color*max(0.,sunDirection.y)*dry*(1.+2.6*caustic);
     vec3 floorLight=vec3(.335,.262,.176)*(.62+.62*mottle)*(skyFill+sunFill)*.318;
     floorLight*=exp(-max(depth,0.)*vec3(1.9,.62,.5));
     water=mix(water,floorLight,clearWater);
   }
   vec3 lit=mix(water,reflected*mix(vec3(.88,.941,1.),vec3(.92,.873,.828),amber),fr);
   float cloudShadow=cloud(p*.013+vec2(.004,.0026)*time,foamLod-6.27);
   lit*=.91+.143*smoothstep(.29,.67,cloudShadow);
   vec3 halfV=normalize(look+sunDirN);
   float facing=max(0.,dot(norm,halfV));
   vec3 microNorm=normalize(norm+vec3(fine.x,0.,fine.y)*.28*chop);
   float microFace=clamp(dot(microNorm,halfV),0.,1.);
   // Convolve narrow glints with the projected water footprint. Transfer
   // energy from the peak to its shoulders as the ripple becomes subpixel.
   float lobe=inversesqrt(1.+min(24.,footprint2*103.));
   vec3 glint=mix(vec3(1.,.86,.68),vec3(1.,.52,.18),amber)*(1.-smoothstep(.16,.85,late))*
       (pow(facing,84.)*.38+pow(facing,520.)*2.55+pow(microFace,2400.*lobe)*lobe*(21.+11.*ruffle));
   if(late>.42){
      vec3 moonH=normalize(look+${moon});
      float fMoon=max(0.,dot(norm,moonH));
      float fMoonMicro=max(0.,dot(microNorm,moonH));
      glint+=smoothstep(.42,.87,late)*vec3(.56,.72,1.)*(.068*pow(fMoon,140.)+.68*pow(fMoon,1320.)+2.8*lobe*pow(fMoonMicro,3400.*lobe));
   }
   // Skip costly PCF shadow lookups on distant open ocean far from all casters
   float shadow=sunlit?dry:1.;
   float rip=g2.x+.42*g1.z+.46*g3.x;
   float turbulence=g1.x*1.62+g3.z*1.93+g2.z;
   float froth=0.,pierShade=0.,slip=0.;
   // The worst possible displacement of the 13 m surf band is under 5 m.
   // The eleven pilings stand in a separate strip along the jetty.
   if(shore<19. || (abs(p.x-12.)<4. && abs(p.y-97.)<16.)){
      float surf=sin(shore*.91+time*1.62+cos(p.x*.19)*.78+turbulence*.51);
      // Breakers collapse in two bands. Scallop the shallow edge with
      // backwash instead of whitening the full width of the beach.
      float tidal=shore+.98*surf+.61*turbulence+1.42*ripple.z;
      froth=(smoothstep(.62,1.14,surf+g1.x*1.17)*.52+.027)*(1.-smoothstep(.4,13.,tidal));
      // The leading edge of each sheet carries a line of bubbles. Behind
      // it the foam breaks into lace and is gone within a few metres.
      float lead=1.-smoothstep(.0,.075,depth+.018*turbulence);
      float sheet=(1.-smoothstep(.04,.46,depth))*smoothstep(.33,.78,cloud(p*1.9+vec2(.31*time,.07*time),foamLod+.926)+.27*turbulence+.6*ripple.z);
      froth+=.86*lead+.3*sheet;
      froth+=.3*(1.-smoothstep(.04,.71,abs(tidal-1.)))*(.63+.49*g3.z)*smoothstep(.2,.5,depth);
      float pierX=abs(p.x-12.);
      float shadowPosts=length(vec2(abs(pierX-1.985),p.y-84.-clamp(floor((p.y-84.)/2.665+.5),0.,10.)*2.665));
      pierShade=(1.-smoothstep(1.61,3.7,pierX))*(1.-smoothstep(110.,112.8,p.y));
      slip=1.-smoothstep(.124,.885,shadowPosts);
      froth+=slip*smoothstep(.117,.32,shadowPosts)*(.36+.29*surf+.28*detail.z);
   }
   float wake=trail.r*(.98+1.3*ripple.z+1.64*detail.z+.52*turbulence),draft=trail.r*.776,lamplight=0.;
   float occlusion=1.;
   if(dist<420.)for(int i=0;i<7;i++){
     vec4 info=boats[i];vec2 rel=p-info.xy;
     if(abs(rel.x)<52. && abs(rel.y)<83.){
       vec2 dir=hullAxes[i];
       vec2 q=vec2(abs(dot(rel,vec2(dir.y,-dir.x))),dot(rel,dir));
       float y=q.y, dx=q.x;
       if(late>.24)lamplight+=exp(-.71*abs(y-5.83)-.31*abs(dx-3.4))+.69*exp(-.73*abs(y+7.7)-.46*abs(dx-2.15));
       // All three hull terms vanish outside the stern fan and bow.
       if(y< -15.1 || y>51. || dx>25.)continue;
       float keel=max(0.,1.-y*y/196.);
       float edge=(2.53*pow(keel,.71)+.11);
       float run=max(0.,y+13.8);
       float a=motion[i];
       occlusion*=1.-.72*(1.-smoothstep(edge-.7,edge+1.32,dx))*(1.-smoothstep(11.2,15.,abs(y)));
       if(a<=.00001)continue;
       float bend=sin(y*.32+2.7*info.x-.78*time);
       float streak=dx-(.48+.313*run+.157*bend);
       float spreadWave=abs(streak+turbulence*.59+rip*.41+ripple.z);
       float crest=1.-smoothstep(.012,.23+run*.082,spreadWave);
       float atten=smoothstep(-14.8,-10.,y)*(1.-smoothstep(-7.,33.,y));
       float bow=(1.-smoothstep(.02,.42+run*.016,abs(dx-edge-.15+turbulence*.32)))*(1.-smoothstep(11.8,14.2,abs(y)));
       float streak2=abs(dx-(1.74+max(0.,y-10.)*.215)+.37*bend+.82*turbulence);
       float trail=smoothstep(6.,15.,y)*(1.-smoothstep(.34,1.38+.084*run,streak2))*(1.-smoothstep(13.,51.,y));
       if(crest*atten+bow+trail<=0.)continue;
       float ridge=smoothstep(-.38,.98,sin(3.1*streak-.57*run-time*1.29+turbulence*1.29)+ripple.z*3.);
       float plume=crest*atten*(.54+.41*ridge)+bow*(.56+.42*exp(-abs(y+10.)*.32))+.49*trail*(.57+.45*ridge);
       plume*=1.-trailArea.z*.86*smoothstep(13.,25.,y);
       draft+=a*plume*.58;
       wake+=a*plume;
     }
   }
   float air=smoothstep(.65,1.031,height+.12*norm.x+.085*turbulence)*smoothstep(12.,53.,shore);
   float foam=froth+wake*speed+.46*air;
   vec3 c=lit*occlusion*(.895+.105*shadow)+glint*(.22+.78*shadow);
   c=mix(c,vec3(.077,.218,.197)*(1.-.77*late),clamp(.714*draft*speed,0.,.6));
   if (foam>.008){
      vec2 q=p+vec2(0.,.436*time)+.46*norm.xz+.26*vec2(g3.x,g1.z);
      float wisps=cloud(q*vec2(1.2,.64),foamLod+.26)+cloud(q*3.84,foamLod+1.94)*.58+cloud(q*12.8,foamLod+3.68)*.29+cloud(q*27.6,foamLod+4.79)*.185;
      float lace=.085+.86*smoothstep(.691,1.36,wisps+.55*turbulence+.42*rip+1.59*detail.z);
      float foamDensity=clamp(foam*(.08+.47*wisps)+smoothstep(.09,.68,foam)*lace,0.,.97);
      // Foam is a raft of bubbles. It thins and tears as it spreads.
      float bubbles=cloud(q*37.,foamLod+5.21)*.56+cloud(q*88.,foamLod+6.46)*.44;
      foamDensity*=.5+.62*smoothstep(.2,.66,bubbles+.72*foam-.3*detail.z);
      vec3 foamCol=mix(vec3(.78,.87,.92),vec3(.69,.61,.50),amber);
      c=mix(c,foamCol*(.76+.30*wisps)*(1.-.71*late)*(.76+.24*shadow),foamDensity);
   }
   if(shore<31.&&landShift<3.){
     // Each small hull moves with the swell. Project its immersed
     // cross-section into the water, and shade beneath the gunwale.
     float blocking=0.,windShadow=0.;
     for(int i=0;i<6;i++){
       vec4 h=inshore[i];vec2 rel=p-h.xy;
       if(dot(rel,rel)>69.)continue;
       vec2 axis=vec2(sin(h.z),cos(h.z));
       vec2 local=abs(vec2(dot(rel,vec2(axis.y,-axis.x)),dot(rel,axis)))/h.w;
       float width=.13+.622*max(0.,1.-local.y*local.y*.063);
       float hull=length(vec2(max(0.,local.x-width),max(0.,local.y-3.69)));
       blocking=max(blocking,1.-smoothstep(.004,.711,hull));
       windShadow=max(windShadow,1.-smoothstep(.29,3.11,hull+.106*turbulence));
     }
     float contact=max(blocking*.824,.51*pierShade+.34*slip);
     c*=mix(vec3(1.),vec3(.718,.644,.629),windShadow)*(1.-contact*(1.-smoothstep(.0,3.,landShift)));
   }
   // A salt haze softens the distant sea where it meets the sky.
   float horizonMist=smoothstep(441.,2550.,dist)*(1.-smoothstep(.03,.28,abs(look.y)));
   c=mix(c,mix(vec3(.59,.66,.72),vec3(.512,.408,.308),amber)*(1.-.85*late),.47*horizonMist*ownHaze);
   if(lightLevel<.5)c*=1.-.211*sunCover(highSky,worldPosition.xyz,sunDirection,time);
   c+=smoothstep(.24,.84,late)*lamplight*vec3(.286,.086,.011)*(.74+2.37*ripple.z+1.41*detail.z);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
 }`;
 spray(scene,boats,clock,shader.uniforms.speed,shader.uniforms.motion,lightLevel);
 scene.add(water);
 return water;
}
