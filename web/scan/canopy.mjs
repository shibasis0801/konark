// Photograph the scanned trees from three sides for the distant tree line.
//   node scan/canopy.mjs [review/flora]
// Loads the Poly Haven glTF files in headless Chrome and writes colour,
// normal and depth views to <folder>/bake. scan/canopy.py packs them.
// The coast draws each distant tree as three crossed cards. Card j shows
// the tree as seen square on to that card, so the outline holds from any
// side and the stored normals take the sun of any hour.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'review/flora'),out=root+'/bake';
mkdirSync(out,{recursive:true});
const page_js=`
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const CELL=768,SUPER=3;
const renderer=new T.WebGLRenderer({antialias:false,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
renderer.setSize(CELL*SUPER,CELL*SUPER,false);renderer.setClearColor(0,0);
const small=document.createElement('canvas');small.width=small.height=CELL;
const pen=small.getContext('2d');
const texture=url=>new Promise((done,fail)=>new T.TextureLoader().load(url,t=>{t.flipY=false;done(t)},undefined,fail));
window.bake=async(name,trunk)=>{
  const gltf=await new GLTFLoader().loadAsync('/tree/'+name+'/'+name+'_1k.gltf');
  const cut=await texture('/tree/'+name+'/textures/'+name+'_leaves_alpha_1k.png');
  const scene=new T.Scene();scene.add(gltf.scene);
  const parts=[];
  gltf.scene.traverse(o=>{if(o.isMesh)parts.push(o)});
  for(const o of parts){
    const leaf=/leaves/.test(o.material.name),bark=o.material.name===name;
    o.visible=trunk||!bark;
    o.userData.looks={
      colour:new T.MeshBasicMaterial({map:o.material.map,alphaMap:leaf?cut:null,alphaTest:leaf?.5:0,side:T.DoubleSide}),
      shape:new T.ShaderMaterial({side:T.DoubleSide,uniforms:{cut:{value:leaf?cut:null},leaf:{value:leaf?1:0},deep:{value:0},span:{value:new T.Vector2(0,1)}},
        vertexShader:'varying vec3 n;varying vec2 st;varying float far;void main(){n=normalize(normalMatrix*normal);st=uv;vec4 p=modelViewMatrix*vec4(position,1.);far=-p.z;gl_Position=projectionMatrix*p;}',
        fragmentShader:'uniform sampler2D cut;uniform float leaf,deep;uniform vec2 span;varying vec3 n;varying vec2 st;varying float far;void main(){if(leaf>.5&&texture2D(cut,st).g<.5)discard;vec3 m=normalize(n);if(!gl_FrontFacing)m=-m;gl_FragColor=deep>.5?vec4(vec3((far-span.x)/(span.y-span.x)),1.):vec4(m*.5+.5,1.);}'})
    }
  }
  const box=new T.Box3();
  for(const o of parts)if(o.visible)box.expandByObject(o);
  // Frame every view alike: the trunk stands on the bottom edge and the
  // widest reach of any branch from the trunk's axis fits the width. The
  // cell is square whatever the tree's proportions, to use every texel.
  const reach=Math.max(-box.min.x,box.max.x,-box.min.z,box.max.z)*1.02,tall=(box.max.y-box.min.y)*1.02,half=Math.max(reach,tall);
  const camera=new T.OrthographicCamera(-reach,reach,box.min.y+tall,box.min.y,.1,4*half+10);
  const shots=[];
  for(let j=0;j<3;j++){
    // Card j lies along (cos a, 0, sin a). Its face looks along (-sin a, 0, cos a).
    const a=Math.PI*j/3;
    camera.position.set(-Math.sin(a)*(2*half+2),0,Math.cos(a)*(2*half+2));camera.lookAt(0,0,0);camera.position.y=0;
    camera.rotation.set(0,-a,0);camera.updateMatrixWorld();
    for(const pass of ['colour','normal','depth']){
      for(const o of parts){
        o.material=o.userData.looks[pass==='colour'?'colour':'shape'];
        if(pass!=='colour'){o.material.uniforms.deep.value=pass==='depth'?1:0;o.material.uniforms.span.value.set(2,4*half+2)}
      }
      renderer.render(scene,camera);
      pen.clearRect(0,0,CELL,CELL);pen.imageSmoothingQuality='high';pen.drawImage(renderer.domElement,0,0,CELL,CELL);
      shots.push([pass,j,small.toDataURL('image/png')])
    }
  }
  scene.remove(gltf.scene);
  return {shots,wide:2*reach,tall}
};
window.ready=true;
`;
const code=(await build({stdin:{contents:page_js,resolveDir:resolve('.')},bundle:true,format:'iife',write:false,target:'es2020'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,args:['--use-angle=metal','--enable-gpu'],channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:800,height:800}});
 page.on('pageerror',e=>console.log('PAGE ERROR',e.message.slice(0,500)));
 const host='https://bake.invalid';
 await page.route(host+'/**',route=>{
   const file=decodeURIComponent(new URL(route.request().url()).pathname);
   if(file==='/')return route.fulfill({body:'<!doctype html><body><script src="/bake.js"></script>',contentType:'text/html'});
   if(file==='/bake.js')return route.fulfill({body:code,contentType:'application/javascript'});
   const path=resolve(root,file.replace(/^\/tree\//,''));
   if(!file.startsWith('/tree/')||!path.startsWith(root+'/'))return route.abort();
   return route.fulfill({path})
 });
 await page.goto(host+'/');
 await page.waitForFunction(()=>window.ready,null,{timeout:30000});
 const report={};
 // [cell name, model, with its trunk]
 for(const [cell,name,trunk] of [['spread','island_tree_02',true],['tall','island_tree_01',true],['bush','island_tree_02',false]]){
   const {shots,...frame}=await page.evaluate(([n,t])=>window.bake(n,t),[name,trunk]);
   for(const [pass,j,png] of shots)write(`${out}/${cell}-${j}-${pass}.png`,Buffer.from(png.split(',')[1],'base64'));
   report[cell]=frame;console.log(cell,name,frame.wide.toFixed(2),'m wide,',frame.tall.toFixed(2),'m tall')
 }
 write(out+'/frames.json',JSON.stringify(report))
}finally{await browser.close()}
