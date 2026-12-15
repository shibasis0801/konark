// Opens the built site over real HTTP, with the cache headers the site sends
// (public/_headers) and compressed files sent without their length, as the
// host sends them. The other checks answer the browser's requests from disk,
// which goes round the browser's cache. This one goes through it.
//
// The site is opened at a desk and as a phone with a private profile, whose
// cache is small and held in memory, and as a phone with an ordinary profile,
// whose cache is on disk. Each time the game must start, no request may fail,
// and no file may be asked for twice. Two pages that ask for one file at once
// share it through the cache, and when the cache finds the file too large to
// keep, the page that was waiting gets nothing. On a phone the page that opens
// is a shell around the game's own page, so it must ask for none of the game's
// files (see build.mjs).
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {chromium,devices} from 'playwright-core';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const dir=path.resolve('public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const packed=new Map();
const server=http.createServer((req,res)=>{
 let file=decodeURIComponent(new URL(req.url,'http://x').pathname);
 if(file.endsWith('/'))file+='index.html';
 const at=path.join(dir,file);
 if(!at.startsWith(dir+path.sep)||!fs.existsSync(at)||fs.statSync(at).isDirectory()){res.writeHead(404);return res.end('Missing')}
 const stat=fs.statSync(at),tag='"'+stat.size+'-'+Math.round(stat.mtimeMs)+'"',kind=path.extname(at);
 const head={'Content-Type':types[kind]||'application/octet-stream',ETag:tag,'Cache-Control':file.startsWith('/media/')?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate'};
 if(req.headers['if-none-match']===tag){res.writeHead(304,head);return res.end()}
 let body=fs.readFileSync(at);
 if(/^\.(html|js|json|svg)$/.test(kind)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){
   if(!packed.has(at))packed.set(at,gzipSync(body,{level:6}));
   body=packed.get(at);head['Content-Encoding']='gzip';head.Vary='Accept-Encoding'
 }else head['Content-Length']=body.length;
 res.writeHead(200,head);
 // A large file takes a few seconds, as it does over a real connection, so
 // that a second request for it would find the first still arriving.
 let sent=0;
 (function more(){
   if(res.destroyed)return;
   const next=Math.min(body.length,sent+53000);
   res.write(body.subarray(sent,next));sent=next;
   sent<body.length?setTimeout(more,body.length>2e6?20:0):res.end()
 })()
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
const script='/media/'+fs.readdirSync(dir+'/media').find(name=>/^landfall-[\da-f]+\.js$/.test(name));
const launch={headless:true,channel:'chrome',args:['--use-angle=metal','--enable-gpu']};
const shapes={desk:{viewport:{width:1280,height:720}},phone:devices['Pixel 7']};

async function arrive(shape,profile){
 const name=shape+', '+profile+' profile';
 let browser=null,home=null,context;
 if(profile==='private'){browser=await chromium.launch(launch);context=await browser.newContext(shapes[shape])}
 else{home=fs.mkdtempSync(path.join(os.tmpdir(),'konark-cache-'));context=await chromium.launchPersistentContext(home,{...launch,...shapes[shape]})}
 try{
   const page=context.pages()[0]||await context.newPage(),asked={},shell=[],failed=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('requestfailed',r=>failed.push(new URL(r.url()).pathname+' '+(r.failure()?.errorText||'')));
   page.on('request',r=>{
     const file=new URL(r.url()).pathname;
     if(!file.startsWith('/media/'))return;
     asked[file]=(asked[file]||0)+1;
     try{if(r.frame()===page.mainFrame())shell.push(file)}catch{}
   });
   await page.goto(origin+'/#play',{waitUntil:'domcontentloaded',timeout:45000});
   let began=false;
   for(const end=Date.now()+45000;!began&&Date.now()<end;){
     const seen=await Promise.all(page.frames().map(f=>f.evaluate(()=>{const b=document.getElementById('begin');return !!(b&&b.offsetParent)}).catch(()=>false)));
     began=seen.includes(true);
     if(!began)await page.waitForTimeout(200)
   }
   assert.deepEqual(failed,[],name+': a request failed');
   assert.ok(began,name+': the game never started');
   assert.deepEqual(errors,[],name+': the page complained');
   assert.deepEqual(Object.entries(asked).filter(([,times])=>times>1),[],name+': a file was asked for more than once');
   assert.equal(asked[script],1,name+': the script was not asked for exactly once');
   if(shape==='phone')assert.deepEqual(shell,[],name+': the page that only holds the game asked for the game’s files');
   else assert.ok(shell.includes(script),name+': at a desk the page runs the game itself');
   console.log(name+': the game started, '+Object.keys(asked).length+' files each asked for once')
 }finally{
   await context.close();
   if(browser)await browser.close();
   if(home)fs.rmSync(home,{recursive:true,force:true})
 }
}
try{
 const wire=gzipSync(fs.readFileSync(dir+script),{level:6}).length;
 console.log('The script is '+(wire/2**20).toFixed(2)+' MiB on the wire. A private tab of Chrome keeps no file over 6.25 MiB.');
 await arrive('desk','private');
 await arrive('phone','private');
 await arrive('phone','ordinary')
}finally{server.close()}
console.log('Cache checks passed');
