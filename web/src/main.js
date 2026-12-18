import {relief} from './field.js';
import code from './shoal.wasm';
import {shoal} from './shoal.js';
import * as T from 'three';
import './still.js';
import {output8k,fixedRaster} from './output.js';
import {governor,thinning,cadence,completion,refreshRate} from './pacing.js';
import {movingFilter} from './filter.js';
import {detailControl} from './detail.js';
import {reflections} from './reflection.js';
import {stream} from './stream.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {at,v,mix,clamp,smooth,materials,PI,sin,cos} from './geometry.js';
import {wakeHistory} from './wake.js';
import {skylight} from './skylight.js';
import {atmosphere,ocean,sun} from './sea.js';
import {strand} from './strand.js';
import {landscape} from './coast.js';
import {birds} from './birds.js';
import {temple} from './temple.js';
import {ports,fleet,landfall} from './fleet.js';
import {install} from './interface.js';
import {finish} from './film.js';
import {past} from './rig.js';
import {slim,roomy,handheld,thinned} from './stage.js';
import {walk} from './walk.js';
import {inspector} from './inspect.js';
import {village} from './village.js';
import {interiors} from './rooms.js';
import {harbour,fire} from './harbour.js';
import {gameplay} from './game.js';
import {photograph} from './photograph.js';

async function start(){
 const canvas=document.getElementById('sea');
 // Only the light picture, drawn straight to the screen, is multisampled
 // there. The 8K picture's drawing buffer is some 28 megapixels, and four
 // samples of each would be more than a phone can hold.
 const renderer=new T.WebGLRenderer({canvas,antialias:slim,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.01;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.42,5500);
 // Sample the display while the textures download and before the first
 // full-size frame can stall the browser. Never wait for this warm-up.
 const screenRate=refreshRate();
 let calibration=0,ticks=0;
 function measureRefresh(now){
   screenRate.see(now);
   if(++ticks<42)calibration=requestAnimationFrame(measureRefresh)
 }
 calibration=requestAnimationFrame(measureRefresh);
 const native=shoal(code);
 const [m]=await Promise.all([materials(renderer,window.SCENE_TEXTURES),relief()]);delete window.SCENE_TEXTURES;
 cancelAnimationFrame(calibration);
 // The files are in, and building the scene takes the page a few seconds
 // more, many on a phone. Say so, and let that be painted first.
 document.getElementById('load').dataset.stage='raising';
 document.getElementById('arrived').textContent='Raising the temple';
 await new Promise(shown=>{requestAnimationFrame(()=>setTimeout(shown));setTimeout(shown,150)});
 const clock={value:1}, light=atmosphere(scene,m,renderer,clock), world=at(scene), exterior=at(world);
 const precinct=temple(exterior,m);landscape(exterior,m,clock);
 // The masonry never animates. Only its parent moves at the start of the
 // photo timeline. Avoid recomposing thousands of transforms per pass.
 scene.matrixAutoUpdate=false;world.matrixAutoUpdate=false;exterior.matrixAutoUpdate=false;
 precinct.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});
 const fishing=strand(exterior,m,clock);
 const birdsFly=birds(exterior);
 const {ships,uniforms,move,peers,helm}=fleet(scene,m,clock);
 const water=ocean(scene,m,uniforms,clock,light,renderer.extensions.has('WEBGL_multi_draw'));
 const wake=wakeHistory(renderer,water,uniforms,clock);
 const life=harbour(scene,exterior,ships,m,clock,camera);
 village(exterior,m,clock,fire);
 const echo=interiors(world,m,clock,fire);
 skylight(world,m,clock,sun);
 const wakes=water.material.uniforms.motion.value;
 const allocate=await native;
 if(allocate)performance.mark('konark-simd');
 const frame=finish(renderer,scene,camera,light,allocate);
 // After each picture, remember the moment it showed.
 const draw=Object.assign((...a)=>{frame(...a);past.value=clock.value},frame);
 const selectDetail=detailControl(scene,camera,handheld),playShadows=movingFilter(scene);
 const seaVisible=reflections(water,()=>S);frame.before=seaVisible.before;
 const controls=new OrbitControls(camera,canvas);
 controls.enableDamping=true;controls.dampingFactor=.087;controls.enablePan=false;controls.rotateSpeed=.47;controls.zoomSpeed=.72;
 controls.minPolarAngle=.12;controls.maxPolarAngle=PI*.538;
 controls.enableZoom=true;
 // These governors belong to the three player-selected adaptive modes.
 // Maximum never reads their sample history or the refresh-rate probe.
 const rate=governor({min:.587,max:2,start:1,crawl:handheld}),eightRate=governor({min:.6,max:1.34,start:.86}),fluidRate=governor({min:.66,max:2,start:1});
 const S={quality:'7680',maximum:true,view:'landfall',index:0,progress:.695,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,hidden:false,ultra:innerWidth>760&&!slim,busy:false,refine:false,frame:0,thin:handheld?thinned():0,half:false};
 const thin=handheld?thinning({start:S.thin}):null;
 // A device in the hands paces itself only on Auto. Every other setting draws
 // what a desk draws.
 const paced=()=>!!thin&&S.quality==='auto';
 let last=0,previous,anim=null,drag=false,rendered=false,manual=false,dirty=true;
 const due=cadence();
 const originals=stream(m.tex,()=>{dirty=true},renderer);
 let streamAfter=Infinity;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let interfaceAPI,study,game;
 
 let refining=null,interrupted=false,refined=false,finishAfter=Infinity;
 const still=document.getElementById('still'),freeze=document.getElementById('frozen'),label=document.getElementById('refine');
 function resetPhoto(){
   if(refining)interrupted=true;
   if(!still.hidden){still.hidden=true;still.width=still.height=1}
   refined=false;label.hidden=true;finishAfter=performance.now()+580;
 }
 const gl=renderer.getContext();
 const maxSurface=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
 const inputSize=new T.Vector2();
 const capable=roomy()&&renderer.extensions.has('EXT_color_buffer_float');
 // Data Saver limits streaming. It never switches the raster to Auto.
 S.photo8k=capable&&maxSurface>=7680;
 if(S.photo8k)S.ultra=true;
 const eight=()=>S.game?S.quality==='8k'||S.maximum:S.photo8k&&S.ultra;
 let temporalAA=false,lightened=false;
 let eightSeed=0;
 const size=(resample=false)=>{
   if(S.quality!=='fluid')S.fluid60=false;
   if(refining){interrupted=true;return}
   resetPhoto();
   camera.aspect=Math.max(1,innerWidth)/Math.max(1,innerHeight);camera.updateProjectionMatrix();
   const area=Math.max(1,innerWidth*innerHeight);
   S.maximum=S.game?S.quality==='7680':S.photo8k&&S.ultra;
   if(lightened&&S.quality!=='auto'){
      lightened=false;frame.post=draw.post=capable
   }
   if(S.maximum){
     temporalAA=false;
     // Draw the scene directly into the full-sized HDR colour/depth pair.
     // Only an allocation failure may reduce the fixed picture.
     const {x,y}=fixedRaster(innerWidth,innerHeight,maxSurface,(w,h)=>{
        if(canvas.width!==w||canvas.height!==h||renderer.getPixelRatio()!==1)renderer.setDrawingBufferSize(w,h,1);
        return gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h
     });
     inputSize.set(x,y);
     const note=document.getElementById('renderSize');
     note.hidden=false;
     note.textContent=x.toLocaleString('en-US')+' × '+y.toLocaleString('en-US')+' · Fixed resolution · Full-size samples';
     dirty=true;
     return
   }
   if(eight()){
     temporalAA=true;
     if(!resample)eightRate.rest();
     // Open each shape of window near the same count of fresh samples. A
     // 16:9 output has a third more pixels to fill than the ultrawide one.
     const whole=output8k(innerWidth,innerHeight),pixels=whole.x*whole.y;
     const hiHz=screenRate.hz>=100;
     const seedKey=pixels*(hiHz?2:1);
     if(S.game&&seedKey!==eightSeed){eightSeed=seedKey;eightRate.set(Math.min(hiHz?.60:.76,Math.sqrt((hiHz?12000000:15400000)/pixels)))}
     const {x,y,w,h}=output8k(innerWidth,innerHeight,S.game?eightRate.ratio:1,S.game?.3:.4);
     inputSize.set(w,h);
     if(canvas.width!==x||canvas.height!==y||renderer.getPixelRatio()!==1)renderer.setDrawingBufferSize(x,y,1);
     const note=document.getElementById('renderSize');
     note.hidden=false;
     note.textContent=x.toLocaleString('en-US')+' × '+y.toLocaleString('en-US')+' output · '+w+' × '+h+' samples · Temporal 8K';
     dirty=true;
     return
   }
   const gameWidth=Number(S.quality)||0,auto=S.quality==='auto',native=S.quality==='native',fluid=S.quality==='fluid';
   const panel=Math.min(devicePixelRatio||1,Math.sqrt(20480000/area),maxSurface/Math.max(innerWidth,innerHeight));
   const wide=roomy()&&!lightened&&!navigator.connection?.saveData;
   temporalAA=S.game&&(auto||native||fluid)&&roomy()&&capable&&!lightened;
   if(!resample){rate.rest();fluidRate.rest()}
   let gameRatio=Math.min(devicePixelRatio||1.2,1.5,Math.sqrt((S.quality==='smooth'?990000:2180000)/area));
   if(S.game&&auto){
     // Base the first frame on the window's pixel count. A wide desktop
     // should not open with the same sample count as a small laptop.
     if(wide)gameRatio=Math.min(panel,1.5,Math.sqrt(6100000/area));
     rate.limit(wide?panel/gameRatio:1);
     let floor=Math.min(gameRatio,Math.sqrt((wide?1650000:534000)/area));
     if(wide&&handheld){
       // In the hands: fewer samples to open with, room to climb where the
       // device has it, and a long way down before the full picture is given up.
       // A foldable is a phone while shut and a tablet once opened.
       const small=Math.min(screen.width,screen.height)<=700;
       gameRatio=Math.min(panel,Math.sqrt((small?640000:1900000)/area));
       rate.limit(Math.min(panel,Math.sqrt((small?1150000:3300000)/area))/gameRatio);
       floor=Math.min(gameRatio,Math.sqrt((small?235000:700000)/area))
     }
     gameRatio=Math.max(floor,gameRatio*rate.ratio);
   }
   // Twice the frames from the same GPU: a smaller picture, rebuilt from
   // fewer fresh samples, on the display's own refresh.
   let fluidOutput=0;
   if(S.game&&fluid){
     fluidOutput=Math.min(panel,Math.sqrt(7400000/area));
     gameRatio=Math.min(fluidOutput,Math.sqrt(2500000/area));
     fluidRate.limit(fluidOutput/gameRatio);
     gameRatio=Math.max(Math.min(gameRatio,Math.sqrt(1150000/area)),gameRatio*fluidRate.ratio)
   }
   if(S.game&&native){originals.load();gameRatio=panel}
   if(S.game&&gameWidth){
      originals.load();
      const max=Math.max(innerWidth,innerHeight),min=Math.min(innerWidth,innerHeight);
      gameRatio=Math.min(Math.min(gameWidth,maxSurface)/max,(gameWidth*9/16)/min);
   }
   inputSize.set(Math.floor(innerWidth*gameRatio),Math.floor(innerHeight*gameRatio));
   const present=fluidOutput||(temporalAA&&auto&&wide?Math.min(panel,gameRatio*1.24):gameRatio);
   const pixelRatio=S.game?present:S.ultra?Math.min(2.6,Math.sqrt(8294400/area),renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)):Math.min(devicePixelRatio,1.42,Math.sqrt(1900000/area));
   renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio);
   if(S.game){
     const note=document.getElementById('renderSize');
     note.hidden=!gameWidth&&!auto&&!native&&!fluid;
     if(fluid)note.textContent=canvas.width.toLocaleString('en-US')+' × '+canvas.height.toLocaleString('en-US')+' output · '+inputSize.x+' × '+inputSize.y+' samples · '+(S.fluid60?'This view cannot hold '+screenRate.hz+' fps here. Holding 60.':'Aims for '+Math.max(60,screenRate.hz)+' fps.');
     if(native)note.textContent=canvas.width.toLocaleString('en-US')+' × '+canvas.height.toLocaleString('en-US')+' · Fixed display resolution.';
     if(auto)note.textContent=canvas.width.toLocaleString('en-US')+' × '+canvas.height.toLocaleString('en-US')+(inputSize.x!==canvas.width?' output · '+inputSize.x+' × '+inputSize.y+' samples':'')+(thin?.half?' · Holds 30 fps: this device cannot issue 60.':' · Aims for 60 fps.');
     if(gameWidth)note.textContent=canvas.width.toLocaleString('en-US')+' × '+canvas.height.toLocaleString('en-US')+' in motion · '+(gameWidth>3840?'8K needs a powerful GPU. Choose Auto for smoother play.':'Choose Auto if the frame rate drops.')
   }
   dirty=true;
 };
 if(location.hash&&location.hash!=='#play')size();
 const walker=walk(canvas,S,()=>{dirty=true;resetPhoto()});
 const template=()=>{
   const p=S.progress, delta=landfall(p), ratio=camera.aspect;
   const b=ships[S.index];
   const pos=(x,y,z)=>b.localToWorld(v(x,y,z));
   let eye,target,fov=35,min=12,max=490;
   const mobile=Math.max(0,1.27-ratio);
   if(S.game)return game.view(mobile);
   if(S.view==='wishes')return {eye:v(5.62,2.35,99.816),target:v(-2.877,6.694,123.11),fov:62+22*mobile,min:1,max:125};
   if(S.view==='lanterns')return {eye:v(12.13,6.08,32.37),target:v(11.63,11.49,16.32),fov:57+16*mobile,min:2,max:210};
   if(S.view==='detail')return S.detail;
   if(S.view==='court')return walker.view(mobile);
   if(S.view==='landfall'){
     eye=v(56+delta*.36,23.3-13*smooth(105,740,delta),267+delta*.923);
     target=v(8+delta*.145,12.7-11*smooth(100,900,delta),66+delta*.29);
     fov=32+23*mobile-2*smooth(140,800,delta); min=54;max=2300
   }else if(S.view==='deck'){
     const dir=Math.atan2(ports[S.index][3]+9,ports[S.index][4])-ports[S.index][6];
     eye=pos((dir>0?-1:1)*1.79,4.565,-8.869);
     target=v(-9,18-23*smooth(.24,0,p),11);
     fov=55+15*mobile;min=9;max=2800;
   }else if(S.view==='escort'){
     const flank=[-1,1,-1,1,-1,1,1][S.index];
     eye=pos(flank*(31+4*mobile),12.6,26.8); target=pos(0,6.7,-1.2);
     fov=43+26*mobile;min=16;max=170;
   }else if(S.view==='temple'){
     eye=v(72,24,117);target=v(3,29,0);fov=40+28*mobile;min=55;max=330;
   }else if(S.view==='wheel'){
     target=v(20.4,7.34,16.32);eye=v(23.61,7.03,22.62);fov=36+19*mobile;min=2.8;max=23;
   }else{
     eye=v(100,252,418);target=v(0,3,152);fov=54+23*mobile;min=80;max=880;
   }
   return {eye,target,fov,min,max}
 };
 function position(q){
   camera.position.copy(q.eye);controls.target.copy(q.target);
   // With the whole view cone west of the viewer, the east doorway of
   // the sanctuary cannot be on screen. Its highest ceiling is within 21 m.
   const spread=Math.tan(q.fov*PI/360)*Math.hypot(1,Math.max(16/9,camera.aspect));
   const west=(q.eye.x-q.target.x)/q.eye.distanceTo(q.target);
   camera.far=S.game&&q.eye.x< -13&&q.eye.x> -23&&Math.abs(q.eye.z)<5&&
      west>spread/Math.sqrt(1+spread*spread)?25:5500;
   camera.fov=q.fov;camera.updateProjectionMatrix();camera.lookAt(q.target);
 }
 function change(view,index=S.index,immediate=false){
   resetPhoto();if(view!=='detail')study?.reset(view);if(view==='deck'||view==='escort')S.index=index;
   if(['aerial','temple','wheel','court'].includes(view)&&S.progress<.4)S.progress=.695;
   S.view=view;manual=false;
   if(view==='court')walker.reset();
   camera.near=view==='court'?.056:view==='detail'?.021:.42;
   camera.updateProjectionMatrix();
   const start={eye:camera.position.clone(),target:controls.target.clone(),fov:camera.fov};
   anim=(immediate||motion.matches)?null:{start,t:performance.now(),ms:view==='wheel'?1430:1280};
   const q=template();previous=q;dirty=true;
   controls.enabled=false;
   if(!anim){position(q);controls.enabled=S.view!=='court'}
   interfaceAPI?.refresh()
 }
 function scrub(f){
   resetPhoto();S.progress=clamp(f);study?.reset();
   if(!['landfall','escort','deck'].includes(S.view))change('landfall',S.index,true);
   manual=false;anim=null;dirty=true
 }
 const ray=new T.Raycaster();
 let down=null;
 canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY,performance.now()]});
 canvas.addEventListener('pointerup',e=>{
   if(S.game||S.inspecting||S.view==='court'||!down||performance.now()-down[2]>450||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
   const x=2*e.clientX/innerWidth-1,y=1-2*e.clientY/innerHeight;
   ray.setFromCamera({x,y},camera);const hit=ray.intersectObjects(ships,true)[0];
   if(hit&&S.view!=='deck'&&S.view!=='escort')change('escort',hit.object.userData.ship)
 });
 const clockCam=()=>{
   if(S.game){position(template());camera.updateMatrixWorld();return}
   const q=template();
   controls.minDistance=q.min;controls.maxDistance=q.max;
   if(anim){
     let a=clamp((performance.now()-anim.t)/anim.ms);const t=a*a*(3-2*a),h=anim.start;
     let eye=h.eye.clone().lerp(q.eye,t);eye.y+=sin(PI*t)*Math.min(44,h.eye.distanceTo(q.eye)*.21);
     position({eye,target:h.target.clone().lerp(q.target,t),fov:mix(h.fov,q.fov,t)});
     if(a>=1){anim=null;controls.enabled=S.view!=='court'}
   }else if(!manual){position(q);controls.enabled=S.view!=='court'}
   else if(previous&&['landfall','escort','deck'].includes(S.view)){
     let diff=(S.view==='deck'?q.eye.clone().sub(previous.eye):q.target.clone().sub(previous.target));
     camera.position.add(diff);controls.target.add(diff)
   }
   if(!anim&&manual)controls.update();
   let h=1.02;
   if(camera.position.z<87&&Math.abs(camera.position.x)<250)h=S.view==='court'?5.39:6.78;
   if(S.view==='detail')h=camera.position.z<76?5.14:.15;
   if(camera.position.y<h){camera.position.y=h;camera.lookAt(controls.target)}
   previous=q;
 };
 controls.addEventListener('start',()=>{drag=true;manual=true;dirty=true});
 controls.addEventListener('end',()=>{drag=false;dirty=true});
 controls.addEventListener('change',()=>{dirty=true});
 window.addEventListener('resize',()=>{if(S.busy)return;size();if(!manual)position(template())});
 function update(now,once=false){
   const dt=last?clamp((now-last)/1000,0,.085):0;last=now;
   S.frame=(S.frame+1)%1024;S.mirrorDetail=selectDetail.coarse;
   if(S.game){
     const elapsed=lastGame?clamp((now-lastGame)/1000,0,.185):dt;
     if(S.playing){
       clock.value+=elapsed;
       game.step(elapsed,peers)
     }
     lastGame=now;
     if(now>streamAfter){
       if(eight()&&!navigator.connection?.saveData)originals.upgrade(game.g);
       else if(S.ultra)originals.approach(game.g)
     };
     helm(game.g,clock.value,wakes)
   }else if(S.playing){
     clock.value+=dt;
     if(S.progress<1)S.progress=clamp(S.progress+dt/152);
     if(S.progress===1){S.playing=false;interfaceAPI?.refresh()}
     interfaceAPI?.progress()
   }
   if(!S.game){wakes.fill(1);move(S.progress,clock.value)}
   wake(game?.g||{ship:-1},S.game);
   const dip=S.game?0:54*smooth(.38,0,S.progress);
   if(world.position.y!==-dip){world.position.y=-dip;world.updateMatrix()}
   water.material.uniforms.landShift.value=dip*5;
   water.material.uniforms.speed.value=S.game?1:1-smooth(.92,1,S.progress)*.89;

   light.setTime(S.game?game.light():S.sky??(['landfall','deck','escort'].includes(S.view)?1:0));
   fishing(clock.value);birdsFly(clock.value,S.game?game.g:null);clockCam();echo(game?.g);life.update(game?.g,clock.value,S.game,S.view);
   water.material.uniforms.ownHaze.value=draw.post?0:1;scene.fog.density=draw.post?1e-7:mix(.000365,.000762,smooth(.1,.6,S.progress))*(1-.49*smooth(55,205,camera.position.y));water.position.x=camera.position.x;water.position.z=camera.position.z;
   // Don't render the reflected world through the floor of the precinct.
   water.visible=seaVisible(camera,controls.target);
   // Enclosure occlusion: inside the windowless Inner Sanctum looking away from
   // the east corridor, skip the entire exterior temple, trees, village and fleet.
   // Inside the Great Hall, hide the distant sea fleet behind solid stone walls.
   const cp=camera.position,fwdX=-camera.matrixWorld.elements[8],fwdZ=-camera.matrixWorld.elements[10];
   const inSanctum=S.game&&cp.x>-23.4&&cp.x<-12.5&&Math.abs(cp.z)<5.3&&cp.y>9&&cp.y<19.8&&fwdX<.72;
   const inHall=S.game&&cp.x>-23.4&&cp.x<27.4&&Math.abs(cp.z)<15.4&&cp.y>9&&cp.y<21;
   const seaOccluded=S.game&&!water.visible&&cp.z<55&&fwdZ<.05;
   exterior.visible=!inSanctum;
   for(let si=0;si<ships.length;si++)ships[si].visible=!inSanctum&&!inHall&&!seaOccluded;
   playShadows.value=S.game&&!S.maximum;
   playShadows.bias.value=eight()?Math.max(-.91,.74*Math.log2(inputSize.x/canvas.width)):0;
   water.material.uniforms.waterBias.value=playShadows.bias.value*.61;
   selectDetail(S.game,S.quality==='8k'?Math.min(canvas.height,inputSize.y*1.21):canvas.height,paced()?S.thin:0,paced(),S.maximum);
   light.update(S,camera,controls.target,ships,dip,clock.value);
   const activeShip=S.game&&game.sailing()?ships[game.g.ship]:null;
   draw((S.game||eight())&&!S.busy,temporalAA||S.game&&(S.quality==='auto'||S.quality==='smooth'),temporalAA?inputSize:null,eight(),activeShip,S.maximum);
   if(S.game)game.hud();else study?.project();rendered=true;dirty=false;
 }
 const cancel=()=>{if(refining||refined)resetPhoto()};
 for(const name of ['pointerdown','wheel','touchstart'])canvas.addEventListener(name,cancel,{capture:true,passive:true});
 async function refine(){
   interrupted=false;
   freeze.width=canvas.width;freeze.height=canvas.height;
   playShadows.bias.value=water.material.uniforms.waterBias.value=0;
   draw(eight(),eight(),eight()?inputSize:null,eight());
   freeze.getContext('2d').drawImage(canvas,0,0);
   freeze.hidden=false;label.hidden=false;label.textContent='8K  ·  0%';
   const notice=n=>label.textContent='8K  ·  '+n+'%';
   let done=false;
   try{
      done=await photograph(renderer,camera,water,draw,7680,S.view,notice,still,
        ()=>interrupted||S.playing||drag||!!anim||!S.refine||S.busy||dirty);
   }catch(e){console.warn(e);S.refine=false}
   finally{
      refining=null;
      const frame=still;
      camera.aspect=Math.max(1,innerWidth)/Math.max(1,innerHeight);camera.updateProjectionMatrix();
      if(!S.ultra)size();
      else if(S.photo8k){
        const {x,y}=output8k(innerWidth,innerHeight);
        renderer.setDrawingBufferSize(x,y,1)
      }else renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(2.6,Math.sqrt(8294400/(innerWidth*innerHeight)),renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)));
      draw(eight(),false,null,false,null,S.maximum);freeze.hidden=true;freeze.width=freeze.height=1;label.hidden=true;
      refined=done&&!interrupted;frame.hidden=!refined;
      if(!refined){frame.width=frame.height=1;finishAfter=performance.now()+700;dirty=true}
   }
 }
 let settle=0,lastGame=0;
 const finished=completion(gl),meter=document.getElementById('frameRate');
 let shown=0,pace=16.7,slowest=0,stamp=-1,readout=0,cost=0,drawn=-1;
 function tick(now){
   requestAnimationFrame(tick);
   screenRate.see(now,S.game&&S.playing);
   if(document.hidden||S.busy||refining)return;
   if(S.game&&S.quality==='8k'&&screenRate.hz>=100&&eightSeed>0){
     const whole=output8k(innerWidth,innerHeight);
     if(eightSeed===whole.x*whole.y)size(true);
   }
   // 8K targets the display refresh up to 120 fps. Fluid follows any refresh.
   const topHz=Math.min(120,Math.max(60,screenRate.hz));
   const hz=!S.game?45:S.quality==='fluid'&&!S.fluid60?Math.max(60,screenRate.hz):eight()?topHz:thin?.half&&S.quality==='auto'?30:60;
   // At the panel's own high refresh use each browser frame. Applying
   // another clock then drops short callbacks that follow a late frame.
   const nativePace=S.game&&hz>=90&&hz===screenRate.hz;
   if(!due(now,hz)&&!nativePace)return;
   if(S.game&&S.playing&&!dirty&&game.reduced()){lastGame=now;return}
   if(!anim&&walker.update(now))dirty=true;
   if(dirty||S.playing||anim||drag)settle=(!S.game&&eight()&&!S.refine)?16:manual?12:1;
   if(settle>0){
     if(refined&&S.playing)resetPhoto();
     const governed=S.game&&S.playing?(S.quality==='auto'?rate:S.quality==='8k'?eightRate:S.quality==='fluid'?fluidRate:null):null;
     if(governed){
       const refresh=1000/screenRate.hz,period=Math.max(1000/hz,refresh),seen=finished.collect();
       // In the hands, first see whether the page itself is what is slow: then
       // less is drawn (detail.js), and the samples are left as they are.
       const lean=thin&&S.quality==='auto',sixty=Math.max(1000/60,refresh);
       if(lean&&thin.sample(now,drawn<0?sixty:now-drawn,cost,sixty,rate.stuck>=2)){S.thin=thin.level;thinned(S.thin);if(S.half!==thin.half){S.half=thin.half;size(true)}}
       if(lean&&thin.bound){finished.clear();rate.rest()}
       else if(!(S.quality==='8k'&&now<=streamAfter+900)&&governed.sample(now,period,finished.marks,seen,refresh))size(true);
       if(S.quality==='fluid'&&!S.fluid60&&hz>60&&fluidRate.stuck>=3){S.fluid60=true;fluidRate.set(1);size(true)}
       // A phone that cannot hold the full picture with the least drawn and
       // the fewest samples, or cannot issue even thirty frames a second,
       // draws straight to the screen only while this Auto session lasts.
       if(lean&&draw.post&&thin.level===3&&thin.settled(now)&&(thin.lost||rate.stuck>=4&&!thin.bound)){
         lightened=true;frame.post=draw.post=false;rate.set(1);size(true);
         game.tell('A lighter picture','This device could not hold the full one. Pause to choose again.',5.5)
       }
     }else{finished.clear();thin?.rest()}
     const began=performance.now();
     settle--;update(now);finishAfter=now+515;
     if(governed)finished.submit(1000/hz);
     cost=performance.now()-began;drawn=governed?now:-1;
     if(S.showRate&&S.game&&S.playing){
       // Shown twice a second: the average rate and the slowest frame.
       const dt=stamp<0?pace:Math.min(250,now-stamp);
       pace+=(dt-pace)*.06;slowest=Math.max(slowest,dt);
       if(now>readout){
         readout=now+500;
         const end=governed?.finish||0;
         meter.textContent=Math.round(1000/pace)+' fps  ·  slowest '+slowest.toFixed(1)+' ms  ·  '+(end?'GPU done '+(end<0?'after '+(-end).toFixed(1):'by '+end.toFixed(1))+' ms  ·  ':'')+inputSize.x+' × '+inputSize.y+' → '+canvas.width+' × '+canvas.height+(paced()&&S.thin?'  ·  detail −'+S.thin:'');
         slowest=0
       }
     }
     stamp=S.game&&S.playing?now:-1
   }else{
     last=now;
     if(S.refine&&!refined&&!S.playing&&now>finishAfter){
        if(!originals.complete){originals.load();label.hidden=false;label.textContent='Loading 8K detail…'}
        else refining=refine()
     }
   }
 }
 move(S.progress,0);change('landfall',0,true);
 async function save(width){
   if(S.busy)return;
   if(anim){anim=null;manual=false;position(template());dirty=true}
   S.busy=true;controls.enabled=false;
   if(refining){interrupted=true;await refining}
   resetPhoto();
   const status=document.getElementById('shooting');
   const notify=t=>status.textContent='Rendering '+(width===7680?'8K':'4K')+'  ·  '+t+'%';
   notify(0);status.hidden=false;
   const start=performance.now();
   try{
     if(!originals.complete){status.textContent='Loading original textures…';await originals.load()}
     await new Promise(r=>setTimeout(r,65));
     playShadows.value=false;playShadows.bias.value=water.material.uniforms.waterBias.value=0;selectDetail(false);
     renderer.shadowMap.needsUpdate=light.key.shadow.needsUpdate=light.detail.shadow.needsUpdate=true;
     await photograph(renderer,camera,water,draw,width,S.view,notify);
   }catch(err){
     status.textContent='Could not save this frame. Try a smaller size.';
     console.warn(err);
     await new Promise(r=>setTimeout(r,2400));
   }finally{
     if(anim)anim.t+=performance.now()-start;
     S.busy=false;controls.enabled=!S.game&&!anim&&S.view!=='court';size();last=performance.now();status.hidden=true;
     playShadows.value=S.game&&!S.maximum;
     selectDetail(S.game,S.quality==='8k'?Math.min(canvas.height,inputSize.y*1.21):canvas.height,paced()?S.thin:0,paced(),S.maximum);
     draw(S.game||eight(),temporalAA,temporalAA?inputSize:null,eight(),S.game&&game.sailing()?ships[game.g.ship]:null,S.maximum);
   }
 }
 interfaceAPI=install(S,{change,scrub,ships,canvas,size,save,paint:()=>{dirty=true}});
 study=inspector({S,canvas,camera,precinct,ships,m,change,refresh:interfaceAPI.refresh,available:()=>!anim&&!S.busy&&!refining});
 // Each bookmark opens a live camera. Leave the camera free after arrival.
 function bookmark(hash){
   if(S.busy)return;
   const key=hash.slice(1).toLowerCase();
   if(!key||key==='play'){game.enter();return}
   if(game.explore(key))return;
   if(S.game)game.leave();
   if(S.inspecting)study.toggle(false);
   S.sky=undefined;document.getElementById('skyMode').value='auto';
   if(key==='wishes'||key==='lanterns'){
     S.progress=1;S.playing=false;S.sky=1.87;
     document.getElementById('skyMode').value='1.87';
     move(S.progress,clock.value);change(key,0,true);return
   }
   if(key==='dusk'||key==='golden'||key==='daylight'){
     S.sky=key==='dusk'?1.87:key==='golden'?1:0;
     document.getElementById('skyMode').value=String(S.sky);
     S.playing=false;change(key==='dusk'?'court':'landfall',0,true);return
   }
   const ship=ports.findIndex(([name])=>name.toLowerCase().replaceAll(' ','-')===key);
   if(key==='first-sight'||ship!==-1){
     S.playing=!motion.matches;
     S.progress=key==='first-sight'?.03:.695;
     move(S.progress,clock.value);change('deck',Math.max(0,ship),true)
   }else if(key==='paving'||['court','temple','fleet','deck','ship','landfall'].includes(key)||!key){
     S.progress=.695;S.playing=(!key||key==='landfall')&&!motion.matches;
     move(S.progress,clock.value);
     const view=({paving:'court',fleet:'aerial',ship:'escort'})[key]||key||'landfall';
     change(view,0,true);
     if(key==='paving')walker.kneel()
   }else if(study.visit(key==='surya'?'sun':key)&&!navigator.connection?.saveData)originals.load();
 }
 game=gameplay(S,{ships,camera,canvas,size,save,maxSurface,capable,light:()=>!draw.post,refresh:()=>screenRate.hz,paint(){dirty=true},sound:interfaceAPI.gameSound,
   enter(){
      if(S.inspecting)study.toggle(false);
      S.refine=false;S.game=true;S.index=game.g.ship;S.progress=.695;
      S.view=game.sailing()?'sail':'foot';S.playing=true;
      document.body.classList.add('gaming');
      document.body.classList.remove('clean');S.hidden=false;
      document.getElementById('show').hidden=true;
      document.getElementById('cameraBox').hidden=true;
      document.getElementById('fleetBox').hidden=true;
      controls.enabled=false;anim=null;manual=false;drag=false;
      camera.near=.056;size();lastGame=performance.now();dirty=true;
      interfaceAPI.refresh();
   },
   leave(){
     S.game=false;S.playing=false;lastGame=0;S.progress=.695;S.index=0;
     if(S.ultra&&!navigator.connection?.saveData)originals.load();
     S.sky=undefined;document.getElementById('skyMode').value='auto';
     size();
     document.body.classList.remove('gaming');
     change('landfall',0,true);interfaceAPI.refresh();
   }});
 if(location.hash)bookmark(location.hash);else game.enter();
 window.addEventListener('hashchange',()=>bookmark(location.hash));
 for(const a of document.querySelectorAll('#notes a[href^="#"]'))a.addEventListener('click',e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();document.getElementById('notes').close('bookmark');
   if(location.hash===a.hash)bookmark(a.hash);else location.hash=a.hash
 });
 update(performance.now(),true);
 document.getElementById('load').hidden=true;
 document.body.classList.add('ready');
 interfaceAPI.refresh();
 for(const id of ['ultra8','ultra','inspect','lens'])document.getElementById(id).addEventListener('click',()=>originals.load());
 document.getElementById('skyMode').onchange=e=>{S.sky=e.target.value==='auto'?undefined:+e.target.value;dirty=true;resetPhoto()};
 streamAfter=performance.now()+250;
 // A reduced-motion title can sleep before the first scheduled upload.
 if(S.game&&game.reduced())setTimeout(()=>{
    if(S.game&&eight()&&!navigator.connection?.saveData)originals.upgrade(game.g)
 },275);
 if(!S.game&&S.ultra&&!navigator.connection?.saveData)originals.load();
 requestAnimationFrame(tick);
}
start().catch(e=>{
 console.error(e);
 const load=document.getElementById('load');load.hidden=false;
 load.innerHTML='<b>KONARK</b><p>This scene needs WebGL 2 and hardware acceleration. Open it in a compatible browser or explore the stills.</p><p><!-- FALLBACK --></p><a href="/references/">Photographic index</a>'.replace('<!-- FALLBACK -->',document.getElementById('stills').innerHTML)
})
