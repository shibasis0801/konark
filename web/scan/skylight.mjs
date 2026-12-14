// Re-render the static geometry from an equal-area hemisphere and store
// visibility plus the first two horizontal moments on a nonuniform 3D grid.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

async function integrate(T,materials,temple,landscape,harbour,strand,assets){
 const r=new T.WebGLRenderer({powerPreference:'high-performance',antialias:false});
 if(!r.extensions.has('EXT_color_buffer_float'))throw Error('Requires half float render targets');
 const m=await materials(r,{}),clock={value:0};
 for(const key of assets)m.tex[key]=new T.Texture();
 const world=new T.Scene();
 temple(world,m);landscape(world,m,clock);strand(world,m,clock);
 harbour(new T.Scene(),world,[new T.Group()],m,clock,new T.PerspectiveCamera());
 world.traverse(o=>{
   if(o.isLOD)o.visible=false;
   // Exclude walkers, skinned actors, isolated billboards, wind and animated fire.
   if(o.isMesh&&(!o.castShadow||o.isInstancedMesh&&!o.frustumCulled||o.material.isShaderMaterial||
       (o.material.map===m.tex.linen&&!o.userData.awning)||o.geometry.getAttribute('gait')))o.visible=false
 });
 world.updateMatrixWorld(true);
 world.matrixWorldAutoUpdate=false;
 const cam=new T.OrthographicCamera(-124,124,124,-124,.25,332);
 const center=new T.Vector3(12,19,22);
 const mm=new T.Matrix4(),dir=new T.Vector3(),N=64;
 const w=2560,h=1920;
 const depth=new T.WebGLRenderTarget(2048,2048,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 world.overrideMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 const film=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const out=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
 const readout=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
   uniforms:{ray:{value:dir},vp:{value:mm},previous:{value:depth.texture},stepSize:{value:1/N}},
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
    #include <packing>
    uniform mat4 vp;
    uniform vec3 ray;
    uniform float stepSize;
    uniform sampler2D previous;
    void main(){
      vec2 cell=floor(gl_FragCoord.xy/320.);
      float level=cell.x+cell.y*8.;
      float top=max(level-32.,0.);
      vec2 xz=vec2(-68.,-58.)+mod(gl_FragCoord.xy,320.)*.5;
      vec3 p=vec3(xz.x,2.+level*.375+.244*top*top,xz.y);
      vec3 q=(vp*vec4(p,1.)).xyz*.5+.5;
      float distance=unpackRGBAToDepth(texture2D(previous,q.xy));
      float vis=step(q.z-.00035,distance);
      vec3 moment=vec3(1.,1.+.85*ray.x,1.+.85*ray.z);
      gl_FragColor=vec4(moment*(stepSize*vis),1.);
    }`
 }));
 readout.add(quad);
 r.autoClear=false;r.setClearColor(0,0);r.setRenderTarget(film);r.clear();r.setClearColor(0xffffff,1);
 for(let i=0;i<N;i++){
   const y=(i+.5)/N,t=i*2.39996322972865,q=Math.sqrt(1-y*y);
   dir.set(q*Math.cos(t),y,q*Math.sin(t));
   cam.position.copy(center).addScaledVector(dir,166);cam.lookAt(center);cam.updateMatrixWorld();
   mm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   r.setRenderTarget(depth);r.clear();r.render(world,cam);
   if(i===0)console.log('Shadow triangles',r.info.render.triangles);
   r.setRenderTarget(film);r.render(readout,flat);
   if((i+1)%8===0)await new Promise(resolve=>requestAnimationFrame(resolve))
 }
 quad.material=new T.MeshBasicMaterial({map:film.texture,depthTest:false,depthWrite:false});
 r.setRenderTarget(out);r.render(readout,flat);
 const raw=new Uint8Array(w*h*4);
 r.readRenderTargetPixels(out,0,0,w,h,raw);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 // Each row is stored in increasing z. Upload uses flipY=false.
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(raw.buffer),w,h),0,0);
 const probe=(x,l,z)=>raw[4*(Math.floor(2*(x+68))+320*(l%8)+w*(Math.floor(2*(z+58))+320*Math.floor(l/8)))];
 console.log('Sky at gate, outside, sanctum, roof',probe(12,10,56),probe(12,10,69),probe(12,11,0),probe(12,47,12));
 if(!(probe(12,10,56)<100&&probe(12,10,69)>126&&probe(12,11,0)<25&&probe(12,47,12)>235))throw Error('Visibility checks failed');
 r.dispose();
 return canvas.toDataURL('image/jpeg',.962)
}
const browser=await chromium.launch({headless:true,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:['--enable-gpu'],...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error')errors.push(m.text().slice(0,1024))});
 const src=`
 import * as T from 'three';
 import {materials} from './geometry.js';
 import {temple} from './temple.js';
 import {landscape} from './coast.js';
 import {harbour} from './harbour.js';
 import {strand} from './strand.js';
 const integrate=${integrate.toString()};
 window.compute=keys=>integrate(T,materials,temple,landscape,harbour,strand,keys);`;
 const pack=await build({loader:{'.bin':'binary'},stdin:{contents:src,resolveDir:path.resolve('src')},bundle:true,format:'iife',target:'es2020',write:false});
 await page.addScriptTag({content:pack.outputFiles[0].text});
 const data=await page.evaluate(keys=>window.compute(keys),fs.readdirSync('assets').map(file=>file.split('.')[0]));
 assert.deepEqual(errors,[]);
 fs.writeFileSync('assets/skylight.jpg',Buffer.from(data.split(',')[1],'base64'))
}finally{await browser.close()}
