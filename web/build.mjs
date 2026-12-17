import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {predict} from './src/height-codec.js';
import {credits} from './credits.mjs';
import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const output='./public', media=output+'/media';
for(const folder of [media,output+'/references',output+'/views',output+'/benchmark'])fs.mkdirSync(folder,{recursive:true});
const read=f=>fs.readFileSync(f,'utf8');
const write=(n,s)=>fs.writeFileSync(output+'/'+n,s);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
const embed=(n,bytes,ext)=>{
  const f=n+'-'+hash(bytes)+'.'+ext;
  if(!fs.existsSync(media+'/'+f))fs.writeFileSync(media+'/'+f,bytes);
  return '/media/'+f;
};
const quick=process.argv.includes('--quick')&&fs.existsSync('maps.json');
const {lite,full}=quick?JSON.parse(read('maps.json')):{lite:{},full:{}};
let total=quick?Object.values(lite).reduce((n,url)=>n+fs.statSync(output+url).size,0):0;
if(!quick)for(const f of fs.readdirSync('assets')){
 // An atlas that carries an outline in its alpha channel ships as it is.
 if(/\.webp$/.test(f)){const n=path.parse(f).name,source=fs.readFileSync('assets/'+f);lite[n]=embed(n,source,'webp');total+=source.length;continue}
 if(!/\.jpg$/.test(f))continue;
 const n=path.parse(f).name,file='assets/'+f,source=fs.readFileSync(file);
 const hiRes=n==='boss'||n==='rim';
 const url=hiRes?embed(n,execFileSync('cwebp',['-quiet','-m','4','-resize',n==='boss'?'3360':'0',n==='rim'?'4096':'0','-q','96',file,'-o','-'],{maxBuffer:16000000}),'webp'):embed(n,source,'jpg');
 if(source.length<280000||n==='skylight'){lite[n]=url;total+=source.length;continue}
 const info=execFileSync('sips',['-g','pixelWidth','-g','pixelHeight',file],{encoding:'utf8'});
 const w=+info.match(/pixelWidth: (\d+)/)[1],h=+info.match(/pixelHeight: (\d+)/)[1];
 const size=Math.min(Math.max(w,h),n==='faces'?3072:n==='amber'?2560:n==='sky'?1600:['carved','spoke04','spoke05','boss','rim','surya','door','props','propsform','propsarm','trade','tradeform','tradearm','teak','teakform'].includes(n)?1536:800);
 const preview=execFileSync('cwebp',['-quiet','-m','3','-resize',w>=h?String(size):'0',w>=h?'0':String(size),'-q','85',file,'-o','-'],{maxBuffer:4000000});
 if(preview.length<.82*source.length){full[n]=url;lite[n]=embed(n,preview,'webp');total+=preview.length}
 else{lite[n]=url;total+=source.length}
}
if(!quick)fs.writeFileSync('maps.json',JSON.stringify({lite,full}));
const heights=fs.readFileSync('src/field.bin'),fields=JSON.parse(read('src/field.json'));
const packed=gzipSync(predict(heights,fields),{level:8});
if(!heights.equals(predict(gunzipSync(packed),fields,true)))throw Error('Relief round trip failed');
console.log('Verified all',heights.length,'relief samples in',packed.length,'bytes');
const relief={name:'relief',setup(b){
 b.onLoad({filter:/[/\\]field\.bin$/},()=>({contents:packed,loader:'binary'}));
}};
const code=(await build({plugins:[relief],define:{PACKED_RELIEF:'true'},loader:{'.bin':'binary','.wasm':'binary'},entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,legalComments:'none',write:false,target:'es2020'})).outputFiles[0].text;
const js=embed('landfall','/* '+read('THREE-LICENSE.txt')+'\n'+read('FFLATE-LICENSE.txt')+' */\nwindow.SCENE_TEXTURES='+JSON.stringify(lite)+';window.ORIGINAL_TEXTURES='+JSON.stringify(full)+';'+code,'js');
const views=['Landfall','Deck','Ship','Fleet','Temple','Court','Wheel','Paving','Spoke','Rim','Horses','Surya','Gate','Doorway','Lanterns','Wishes'];
const active=new Set([js,...Object.values(lite),...Object.values(full)]);
// These render pairs load only when the player visits the separate report.
const template=read('benchmark-template.html');
for(const inline of [false,true]){
 const report=JSON.parse(read('benchmark/measurements.json'));
 report.sailing=JSON.parse(read('benchmark/sailing.json'));
 report.native=JSON.parse(read('benchmark/native.json'));
 report.wide=JSON.parse(read('benchmark/wide.json'));
 if(fs.existsSync('benchmark/panel.json')){
   const panel=JSON.parse(read('benchmark/panel.json'));
   if(panel.version===js)report.panel=panel
 }
 const portrait=fs.readFileSync('benchmark/harbour-cast.webp');
 if(inline)report.portrait='data:image/webp;base64,'+portrait.toString('base64');
 else active.add(report.portrait=embed('harbourcast',portrait,'webp'));
 report.paired=JSON.parse(read('benchmark/paired.json'));
 report.currentTiming=report.sailing.version===js&&report.wide.version===js;
 if(!inline&&!report.currentTiming)console.warn('Timing samples refer to a different game build. Rerun the public sailing and ultrawide tests.');
 for(const [view,row] of Object.entries(report.scenes)){
   if(!/^[a-z]+$/.test(view))throw Error('Bad benchmark key');
   for(const side of ['before','after']){
      const data=fs.readFileSync('benchmark/'+side+view+'.webp');
      if(inline)row[side].image='data:image/webp;base64,'+data.toString('base64');
      else active.add(row[side].image=embed(side+view,data,'webp'));
   }
 }
 const html=template.replace('/* BENCHMARK */',()=>JSON.stringify(report).replaceAll('<','\\u003c'));
 if(inline)fs.writeFileSync('Konark-benchmark.html',html);
 else write('benchmark/index.html',html);
}
for(const f of fs.readdirSync(media))if(/^[a-z0-9]+-[a-f0-9]{12}\.(js|jpg|webp)$/.test(f)&&!active.has('/media/'+f))fs.unlinkSync(media+'/'+f);
const sourceViews='renders/';
const prepare=process.argv.includes('--prepare');
if(!quick&&!prepare)for(const name of views){
 const f=name+'.jpg';
 fs.copyFileSync(sourceViews+f,output+'/views/'+f);
}
const links=views.map(name=>'<a href="/views/'+name+'.jpg" target="_blank" rel="noopener">'+name+'</a>').join(' · ');
if(!quick&&!prepare)execFileSync('sips',['-Z','1460','-s','formatOptions','88',sourceViews+'Landfall.jpg','--out',output+'/preview.jpg']);
// The maps are asked for the way the scene will ask for them, so that each is
// fetched once. They and the game's script are asked for as early as the page
// can, but only where the game will run. On a phone the page that opens is
// only a shell around the game (see src/page.html) and asks for none of them.
// A file that two pages ask for at once is shared through the browser's cache,
// and when the cache finds it too large to keep (6.25 MiB in a private tab of
// Chrome, less than the script) the page that was waiting gets nothing.
// cache.mjs holds the page to this.
const early='<script>window.konarkShell||'+JSON.stringify([js,...Object.values(lite)])+'.forEach(function(u,i){var l=document.createElement("link");l.rel="preload";l.as=i?"image":"script";if(i)l.crossOrigin="anonymous";l.href=u;document.head.appendChild(l)})</script>';
// What each of those weighs on the wire, for the share shown while they arrive.
const weights=Object.fromEntries([[js,gzipSync(fs.readFileSync(output+js),{level:6}).length],...Object.values(lite).map(u=>[u,fs.statSync(output+u).size])]);
// The page starts its own script, and asks again for one that does not
// arrive: a phone's connection drops more often than a desk's. Each further
// request has an address of its own, so that it shares nothing with the one
// that failed.
const start='<script>window.konarkShell||function fetchGame(n){var s=document.createElement("script");s.src="'+js+'"+(n?"?again="+n+"-"+Date.now().toString(36):"");s.onerror=function(){s.remove();if(n<3)return setTimeout(fetchGame,700*(n+1),n+1);var l=document.getElementById("load");if(l){l.dataset.stage="lost";l.querySelector("span").textContent="The game did not arrive. Reload to try again.";document.getElementById("arrived").textContent=""}};document.body.appendChild(s)}(0)</script>';
write('index.html',credits(read('src/page.html')).replace('url(/preview.jpg)',prepare?'none':'url(/preview.jpg)').replace('</head>',early+'</head>').replace('/*SIZES*/{}',JSON.stringify(weights)).replace('<!-- APP -->',start).replace('<!-- VIEWS -->',links));
write('references/index.html',read('src/index-template.html').replace("const photos=[","const photos="+JSON.stringify(["24 Chariot Wheels, illustrative intricate carving in one at the Konarka Sun Temple.jpg","Closeup of the center of a stone wheel - Konark Sun Temple, Orissa, India.jpg","Konark Sun Temple Statue of Sun God.jpg","Main doorway of Sun Temple, Konark.jpg"]).slice(0,-1)+",").replaceAll('href="Konark.html"','href="/"'));
write('_headers',`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/media/*
  Cache-Control: public, max-age=31536000, immutable
/views/*
  Cache-Control: public, max-age=0, must-revalidate
`);
write('_redirects','/Konark.html / 301\n/Photo-index.html /references/ 301\n');
// Kept on a home screen, the game opens without the browser around it and on its side.
write('app.webmanifest',JSON.stringify({name:'Konark · The first sign of home',short_name:'Konark',description:'Sail home to the Sun Temple of Konark around 1280 CE.',
 start_url:'/#play',scope:'/',display:'fullscreen',display_override:['fullscreen','standalone'],orientation:'landscape',background_color:'#12252b',theme_color:'#12252b',
 icons:[192,512].flatMap(size=>['any','maskable'].map(purpose=>({src:'/icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose})))}));
for(const size of [180,192,512])fs.copyFileSync('icons/icon-'+size+'.png',output+'/icon-'+size+'.png');
const deployed=fs.readdirSync(output,{recursive:true}).filter(f=>fs.statSync(output+'/'+f).isFile());
for(const name of deployed){
 if(!/^(media\/[a-z0-9]+-[a-f0-9]+\.(jpg|webp|js)|views\/[A-Za-z]+\.jpg|preview\.jpg|index\.html|references\/index\.html|benchmark\/index\.html|_headers|_redirects|app\.webmanifest|icon-(180|192|512)\.png)$/.test(name))throw Error('Unexpected public file '+name);
 if(fs.statSync(output+'/'+name).size>25*1024*1024)throw Error('Oversized asset '+name)
}
console.log('Built',deployed.length,'files, initial textures',(total/1e6).toFixed(2),'MB, original upgrades',Object.keys(full).length);
