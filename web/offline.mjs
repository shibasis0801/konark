import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const read=p=>fs.readFileSync(p,'utf-8');
const {lite,full}=JSON.parse(read('maps.json'));
const src=read('public/index.html');
const jsPath=src.match(/<script src="(\/media\/landfall-[\da-f]+\.js)" defer><\/script>/)[1];
const inline=p=>'data:image/'+(p.endsWith('.jpg')?'jpeg':'webp')+';base64,'+fs.readFileSync('public'+p).toString('base64');
const images=Object.fromEntries(Object.entries({...lite,...full}).map(([k,p])=>[k,inline(p)]));
const local=s=>s.replaceAll('href="/references/"','href="./Photo-index.html"').replaceAll('href="/views/','href="./renders/');
const code=local(read('public'+jsPath)).replace(/window\.SCENE_TEXTURES=\{[^;]+;window\.ORIGINAL_TEXTURES=\{[^;]+;/,()=>
    'window.SCENE_TEXTURES='+JSON.stringify(images)+';window.ORIGINAL_TEXTURES={};');
if(!code.includes('window.ORIGINAL_TEXTURES={};')) throw new Error('Map replacement failed');
const out=local(src).replace(/<link rel="preload" as="image" href="[^"]+">/g,'')
 .replace('url(/preview.jpg)',()=> 'url('+inline('/preview.jpg')+')')
 .replace(/<script src="[^"]+" defer><\/script>/,()=>'<script>'+code.replaceAll('</script','<\\/script')+'</script>');
fs.writeFileSync('Konark.html',out);
fs.writeFileSync('Photo-index.html',read('public/references/index.html').replaceAll('href="/"','href="./Konark.html"'));
console.log('Offline scene', (fs.statSync('Konark.html').size/1e6).toFixed(1),'MB');

