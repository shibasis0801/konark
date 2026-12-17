// Local-only deterministic GPU benchmark. Inject the probe into an in-memory
// bundle so the public game never includes an automation API or profiler.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {hands} from './touching.mjs';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),flag=k=>args.includes('--'+k);
const target=args.find(s=>!s.startsWith('--'))||'current';
if(!/^[a-z0-9_-]+$/i.test(target))throw Error('Invalid directory name');
const base='review/'+target;
mkdirSync(base,{recursive:true});
const {lite,full}=JSON.parse(read('maps.json'));
let entry=read('src/main.js','utf8').replaceAll('requestAnimationFrame(tick);','').replace(/\n}\nstart\(\)/,`
 window.probe={S,renderer,scene,camera,world,game,light,gl,water,m,size,ships,precinct,draw,clock,update,originals,inputSize,
   prime(){last=lastGame=1000;clock.value=1},
   async load(){await originals.load()}
 };
}
start()`);
assert.ok(entry.includes('window.probe'));
// The optional control run swaps only renderer modules. It keeps the
// models, textures, transforms and simulation identical between runs.
const plugins=flag('control')?[{name:'control',setup(build){
 build.onLoad({filter:/\/(film|sea|filter)\.js$/},args=>({
    contents:read('review/renderer7/'+args.path.split('/').pop(),'utf8'),
    resolveDir:resolve('src')
 }))
}}]:[];
const compiled=await build({plugins,loader:{'.bin':'binary','.wasm':'binary'},stdin:{contents:entry,resolveDir:resolve('src')},bundle:true,format:'iife',minify:true,write:false,target:'es2020'});
const js='window.SCENE_TEXTURES='+JSON.stringify(lite)+';window.ORIGINAL_TEXTURES='+JSON.stringify(full)+';'+compiled.outputFiles[0].text;
const phone=flag('phone'),ultrawide=flag('wide');
const browser=await chromium.launch({headless:true,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'],...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const page=await browser.newPage(phone?{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2}:ultrawide?{viewport:{width:3304,height:1418},deviceScaleFactor:2}:{viewport:{width:1920,height:1080}});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message.slice(0,900));errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1000));errors.push(m.text().slice(0,160))}});
 const host='https://konark.shibasis.dev';
 await page.route(host+'/**',route=>{
   const file=new URL(route.request().url()).pathname;
   if(file.startsWith('/media/landfall-')&&file.endsWith('.js'))return route.fulfill({body:js,contentType:'application/javascript'});
   return route.fulfill({path:resolve('public'+(file==='/'?'/index.html':file))})
 });
 await page.goto(host+'/',{waitUntil:'domcontentloaded',timeout:45000});
 // A phone is given the game in a frame the page keeps on its side.
 const within=phone?(await hands(page)).view:page;
 await within.waitForFunction(()=>!!window.probe,null,{timeout:30000});
 await within.evaluate(async ([initial,stream])=>{
   const p=window.probe;
   if(stream){
     p.originals.upgrade(p.game.g);
     const deadline=performance.now()+90000;
     while(!p.originals.complete){
       if(performance.now()>deadline)throw Error('Loading textures timed out');
       await new Promise(done=>setTimeout(done,50))
     }
     if(document.body.dataset.textures!=='original')throw Error('Missing original texture')
   }else await p.load();
   document.getElementById('gameSound').click();
   document.getElementById('begin').click();
   p.renderer.info.autoReset=false;
   // Finish queued work before reading the clock. A one-pixel readback
   // is a fence across CPU/GPU processes, included once per batch.
   const data=new Uint8Array(4);
   p.wait=()=>p.gl.readPixels(0,0,1,1,p.gl.RGBA,p.gl.UNSIGNED_BYTE,data);
   p.run=(view,quality,frames,metrics=false)=>{
     const {renderer:r,water,gl,S,game,camera,m}=p;
     const room=['hall','sanctum','dance-hall','village','boat-shed'].includes(view);
     if(room)game.explore(view);
     if(S.quality!==quality){S.quality=quality;p.size()}
     // This paired experiment always compares a full 8K raster with a 4K
     // raster reconstructed to 8K. Gameplay starts from a window-dependent
     // sample count and is measured separately by play.mjs.
     if(p.paired && quality==='8k')p.inputSize.set(3840,2160);
     const sea=view==='sea'||view==='bay'||view==='approach';
     S.view=sea?'sail':'foot';
     if(!room)Object.assign(game.g,{exploring:false,x:sea?76:12,z:sea?334:view==='gate'?69:36,yaw:sea?.298:0,phase:sea?'sail':view==='gate'?'foot':'flame',speed:sea?8:0,ashore:30,run:sea?8:47,power:1,throttle:1,signal:-50});
     // Fixed steps and camera poses for the visual comparisons.
     if(!room)game.g.celebrate=0;game.g.release=null;
     if(view==='bay')Object.assign(game.g,{x:41.3,z:204,yaw:.298,run:18});
     if(view==='approach')Object.assign(game.g,{x:18.4,z:131,yaw:.298,run:28});
     if(view==='landing')Object.assign(game.g,{z:100,phase:'foot',run:32});
     if(view==='market')Object.assign(game.g,{x:15.8,z:68.4,yaw:.613,phase:'foot',run:38});
     if(view==='coast')Object.assign(game.g,{x:12,z:104,yaw:-.75,phase:'foot',run:32});
     if(view==='night')Object.assign(game.g,{x:12,z:48,phase:'lit',run:127,celebrate:15});
     if(view==='surf')Object.assign(game.g,{x:25,z:88.6,yaw:2.15,phase:'foot',run:32});
     if(view==='seaward')Object.assign(game.g,{x:12,z:109,yaw:2.6,phase:'foot',run:32});
     if(view==='unload')Object.assign(game.g,{x:12,z:97,phase:'foot',run:35.2,found:[true,true,true]});
     // A free standing view: at_x_z_heading_tilt (degrees; heading 0 faces north, inland).
     game.g.gaze=undefined;
     // A fifth number lifts the eye, as at the top of a jump: at_12_12_0_30_0.53.
     if(view.startsWith('at_')){const [x,z,h=0,t=0,air=0]=view.slice(3).split('_').map(Number);Object.assign(game.g,{x,z,yaw:h*Math.PI/180,gaze:t*Math.PI/180,phase:'foot',run:32,air})}
     // The fisher's homecoming, so many seconds after the ship ties up:
     // home_seconds_x_z_heading_tilt.
     p.ahead=0;
     if(view.startsWith('home_')){
       const [seconds,x=12.3,z=96,h=0,t=0]=view.slice(5).split('_').map(Number);
       Object.assign(game.g,{x:20,z:140,phase:'sail',run:30,rescued:false});game.g.skiff.state='tow';
       p.prime();p.update(1016);
       Object.assign(game.g,{x,z,yaw:h*Math.PI/180,gaze:t*Math.PI/180,phase:'foot',run:40,rescued:true});game.g.skiff.state='home';
       p.ahead=Math.round(seconds*20)
     }
     if(view==='setdown')Object.assign(game.g,{x:9.5,z:71.5,yaw:-.2,phase:'foot',run:54.4,found:[true,true,true]});
     // Close views of the villagers: stand a few steps south of the nearest one.
     const cast={people:['company',14,72,2.5],crowd:['company',16,70,5.5],walker:['walker',11,74,3.1],east:['walker',31,73,4.2],west:['walker',-12,75,4.2],porter:['walker-carrying',12,60,3.2],vendor:['company',17.5,66.4,2.2],face:['company',14,72,.6,-7,true],elder:['company',16,70,.6,-7,true],bust:['company',17.5,66.4,.95,-10,true],profile:['walker',11,74,.7,-9],sunlit:['walker',31,73,.75,-8,true],kin:['company-led',15,83,1.,-8,true]}[view.replace(/\d+$/,'')];
     if(cast){
       const [kind,nearX,nearZ,back,tilt,front]=cast;
       Object.assign(game.g,{x:nearX,z:nearZ+3,yaw:0,phase:'foot',run:32});
       p.prime();p.update(1016);
       let best=null;const kinds=new Set();
       p.scene.traverse(o=>{
         if(o.isInstancedMesh)kinds.add(String(o.material.customProgramCacheKey?.()).slice(0,24));
         if(!o.isInstancedMesh||String(o.material.customProgramCacheKey?.()).split('-skyfield')[0].split('-shadow')[0]!==kind)return;
         o.updateWorldMatrix(true,false);
         const e=o.matrixWorld.elements,a=o.instanceMatrix.array;
         for(let i=0;i<o.count;i++){
           const x=a[16*i+12],y=a[16*i+13],z=a[16*i+14];
           const X=e[0]*x+e[4]*y+e[8]*z+e[12],Z=e[2]*x+e[6]*y+e[10]*z+e[14],d=Math.hypot(X-nearX,Z-nearZ);
           if(!best||d<best.d)best={d,X,Z,F:[-(e[0]*a[16*i+8]+e[8]*a[16*i+10]),-(e[2]*a[16*i+8]+e[10]*a[16*i+10])]}
         }
       });
       if(!best)throw Error('No villager of kind '+kind+' among '+[...kinds].join(' | '));
       Object.assign(game.g,{x:best.X+.15,z:best.Z+back,yaw:0,gaze:tilt?tilt*Math.PI/180:undefined});
       // Stand in front of the villager, whichever way they face.
       if(front){const [fx,fz]=best.F,n=Math.hypot(fx,fz)||1;Object.assign(game.g,{x:best.X+fx/n*back,z:best.Z+fz/n*back,yaw:Math.atan2(-fx,fz)})}
     }
     p.prime();
     const count={},groups={};
     const buf=r.renderBufferDirect;
     if(metrics)r.renderBufferDirect=function(cam,s,g,mat,o,b){
       const pass=cam===camera?'eye':cam===p.light.key.shadow.camera?'sun':cam===p.light.detail.shadow.camera?'near':cam.isPerspectiveCamera?'mirror':'post';
       const id=(o.userData.ship!==undefined?'ships':o===water?'water':o.id)+'-'+(Object.keys(m).find(n=>m[n]===o.material)||Object.keys(m.tex).find(n=>m.tex[n]===o.material?.map)||o.material?.type);
       const old=r.info.render.triangles;
       const res=buf.call(this,cam,s,g,mat,o,b);
       const tris=r.info.render.triangles-old;
       groups[pass]??=[0,0];groups[pass][0]++;groups[pass][1]+=tris;
       const row=count[id]??={tris:0,pass:{},radius:+(o.boundingSphere||g.boundingSphere)?.radius.toFixed(1),instances:o.count};
       row.tris+=tris;row.pass[pass]=(row.pass[pass]||0)+tris;
       return res
     };
     for(let k=1;k<=p.ahead;k++)p.update(1000+k*50);
     p.wait();const a=performance.now();
     for(let j=0;j<frames;j++){
       r.info.reset();p.update(1000+p.ahead*50+(j+1)*(1000/60));
     }
     const b=performance.now();
     p.wait();const d=performance.now();
     r.renderBufferDirect=buf;
     if(gl.isContextLost())throw Error('Context loss');
     const {calls,triangles}=r.info.render;
     return {ms:+((d-a)/frames).toFixed(2),submit:+((b-a)/frames).toFixed(2),calls,triangles,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,samples:[p.inputSize.x,p.inputSize.y],
        ...(metrics?{groups,meshes:Object.entries(count).sort((a,b)=>b[1].tris-a[1].tris)}:{})}
   };
   p.run('sea',initial,innerWidth>3000?26:100);
 },[flag('native')?'native':flag('auto')?'auto':'high',flag('stream')]);
 // Diagnostic only. Omit one stage at a time to bound the potential
 // gain. Interleave the trials so load changes affect the modes together.
 if(flag('breakdown')){
    const series=[];
    for(const view of ['sea','court','hall']){
      const model=await within.evaluate(view=>{
        const p=window.probe,r=p.renderer;
        const oldMirror=p.water.onBeforeRender,render=r.render,update=p.light.update;
        const modes=['full','floor','skipPresent','skipResolve',...(view==='sea'?['reuseMirror']:[]),'reuseShadows'];
        p.run(view,'8k',16);
        // The default framebuffer can stay blank in an omitted pass. A
        // read of it may finish before work on offscreen targets. Wait
        // on an explicit fence even when there was no draw to the canvas.
        const gpu=p.gl;
        async function fence(){
           const sync=gpu.fenceSync(gpu.SYNC_GPU_COMMANDS_COMPLETE,0);
           gpu.flush();
           const limit=performance.now()+30000;
           try{
             for(;;){
               await new Promise(done=>setTimeout(done,1));
               const status=gpu.clientWaitSync(sync,0,0);
               if(status===gpu.WAIT_FAILED||performance.now()>limit)throw Error('GPU fence failed');
               if(status!==gpu.TIMEOUT_EXPIRED)return
             }
           }finally{gpu.deleteSync(sync)}
        }
        p.check=async (mode,n)=>{
          // Warm the resources at the selected scale before taking time.
          const sampleSize=mode==='floor'?[3072,1728]:[3840,2160];
          p.inputSize.set(...sampleSize);
          p.run(view,'8k',4);
          await fence();
          p.water.onBeforeRender=mode==='reuseMirror'?()=>{}:oldMirror;
          p.light.update=mode==='reuseShadows'?()=>{}:update;
          r.render=function(scene,camera){
            if(camera.isOrthographicCamera){
              const dest=this.getRenderTarget();
              if(!dest&&(mode==='skipPresent'||mode==='skipResolve'))return;
              if(dest?.width===7680&&mode==='skipResolve')return
            }
            return render.call(this,scene,camera)
          };
          const oldWait=p.wait;
          p.wait=()=>{};
          try{
            const t=performance.now(),row=p.run(view,'8k',n);
            await fence();
            row.ms=+((performance.now()-t)/n).toFixed(2);
            return row
          }finally{r.render=render;p.light.update=update;p.water.onBeforeRender=oldMirror;p.wait=oldWait}
        };
        return modes
      },view);
      const timings=Object.fromEntries(model.map(k=>[k,[]]));
      for(let i=0;i<5;i++){
         for(let j=0;j<model.length;j++){
            const name=model[(i+j)%model.length];
            const row=await within.evaluate(name=>window.probe.check(name,15),name);
            assert.deepEqual(row.samples,name==='floor'?[3072,1728]:[3840,2160]);
            assert.deepEqual([row.width,row.height],[7680,4320]);
            timings[name].push(row.ms)
         }
      }
      const medians=Object.fromEntries(model.map(k=>[k,timings[k].slice().sort((a,b)=>a-b)[2]]));
      series.push({view,batches:5,frames:15,timings,medians});console.log(view,medians)
    }
    write(base+'/breakdown.json',JSON.stringify(series,null,2)+'\n');
    assert.deepEqual(errors,[])
 }else{
 const rows=[];
 if(flag('paired'))await within.evaluate(()=>{window.probe.paired=true});
 const only=args.find(s=>s.startsWith('--only='))?.slice(7).split(',');
 const views=only||(flag('look')?['sea','bay','approach','landing','coast','market','gate','court','night','hall','sanctum','village']:null)||(flag('places')?['sea','court','hall','sanctum','village']:flag('route')?['sea','bay','approach']:flag('tour')?['sea','gate','court','landing','market','coast','night']:flag('sea')?['sea']:flag('court')?['court']:['sea','gate','court']);
 for(const view of views)for(const quality of flag('paired')?['7680','8k']:flag('output')?['8k']:flag('native')?['native']:flag('auto')?['auto']:phone||flag('high')?['high']:flag('ultra')?['7680']:flag('quick')?['high','7680']:['high','3840','7680']){
   const run=(frames,stats=false)=>within.evaluate(args=>window.probe.run(...args),[view,quality,frames,stats]);
   const stats=await run(5,true);
   if(flag('paired'))assert.deepEqual(stats.samples,quality==='8k'?[3840,2160]:[7680,4320]);
   const file=view;
   write(base+'/'+file+'-'+quality+'.json',JSON.stringify(stats,null,1));
   if(flag('stats'))console.log(view,stats.groups,stats.meshes.slice(0,15).map(([k,v])=>k+' '+Math.round(v.tris/1000)+'k').join(', '));
   if(flag('images')&&(quality==='high'||quality==='auto'||quality==='native')){
     const png=await within.evaluate(([v,q,n])=>{const p=window.probe;p.run(v,q,n);return p.renderer.domElement.toDataURL()},[view,quality,+(args.find(s=>s.startsWith('--still='))?.slice(8)||10)]);
     write(base+'/'+file+'.png',Buffer.from(png.split(',')[1],'base64'))
   }
   // One piece of the game's own buffer at its true size, in any mode:
   // --crop=0.5,0.45,1920,1080 is centred half way across and 45% down.
   // A fifth number scales the saved piece: 0.5,0.5,7680,3296,0.25.
   const piece=args.find(s=>s.startsWith('--crop='))?.slice(7).split(',').map(Number);
   if(piece){
     const png=await within.evaluate(([v,q,n,[fx,fy,w,h,scale=1]])=>{
       const p=window.probe;p.run(v,q,n);
       const source=p.renderer.domElement,canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
       const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingQuality='high';
       ctx.drawImage(source,Math.round(source.width*fx-w/2),Math.round(source.height*fy-h/2),w,h,0,0,canvas.width,canvas.height);
       return canvas.toDataURL()
     },[view,quality,+(args.find(s=>s.startsWith('--still='))?.slice(8)||10),piece]);
     write(base+'/'+file+'-'+quality+'-crop.png',Buffer.from(png.split(',')[1],'base64'))
   }
   if(flag('patches')){
     // Sixteen native-resolution patches on a regular grid. Copy straight
     // from the game buffer so the comparison never depends on CSS scale.
     const png=await within.evaluate(([v,q])=>{
       const p=window.probe;p.run(v,q,12);
       const canvas=document.createElement('canvas'),s=240;canvas.width=canvas.height=4*s;
       const source=p.renderer.domElement,ctx=canvas.getContext('2d',{alpha:false});
       for(let i=0;i<4;i++)for(let j=0;j<4;j++){
         const x=Math.floor(source.width*(i+.5)/4-s/2),y=Math.floor(source.height*(j+.5)/4-s/2);
         ctx.drawImage(source,x,y,s,s,i*s,j*s,s,s)
       }
       return canvas.toDataURL()
     },[view,quality]);
     write(base+'/'+view+'-'+quality+'-patches.png',Buffer.from(png.split(',')[1],'base64'))
   }
   const reps=flag('brief')?1:3,n=flag('places')?15:flag('route')?18:quality==='7680'?7:15;
   const times=[];
   for(let k=0;k<reps;k++)times.push(await run(n));
   const result=times.slice().sort((a,b)=>a.ms-b.ms)[Math.floor(times.length/2)];
   const row={view,quality,...result,runs:times.map(r=>r.ms)};
   rows.push(row);console.log(view,quality,result.width+'x'+result.height,result.ms+'ms',result.calls+' draws',Math.round(result.triangles/1000)+'k tris',row.runs.join('/'))
 }
 write(base+'/report.json',JSON.stringify(rows,null,1)+'\n');
 assert.deepEqual(errors,[]);
 }
}finally{await browser.close()}
