// Create the offline credit roll from the asset ledger, photo notes and actual bundled notices.
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const link=(name,url)=>'<a href="'+escape(url)+'" rel="noopener noreferrer" target="_blank">'+escape(name)+'</a>';
const h=name=>'<h3>'+name+'</h3>',p=s=>'<p>'+s+'</p>';
const item=(a,b)=>'<div class="sourcePair"><div>'+a+'</div><div>'+b+'</div></div>';
const songs=[
 ['Conch, middle','pbimal',570665],['Conch, ending','pbimal',570666],
 ['Indian Temple Bell.WAV','ganiket',466652],['Bells at a Hindu temple 1','barryshamir',876447],
 ['R28-03-Large Wood Ship Creaking.wav','craigsmith',483355],['Gentle small waves lapping on shore.wav','Alex_hears_things',352356]
];
const tabs=['Konark','World','Cast & sound','History','Tools'];
export function credits(html){
 const {photos,ph}=JSON.parse(read('src/sources.json'));
 if(new Set(ph.map(row=>row[0])).size!==ph.length||ph.some(row=>!row[2]||![0,1,2].includes(row[3])))throw Error('Missing or duplicated Poly Haven credit');
 const notes=Array.from(html.split('<summary>Sources and credits</summary>')[1].matchAll(/<li>(.+?)<\/li>/g),m=>m[1]);
 if(notes.length<16||!notes[9].includes('Gagnon')||!notes[15].includes('MakeHuman'))throw Error('Photo credits changed. Check the credit roll.');
 const refs=(a,b)=>notes.slice(a,b).map(p).join('');
 const shot=([a,title,url,license,terms])=>item(link(title.replace(/\.jpg$/i,''),url),escape(a.replace('Unknown author Unknown author','Unknown author'))+' · '+(terms?link(license,terms):license));
 const byType=(type,name)=>h(name)+ph.filter(row=>row[3]===type).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,title,author])=>item(link(title,'https://polyhaven.com/a/'+id),escape(author))).join('');
 const cc0=link('CC0','https://creativecommons.org/publicdomain/zero/1.0/');
 const body=[
 h('The wheel and the carved stone')+p('At Konark, five views of a chariot wheel and three views of a sculpted wall gave us depth as well as colour. We aligned the photographs, filtered points, filled gaps and fitted the surfaces to the reconstructed temple. These two adapted reliefs carry '+link('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/')+'.')+
 photos.slice(0,8).map(shot).join('')+
 h('Temple photography')+p('Each cropped, recoloured or sculpted adaptation retains the licence of its source photograph.')+refs(9,15)+p(notes[8].slice(notes[8].indexOf('MadhuraMarathe')>-1?notes[8].lastIndexOf('<a ',notes[8].indexOf('MadhuraMarathe')):0)),
 h('The coast and the fleet')+p(link('Poly Haven','https://polyhaven.com/license')+' · '+cc0+'. Models were simplified, atlased and dressed for the setting. We resampled the skies and surface maps for the browser. The pier uses selected timbers and the broom contributes its wooden handle.')+
 byType(0,'Sky and light')+byType(1,'Stone, wood and cloth')+byType(2,'Objects and plants'),
 h('People of the harbour')+p(notes[15])+p(link('CMU Graphics Lab Motion Capture Database','https://mocap.cs.cmu.edu/')+' · Walking, working and greeting motions adapted from 07_01, 07_04, 113_21, 18_08, 19_08, 13_14 and 143_25. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.')+
 h('Facial animation')+p('Mika Suominen · '+link('Faceunits 01','https://static.makehumancommunity.org/assets/assetpacks/faceunits01.html')+' and '+link('Visemes 01','https://static.makehumancommunity.org/assets/assetpacks/visemes01.html')+' · '+link('MakeHuman Community, CC0','https://static.makehumancommunity.org/assets/assetpacks.html')+'. We adapted eyelid, brow, cheek and mouth movements to the dressed figures. The conversations are silent.')+
 h('Field recordings')+p('Freesound · '+cc0+'. Excerpts were trimmed, mixed and layered with synthesised wind, footsteps, drums and bell tones. The conch calls fall back to synthesis when decoding is unavailable.')+
 songs.map(([n,a,id])=>item(link(n,'https://freesound.org/people/'+a+'/sounds/'+id+'/'),a)).join(''),
 h('Kalinga · c. 1280 CE')+p('The festival remembers voyages across the Bay of Bengal. The seven ships, their simultaneous homecoming, sail designs, harbour and lost temple spaces are artistic interpretations. The later sailing directions describe a landmark centuries after this story.')+
 h('One tide, two seasons')+
 p('We bring the return voyage and the outward sailing of Kartika into a single tide. Tapoi and her seven brothers come from Odia storytelling. The errands, their reunion and the exchange at the potter’s house are new to the game.')+
 p(link('Tapoi and Khudurukuni Osha','https://magazines.odisha.gov.in/orissareview/2020/Feb_Mar/engpdf/44-48.pdf#page=4')+' · Odisha Review. '+link('Khalkattapatna excavations','https://doi.org/10.18520/CS/V109/I2/372-377')+' · Current Science. The brick landing and imported ceramics informed the quay. The temple and port are much closer here.')+
 p(link('Boat depictions at Konark','https://www.aima-underwater.org.au/app/download/files/get/ajma42.pdf#page=47')+' · Tripati and colleagues. We took the standing and seated boatmen from the reliefs. The hull profiles, sails and oar strokes are interpretations.')+
 h('Boats and architectural references')+photos.slice(8).map(shot).join('')+
 item(link('Lion over elephant, Konark, 1890','https://commons.wikimedia.org/wiki/File:Statue_of_a_lion_rearing_over_an_elephant,_near_the_simhadvara,_Surya_Tempel_or_Black_Pagoda,_Konark_-_Orissa_1890.jpg'),'Unknown photographer · Public domain')+
 item(link('Aruna Stambha at Puri, 1892','https://commons.wikimedia.org/wiki/File:The_Black_Pillar_or_Aruna_Stambha_of_Konark_Sun_Temple_in_front_of_the_Jagganath_Temple_at_Puri,_1892_photo.jpg'),'William Henry Cornish · Public domain')+
 p('The two photographs guided the new sculptures. The placement, dimensions and fine ornament are inferred. '+link('Surya images','https://magazines.odisha.gov.in/orissareview/2011/Dec/engpdf/december.pdf#page=35')+' · Odisha Review. '+link('Precinct plan, figure 2','https://bharatskills.gov.in/pdf/E_Books/CTS/31/English/TT/AD%20-%201st%20Year%20-%20TT%20%282022%29.pdf#page=197')+' · Bharat Skills. The kitchen and well are imagined from the plan.')+
 p(link('Jar, 13th century, Vietnam','https://www.metmuseum.org/art/collection/search/75915')+' · The Metropolitan Museum of Art, Open Access. A reference for the silhouette and ornament of the trade ceramics.')+
 h('Plans, accounts and research')+refs(0,9)+
 p(link('Temple interiors and floor plan','https://granthaalayahpublication.org/Arts-Journal/ShodhKosh/article/download/2211/1995/17548#page=8')+' · ShodhKosh. The relief panels have been placed in the hall for the reconstruction. Interior stone types, surface finishes and joints are approximations.')+
 p(link('Surya at Konark','https://www.rd.odisha.gov.in/en/odisha-tourism/important-tourist-pointskonark')+' · Government of Odisha. '+link('Bali Jatra and Boita Bandana','https://odishatourism.gov.in/en/bali-jatra')+' · Odisha Tourism.'),
 h('Building the voyage')+p(link('Three.js r180','https://github.com/mrdoob/three.js/tree/r180')+' · WebGL, OrbitControls, Water and the water normal map. '+link('fflate','https://github.com/101arrowz/fflate/tree/v0.8.2')+' · Arjun Barrett, relief decompression.')+
 h('Art and sound production')+
 p(link('Depth Anything V2 Small','https://huggingface.co/onnx-community/depth-anything-v2-small')+' · Depth Anything team and ONNX Community. Single photographs supplied estimated relief for some carvings. The wheel rim and wall also use the multi-view studies credited under Konark.')+
 p([['OpenCV','https://opencv.org/'],['ONNX Runtime','https://onnxruntime.ai/'],['NumPy','https://numpy.org/'],['SciPy','https://scipy.org/'],['Pillow','https://python-pillow.org/'],['scikit-image','https://scikit-image.org/'],['fast-simplification','https://github.com/pyvista/fast-simplification'],['meshoptimizer','https://github.com/zeux/meshoptimizer'],['sharp','https://sharp.pixelplumbing.com/'],['FFmpeg','https://ffmpeg.org/'],['esbuild','https://esbuild.github.io/'],['WebP','https://developers.google.com/speed/webp'],['Playwright','https://playwright.dev/']].map(a=>link(...a)).join(' · '))+
 ['THREE','FFLATE'].map(n=>h((n==='THREE'?'Three.js':'fflate')+' · MIT')+'<pre>'+escape(read(n+'-LICENSE.txt'))+'</pre>').join('')
 ];
 const nav=tabs.map((t,i)=>'<button aria-pressed="'+(!i)+'" aria-controls="roll'+i+'">'+t+'</button>').join('');
 const panels=body.map((b,i)=>'<section id="roll'+i+'" aria-label="'+tabs[i]+'" '+(i?'hidden':'')+'>'+b+'</section>').join('');
 // Fail the build when a source appears in the field notes without a matching credit.
 for(const [,url] of html.matchAll(/href="(https?:[^"]+)"/g)){
   if(!panels.includes('href="'+url+'"')&&!['https://threejs.org/','https://polyhaven.com/'].includes(url))throw Error('Credit the new source '+url);
 }
 return html.replace('<!-- CREDIT NAV -->',()=>nav).replace('<!-- CREDIT ROLL -->',()=>panels);
}
