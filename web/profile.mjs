// Local-only frame profiler. Times every frame on its own behind a GPU
// fence, so a pass that runs every few frames shows as the spike it is, and
// repeats each view with one stage removed to show what that stage costs.
//   node profile.mjs [--only=court,approach] [--modes=full,flat] [--frames=32] [--hd]
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFileSync as read} from 'node:fs';
import {resolve} from 'node:path';
const args=process.argv.slice(2),flag=k=>args.includes('--'+k),value=(k,d)=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const {lite,full}=JSON.parse(read('maps.json'));
const entry=read('src/main.js','utf8').replaceAll('requestAnimationFrame(tick);','').replace(/\n}\nstart\(\)/,`
 window.probe={T,S,renderer,scene,camera,world,game,light,gl,water,m,size,ships,precinct,draw,clock,update,originals,inputSize,
   prime(){last=lastGame=1000;clock.value=1},
   async load(){await originals.load()}
 };
}
start()`);
// Experiments: build the game with one piece of shading removed, to learn
// what that piece costs. Never part of the game itself.
const trials={
 fiveTaps:['filter.js',`if(interactiveShadows && (corners==0. || corners==5.)) shadow=corners*.2;`,`if(true) shadow=corners*.2;`],
 noShadowLookup:['sunlight.js',`sunShade=mix(farVis,nearVis,nearWeight);`,`sunShade=1.;`,`if(nearWeight<.999)`,`if(false)`,`if(nearWeight>.001)`,`if(false)`],
 noLithic:['lithic.js',` mat.onBeforeCompile=function(s,r){\n   previous.call(this,s,r);`,` mat.onBeforeCompile=function(s,r){\n   previous.call(this,s,r);return;`],
 noWarmth:['firelight.js',`   float dx=abs(p.x-12.);`,`   return vec3(0.);float dx=abs(p.x-12.);`],
 noBloom:['film.js',`u.bloom.value=glare(rt.texture,resolution.x,resolution.y);\n        screen.material=graded;`,`screen.material=graded;`],
 noLighting:['film.js',`      renderer.setRenderTarget(illumination);\n      renderer.render(post,quadCamera);`,`      renderer.setRenderTarget(illumination);`]
};
const trial=value('trial','');
const plugins=trial?[{name:'trial',setup(b){
 const [file,...pairs]=trials[trial];
 b.onLoad({filter:new RegExp('/src/'+file.replace('.','\\.')+'$')},a=>{
   let text=read(a.path,'utf8');
   for(let i=0;i<pairs.length;i+=2){
     const find=pairs[i].replaceAll('\\n','\n');
     if(!text.includes(find))throw Error('Trial text not found: '+find);
     text=text.replace(find,pairs[i+1])
   }
   return {contents:text,resolveDir:resolve('src')}
 })
}}]:[];
const compiled=await build({plugins,loader:{'.bin':'binary','.wasm':'binary'},stdin:{contents:entry,resolveDir:resolve('src')},bundle:true,format:'iife',minify:true,write:false,target:'es2020'});
const js='window.SCENE_TEXTURES='+JSON.stringify(lite)+';window.ORIGINAL_TEXTURES='+JSON.stringify(full)+';'+compiled.outputFiles[0].text;
const browser=await chromium.launch({headless:true,args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
try{
 const page=await browser.newPage(flag('hd')?{viewport:{width:1920,height:1080}}:{viewport:{width:3304,height:1418},deviceScaleFactor:2});
 page.on('pageerror',e=>console.log('PAGE ERROR',e.message.slice(0,600)));
 page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,600))});
 const host='https://konark.shibasis.dev';
 await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname;
   if(file.startsWith('/media/landfall-')&&file.endsWith('.js'))return route.fulfill({body:js,contentType:'application/javascript'});
   return route.fulfill({path:resolve('public'+(file==='/'?'/index.html':file))})
 });
 await page.goto(host+'/',{waitUntil:'domcontentloaded',timeout:45000});
 await page.waitForFunction(()=>!!window.probe,null,{timeout:30000});
 await page.evaluate(async quality=>{
   const p=window.probe;
   await p.load();
   document.getElementById('gameSound').click();
   document.getElementById('begin').click();
   const gl=p.gl,pixel=new Uint8Array(4);
   // A message channel yields without the 4 ms clamp of nested timers.
   const channel=new MessageChannel();let wake=null;
   channel.port1.onmessage=()=>wake?.();
   const yieldNow=()=>new Promise(done=>{wake=done;channel.port2.postMessage(0)});
   p.fence=async()=>{
     const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
     const limit=performance.now()+20000;
     try{
       for(;;){
         const s=gl.clientWaitSync(sync,0,0);
         if(s===gl.WAIT_FAILED||performance.now()>limit)throw Error('GPU fence failed');
         if(s!==gl.TIMEOUT_EXPIRED)return;
         await yieldNow()
       }
     }finally{gl.deleteSync(sync)}
   };
   p.pose=(view,quality)=>{
     const {S,game}=p;
     const room=['hall','sanctum','dance-hall','village','boat-shed'].includes(view);
     if(room)game.explore(view);
     if(S.quality!==quality){S.quality=quality;p.size()}
     const sea=view==='sea'||view==='bay'||view==='approach';
     S.view=sea?'sail':'foot';
     if(!room)Object.assign(game.g,{exploring:false,x:sea?76:12,z:sea?334:view==='gate'?69:36,yaw:sea?.298:0,phase:sea?'sail':view==='gate'?'foot':'flame',speed:sea?8:0,ashore:30,run:sea?8:47,power:1,throttle:1,signal:-50});
     if(!room)game.g.celebrate=0;game.g.release=null;
     if(view==='bay')Object.assign(game.g,{x:41.3,z:204,yaw:.298,run:18});
     if(view==='approach')Object.assign(game.g,{x:18.4,z:131,yaw:.298,run:28});
     if(view==='landing')Object.assign(game.g,{z:100,phase:'foot',run:32});
     if(view==='market')Object.assign(game.g,{x:15.8,z:68.4,yaw:.613,phase:'foot',run:38});
     if(view==='coast')Object.assign(game.g,{x:12,z:104,yaw:-.75,phase:'foot',run:32});
     if(view==='night')Object.assign(game.g,{x:12,z:48,phase:'lit',run:127,celebrate:15});
     p.prime()
   };
   // GPU time of each pass from timer queries. A nested pass (shadow maps
   // and the water mirror run inside the eye pass) pauses the outer one.
   const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   const stack=[],pending=[];let open=null;
   const start=label=>{const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);open={label,q}};
   const stop=()=>{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(open);open=null};
   const begin=label=>{if(open)stop();stack.push(label);start(label)};
   const end=()=>{stop();stack.pop();if(stack.length)start(stack.at(-1))};
   p.timed=false;
   const r=p.renderer,render=r.render,shadows=r.shadowMap.render;
   r.render=function(scene,camera){
     if(!p.timed||p.skip?.(scene,camera))return p.skip?.(scene,camera)?undefined:render.call(this,scene,camera);
     const target=this.getRenderTarget();
     const label=camera===p.camera?'eye':camera.isPerspectiveCamera?(scene===p.scene?'mirror':'probe'):
       'post '+(target?target.width+'x'+target.height:'canvas');
     begin(label);
     try{return render.call(this,scene,camera)}finally{end()}
   };
   r.shadowMap.render=function(lights,scene,camera){
     if(!p.timed)return shadows.call(this,lights,scene,camera);
     begin('shadows');
     try{return shadows.call(this,lights,scene,camera)}finally{end()}
   };
   p.profile=async(view,quality,mode,frames)=>{
     const {scene,water}=p;
     p.pose(view,quality);
     const mirror=water.onBeforeRender,update=p.light.update;
     // "every": a clock step long enough that the mirror and the near
     // shadows are redrawn on every frame, to price one redraw of each.
     const stepMs=mode.startsWith('every')?60:1000/60;
     if(mode==='noMirror'||mode==='everyNoMirror'||mode==='everyNeither')water.onBeforeRender=()=>{};
     if(mode==='noShadows'||mode==='everyNoShadows'||mode==='everyNeither')p.light.update=()=>{};
     if(mode==='flat')scene.overrideMaterial=p.flatMaterial??=new p.T.MeshBasicMaterial({color:0x808080});
     const tris=[],each=[],whole=[],paced=[];
     let wall=0;
     try{
       let t=1000;
       for(let j=0;j<24;j++)p.update(t+=stepMs);
       await p.fence();
       r.info.autoReset=false;pending.length=0;
       const a=performance.now();
       for(let j=0;j<frames;j++){
         r.info.reset();
         start('frame');
         p.update(t+=stepMs);
         stop();
         tris.push(r.info.render.triangles)
       }
       await p.fence();
       wall=performance.now()-a;
       // Paced like play: one frame every 16.7 ms, with a timer query round
       // the frame and a fence after it, to see what each reports.
       for(let j=0;j<frames;j++){
         const c=performance.now();
         const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
         p.update(t+=stepMs);
         gl.endQuery(ext.TIME_ELAPSED_EXT);
         const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
         let done=-1;
         while(performance.now()-c<16.6){
           await yieldNow();
           if(done<0){const st=gl.clientWaitSync(sync,0,0);if(st===gl.ALREADY_SIGNALED||st===gl.CONDITION_SATISFIED)done=performance.now()-c}
         }
         gl.deleteSync(sync);
         paced.push({q,done})
       }
       await p.fence();
       for(const row of paced){
         for(let k=0;!gl.getQueryParameter(row.q,gl.QUERY_RESULT_AVAILABLE);k++){if(k>4000)throw Error('no query');await new Promise(d=>setTimeout(d,1))}
         row.ms=gl.getQueryParameter(row.q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(row.q)
       }
       // One frame at a time with the GPU idle at the start of each: the
       // time to return is the script's own cost, the rest is the GPU's.
       for(let j=0;j<frames;j++){
         const c=performance.now();
         p.update(t+=stepMs);
         const d=performance.now();
         await p.fence();
         each.push(d-c);whole.push(performance.now()-c)
       }
     }finally{p.timed=false;water.onBeforeRender=mirror;p.light.update=update;scene.overrideMaterial=null;r.info.autoReset=true}
     const passes={};
     for(const {label,q} of pending){
       for(let k=0;!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);k++){
         if(k>4000)throw Error('Timer query never arrived');
         await new Promise(done=>setTimeout(done,1))
       }
       passes[label]=(passes[label]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6/frames;
       gl.deleteQuery(q)
     }
     pending.length=0;
     for(const k in passes)passes[k]=+passes[k].toFixed(2);
     const mid=a=>+a.slice().sort((x,y)=>x-y)[a.length>>1].toFixed(2),top=a=>+a.slice().sort((x,y)=>x-y)[Math.floor(a.length*.92)].toFixed(2);
     const pq=paced.map(r=>r.ms),pf=paced.filter(r=>r.done>=0).map(r=>r.done);
     return {wall:+(wall/frames).toFixed(2),query:passes.frame,pacedQuery:mid(pq),pacedFence:pf.length?mid(pf):-1,fenceSeen:pf.length,cpu:mid(each),cpuHigh:top(each),serial:mid(whole),serialHigh:top(whole),passes,
       tris:[Math.min(...tris),Math.max(...tris)],disjoint:gl.getParameter(ext.GPU_DISJOINT_EXT),
       out:[gl.drawingBufferWidth,gl.drawingBufferHeight],samples:[p.inputSize.x,p.inputSize.y]}
   };
 },'8k');
 const views=value('only','sea,approach,landing,court,night').split(','),modes=value('modes','full').split(',');
 const frames=+value('frames',32),quality=value('quality','8k');
 for(const view of views)for(const mode of modes){
   const row=await page.evaluate(a=>window.probe.profile(...a),[view,quality,mode,frames]);
   console.log(view.padEnd(9),mode.padEnd(9),'batch',String(row.wall).padStart(6),'| paced: query',String(row.pacedQuery).padStart(6),'fence',String(row.pacedFence).padStart(6),'('+row.fenceSeen+') | script',String(row.cpu).padStart(5),'(high',String(row.cpuHigh).padStart(5)+') | one frame alone',String(row.serial).padStart(6),'(high',String(row.serialHigh).padStart(6)+')',
     row.out.join('x'),row.samples.join('x'),'Mtris '+(row.tris[0]/1e6).toFixed(1)+'-'+(row.tris[1]/1e6).toFixed(1))
 }
}finally{await browser.close()}
