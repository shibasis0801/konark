import * as T from 'three';
import {v,clamp} from './geometry.js';
// Orthographic shadow atlas for the monument, with a second, movable footprint
// for the surroundings of the observer. Blend over the outer 12% of the inset.
export function sunlight(scene,renderer,sun,phone){
 const entry=T.ShaderChunk.lights_fragment_begin;
 const shadowLine=entry.match(/directLight.color \*= .*getShadow\( directionalShadowMap.*;/)?.[0];
 if(!shadowLine)throw Error('Three.js shadow interface has changed');
 // The second light exists only to carry the near shadow atlas and has no
 // brightness of its own. Shade the surface once, for the sun. A face turned
 // away from the sun receives none of it, so only a thin sheet, which the
 // sun shines through from behind, needs the shadow lookup there.
 const loop=entry.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
 const shade='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
 const at=entry.indexOf(shade,loop);
 if(loop<0||at<0||at>entry.indexOf('#pragma unroll_loop_end',loop))throw Error('Three.js light loop has changed');
 const once=entry.slice(0,at)+`#if !( NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 1 )
		${shade}
		#endif`+entry.slice(at+shade.length);
 T.ShaderChunk.lights_fragment_begin='float sunShade=1.;\n'+once.replace(shadowLine,`
  #if NUM_DIR_LIGHT_SHADOWS == 2
    #if UNROLLED_LOOP_INDEX == 0
     #ifdef THIN_SHEET
       const bool sunward=true;
     #else
       bool sunward=dot(geometryNormal,directLight.direction)>-.03;
     #endif
     if (directLight.visible && receiveShadow && sunward) {
       vec4 farCoord=vDirectionalShadowCoord[0], detailCoord=vDirectionalShadowCoord[1];
       vec3 q=abs(detailCoord.xyz/detailCoord.w-.5);
       float nearWeight=1.-smoothstep(.425,.494,max(q.x,max(q.y,q.z)));
       DirectionalLightShadow a0=directionalLightShadows[0];
       DirectionalLightShadow a1=directionalLightShadows[1];
       float farVis=1.,nearVis=1.;
       if(nearWeight<.999)
          farVis=getShadow(directionalShadowMap[0],a0.shadowMapSize,a0.shadowIntensity,a0.shadowBias,a0.shadowRadius,farCoord);
       if(nearWeight>.001)
          nearVis=getShadow(directionalShadowMap[1],a1.shadowMapSize,a1.shadowIntensity,a1.shadowBias,a1.shadowRadius,detailCoord);
       sunShade=mix(farVis,nearVis,nearWeight);
       directLight.color*=sunShade;
     }
    #endif
  #else
    ${shadowLine}
  #endif`);
 const create=(intensity,res,depth)=>{
   const l=new T.DirectionalLight(0xffe5c4,intensity);
   scene.add(l,l.target);l.castShadow=true;
   l.position.copy(sun).multiplyScalar(depth*.5);
   const shadow=l.shadow;
   res=Math.min(res,renderer.capabilities.maxTextureSize);
   shadow.mapSize.setScalar(res);shadow.autoUpdate=false;shadow.needsUpdate=true;
   // Sample the depth attachment on the water and retain the packed
   // colour attachment for Three's standard materials and sun shafts.
   const depthMap=new T.DepthTexture(res,res,T.UnsignedIntType);
   depthMap.minFilter=depthMap.magFilter=T.LinearFilter;
   depthMap.compareFunction=T.LessEqualCompare;
   shadow.map=new T.WebGLRenderTarget(res,res,{
     minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:depthMap
   });
   Object.assign(shadow.camera,{near:.2,far:depth});
   return l;
 };
 const key=create(4.15,phone?1536:3584,490);
 const detail=create(0,phone?1024:2560,310);
 Object.assign(key.shadow.camera,{left:-132,right:132,bottom:-101,top:101});
 key.shadow.camera.updateProjectionMatrix();
 key.shadow.bias=-.000089;key.shadow.normalBias=.05;key.shadow.radius=1.39;
 let oldRadius=-1,previousDip=-100,lastEye=v(0,-2000,0),oldView='',shipClock=-1;
 const lastKeySun=v(0,0,0);let keyDue=true;
 const update=(S,camera,target,ships,dip,clock)=>{
    const travel=S.view==='sail'||S.view==='deck'||S.view==='escort',wide=S.view==='landfall'||S.view==='aerial';
    const distance=camera.position.distanceTo(target);
    let focus=target.clone(),r=clamp(distance*1.07,1.12,60);
    if(S.view==='court'||S.view==='foot'){
      focus.lerp(camera.position,.3);r=10.6
    }else if(S.view==='wheel')r=clamp(distance*.95,3.2,14);
    else if(travel){
      focus=ships[S.index].localToWorld(v(0,6,S.view==='deck'?-7.2:0));
      r=S.view==='deck'?12:23;
    }else if(wide){
      focus=ships[2].position.clone().add(v(-7,6,30));r=130;
    }
    r=Math.ceil(r*8)/8;
    const p=camera.position;
    const indoors=S.game&&p.x>-24&&p.x<27.5&&Math.abs(p.z)<15.5&&p.y>8.8&&p.y<22;
    const moved=lastEye.distanceTo(focus)>(indoors?2.4:travel?(S.game?.85:.045):wide?.64:r*.115);
    // Keep near-shadow updates on odd frames during live play so they never
    // collide with the even-frame water reflection pass; enclosed chambers rely
    // on local lamp bounce rather than outdoor sun shadow maps.
    const turn=S.maximum||!S.game||(S.frame&1)===1||clock-shipClock>.14;
    const cadence=indoors?.45:travel?.085:wide?.235:phone?.09:.078;
    let detailRan=false;
    if((S.maximum&&S.game&&S.playing&&!indoors)||(moved&&turn)||r!==oldRadius||oldView!==S.view||(turn&&(travel||wide||S.view==='foot'||S.view==='court')&&clock-shipClock>cadence)){
       const shadow=detail.shadow,map=shadow.camera;
       detail.target.position.copy(focus);detail.position.copy(focus).addScaledVector(sun,155);
       Object.assign(map,{left:-r,right:r,top:r,bottom:-r});
       map.updateProjectionMatrix();
       const pitch=r*2/shadow.mapSize.x;
       shadow.bias=-.39*pitch/map.far;shadow.normalBias=pitch*.85;shadow.radius=r<20?1.78:1.12;
       lastEye.copy(focus);oldRadius=r;oldView=S.view;shipClock=clock;
       renderer.shadowMap.needsUpdate=shadow.needsUpdate=true;
       detailRan=true;
    }
    if(Math.abs(dip-previousDip)>.7){previousDip=dip;keyDue=true}
    // Stagger world-wide key shadow rebuilds away from detail shadow and mirror frames.
    if(keyDue&&(S.maximum||!S.game||(!detailRan&&(S.frame&1)===1))){
       keyDue=false;
       renderer.shadowMap.needsUpdate=key.shadow.needsUpdate=true;
    }
 };
 return {key,detail,update,invalidate(dir){
    // Only rebuild the 3584² world shadow map when the sun shifts noticeably
    // (>= 0.4°) or on a discrete time/mode change — avoids stalling mobile GPUs
    // every 3 seconds for sub-texel sun drift.
    if(!dir||lastKeySun.lengthSq()===0||lastKeySun.dot(dir)<.999975){
      if(dir)lastKeySun.copy(dir);else lastKeySun.set(0,0,0);
      keyDue=true;
      renderer.shadowMap.needsUpdate=detail.shadow.needsUpdate=true;
      lastEye.set(0,-9999,0);
    }
 }}
}

