import * as T from 'three';
import {v,clamp} from './geometry.js';
import {ports} from './fleet.js';

const by=id=>document.getElementById(id);
const commons=file=>'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replaceAll(' ','_'));
const study='https://www.wisdomlib.org/history/book/orissa-and-her-remains-district-puri/d/doc1883038.html';
const asi='https://asi.nic.in/pages/WorldHeritageKonarak',unesco='https://whc.unesco.org/en/list/246/';
const plate='https://ignca.gov.in/Asi_data/8428.pdf#page=';
const path='https://sansad.in/getFile/loksabhaquestions/annex/184/AU1004_XBSQk4.pdf?source=pqals#page=3';
const trade='https://drs.nio.res.in/drs/bitstream/2264/33/1/Curr_Sci_90_864.pdf';
const references={
  door:['Main doorway of Sun Temple, Konark.jpg','Pratishkhedekar · CC BY-SA 4.0'],
  surya:['Konark Sun Temple Statue of Sun God.jpg','Jayantanth · edited by Ivanhoe · CC BY 3.0'],
  rim:['24 Chariot Wheels, illustrative intricate carving in one at the Konarka Sun Temple.jpg','Andrew Moore · CC BY-SA 2.0'],boss:['Closeup of the center of a stone wheel - Konark Sun Temple, Orissa, India.jpg','Subhrajyoti07 · CC BY-SA 4.0'],
  carved:['Chariot wheel, Konârak 07.jpg'],spoke04:['Chariot wheel, Konârak 04.jpg'],spoke05:['Chariot wheel, Konârak 05.jpg'],
  axle:['Chariot wheel, Konârak 03.jpg'],elephants:['Sculptures on Sun Temple, Konârak 03.jpg'],
  procession:['Sculptures on Sun Temple, Konârak 02.jpg'],shrine:['Mayadevi Temple, Konârak 03.jpg'],
  wall:['Sun Temple - Konark - Odisha - compositeimage02 DxO.jpg','রবিরশ্মি রায় · CC BY-SA 4.0'],
  gallery:['Sun Temple - Konark - Odisha - detail - compositeimage01.jpg','রবিরশ্মি রায় · CC BY-SA 4.0'],
  court:['Dance Floor at Sun Temple, Konark.JPG','MadhuraMarathe · CC BY-SA 3.0'],
  elevation:['Plate I · Elevation','Bishan Swarup · 1910',114],plan:['Plate II · Site plan','Bishan Swarup · 1910',116],
  section:['Plate III · Sections','Bishan Swarup · 1910',118],sun:['Plate XIII · Surya','Bishan Swarup · 1910',138]
};
// Text distinguishes what is recorded about the site from the artist's geometry.
const entries={
  home:['The first sign of home','A sailor could see the tower before the low coast. Later sailing directions use the Black Pagoda as a bearing. Drag to Open sea to see that possibility from a deck.','Historical inference','elevation','https://darwin-online.org.uk/converted/Ancillary/BeagleLibrary/1829_Horsburgh_A784.01.html#:~:text=When%20the%20Black%20Pagoda%20bears','Sailing directions, 1829'],
  wheel:['Chariot wheel','Eight broad spokes alternate with eight slender ones. The model uses a diameter of 9 ft 8 in, about 2.95 m. Another published account gives 9 ft 9 in.','Recorded dimensions','carved',study],
  rim:['The beaded rim','The early account gives an 8 inch rim, about 20.3 cm. Follow the scrolls between the two rows of beads. This version uses a close photograph to reconstruct the carved scrolls around the circumference.','Dimension recorded · relief inferred','rim',study],
  axle:['Axle and hub','The hub is recorded as 22 inches across. The axle is 9 inches across and projects 11 inches. The boss and flared collar follow a close view of a surviving wheel.','Dimension recorded · relief inferred','boss',study],
  spoke:['A medallion in stone','The broad spokes widen to enclose small figures. Two photographs supply alternating motifs. Their positions and the relief depth vary from the originals.','Photographic detail','spoke05',study],
  thin:['A slender spoke','Each of the eight narrow spokes fits between two larger ones. The alternating rhythm is recorded. The individual ridges are modelled by eye.','Photographic reference','carved',study],
  floor:['Paving and joints','The modern main path has khondalite paving. Records describe resetting sunken stones. The medieval joints, stone sizes and colours here are inferred. The grain comes from a rock texture.','Reconstructed paving','court',path,'Conservation record, p. 3'],
  procession:['Elephants at ground level','Look below the wheels for the narrow procession of elephants. The low band gives a sense of scale to the chariot above. Some animals repeat in this reconstruction.','Photographic detail','procession',study],
  platform:['The chariot platform','The sanctuary and assembly hall share a raised base. Horizontal bands of sculpture continue behind the wheels. The panel sequence here is an interpretation.','Photographic detail','wall',study],
  doorway:['The carved doorway','Follow the mouldings upward to where each band turns across the lintel. The surviving portal guided their spacing. Their projection, the wooden leaves, the flowers and the bronze fittings are imagined.','Photograph and reconstruction','door',commons('Main doorway of Sun Temple, Konark.jpg'),'Photographic source'],
  stairs:['Approach to the hall','The steps cut through the carved plinth. Follow the line of the stairs to the projecting entrance of the assembly hall. Individual tread depths are estimated.','Reconstructed stair','section',plate+118,'Section drawing, 1910'],
  sun:['The side shrines','Images of Surya occupied the south, west and north faces. A photograph supplies the relief on each face. The northern Surya rides a reconstructed horse. The roofs follow an early reconstruction.','Estimated relief','surya',study],
  hall:['Jagamohana','The assembly hall survives. Its stepped roof rises in three groups. The model restores the upper ornament and repeats photographed details across the recesses.','Surviving assembly hall','section',asi],
  tower:['Rekha deul','The lost sanctuary rose beside the hall. Its curving sides are reconstructed from published elevations. The model reaches about 68 m above the terrace.','Lost tower · estimated form','elevation',asi],
  crown:['Amalaka and finial','The ribbed circular stone marks the transition from tower to finial. These proportions follow an illustrated reconstruction published in 1910.','Reconstructed crown','elevation',plate+114,'Elevation drawing, 1910'],
  horses:['A team of seven','Seven horses pull the Sun god’s chariot in the sculptural design. The poses, spacing and arrangement of this restored team are estimates.','Recorded motif · inferred poses','plan',unesco],
  dance:['Nata mandira','This detached dance hall stands on the same axis as the temple. Compare the surviving pillars in the photograph with the reconstructed upper storey and roof.','Surviving base · conjectural roof','court',asi],
  gate:['The enclosure','The walled precinct separates the temple from the dunes. The shape of the gate, its roof and the distance to the water are interpreted.','Reconstructed setting','plan',plate+116,'Site plan, 1910'],
  small:['Mayadevi Temple','A smaller temple stands to the west of the main complex. The name Mayadevi is traditional. The surviving ornament informed the model’s panels.','Surviving shrine · restored roof','shrine',asi],
  west:['Vaishnava shrine','Images found here support a Vaishnava identification. The upper works and ornament in this model are interpretive.','Restored shrine','plan',asi],
  wall:['Sculpted masonry','Recesses and projecting bands give these walls their changing shadows. The surfaces reuse photographed carvings. The order of the individual scenes is conjectural.','Photographic detail','gallery',asi],
  vessel:['A returning merchant vessel','The southwest monsoon aided voyages back to India. This fleet brings together imagined journeys, sometimes with several ports of call. Hulls, cargo, crews and rigging are illustrative.','Imagined voyage',null,trade,'Monsoon winds and trade'],
  sail:['Cloth and rigging','The sail curves under the wind. Look for the vertical seams, reinforced hems and control lines. Fabric, colour and rig geometry are imagined for the scene.','Imagined voyage',null,trade,'Monsoon winds and trade']
};
const visits=[
  ['wheel',[23.33,7.63,22.9],[20.4,7.31,16.17],33],
  ['spoke',[21.235,7.435,17.07],[21.05,7.31,16.34],30],
  ['axle',[20.73,7.44,17.42],[20.4,7.31,16.76],31],
  ['rim',[21.884,7.61,17.16],[21.765,7.51,16.273],34],
  ['procession',[21.33,5.542,17.52],[20.76,5.248,16.29],29],
  ['floor',[23.21,5.508,19.73],[22.91,5.055,19.18],49],
  ['stairs',[25,9.21,30.8],[12,8.,20.66],43],
  ['gate',[14.75,6.693,69.62],[11.98,8.498,57.1],43],
  ['doorway',[13.74,10.53,24.19],[12,13.27,16.25],57],
  ['sun',[-16.59,13.23,30.84],[-18,12.94,24.16],43],
  ['horses',[42.28,10.23,20.45],[36.92,7.52,7.21],38],
  ['hall',[38.42,28.74,44.27],[12,21.67,.21],42],
  ['tower',[-55.6,47.55,77.11],[-18,42.1,0],46],
  ['crown',[7.21,73,26.3],[-18,67.14,0],33],
  ['dance',[83.6,15.55,27.54],[60,12,0],43],
  ['small',[-40,13.42,39.2],[-55,13.8,19],46]
];
export function inspector({S,canvas,camera,precinct,ships,m,change,refresh,available}){
 const card=by('study'),button=by('inspect'),sheet=by('survey'),picker=by('visits');
 const circles=sheet.querySelectorAll('circle'),line=sheet.querySelector('line'),outline=sheet.querySelector('polygon');
 const tape=by('tape'),reading=by('reading'),compare=by('compare'),close=by('focusPoint'),photo=by('photo');
 const ray=new T.Raycaster(),matrix=new T.Matrix4();
 let points=[],corners=[],measuring=false,selected=null,reference=null,down=null;
 const project=()=>{
   if(!S.inspecting||!points.length){sheet.setAttribute('hidden','');return}
   sheet.removeAttribute('hidden');
   const screen=point=>{const p=point.clone().project(camera);return [innerWidth*(1+p.x)*.5,innerHeight*(1-p.y)*.5,p.z>=-1&&p.z<=1]};
   const xy=points.map(screen);
   for(let j=0;j<2;j++){
     const p=xy[j];circles[j].style.display=p?.[2]?'':'none';
     if(p){circles[j].setAttribute('cx',p[0]);circles[j].setAttribute('cy',p[1]);line.setAttribute('x'+(j+1),p[0]);line.setAttribute('y'+(j+1),p[1])}
   }
   line.style.display=xy.length===2&&xy.every(p=>p[2])?'':'none';
   const q=corners.map(screen);outline.setAttribute('points',q.every(p=>p[2])?q.map(p=>p[0]+','+p[1]).join(' '):'');
 };
 function show(key,title='',ref=null,extra=''){
   const [name,txt,basis,image,url,label]=entries[key],a=by('cite');
   by('subject').textContent=title||name;by('finding').textContent=extra+txt;
   by('basis').textContent=basis;
   a.href=url;a.textContent=(label||(url===study?'Historical account':url===unesco?'UNESCO':'Archaeological Survey of India'))+' ↗';
   reference=ref||image;compare.hidden=!reference;
   compare.textContent=['plan','sun','section','elevation'].includes(reference)?'Plate':'Photo';
   close.disabled=!selected;
   project();
 }
 function reset(view=S.view){
   selected=null;corners=[];points=[];picker.value='';
   measuring=false;tape.setAttribute('aria-pressed','false');reading.textContent='Pick a surface to inspect it.';
   let k=({temple:'tower',court:'floor',wheel:'wheel',deck:'vessel',escort:'vessel',aerial:'gate'})[view]||'home';
   show(k);
 }
 function toggle(on){
   if(S.game||S.busy)return;
   if(!on){enabled=false;lens.setAttribute('aria-pressed','false');loupe.hidden=true}
   S.inspecting=on;button.setAttribute('aria-pressed',on);card.hidden=!on;
   document.body.classList.toggle('picking',on);
   if(on){S.playing=false;refresh()}
   reset()
 }
 by('endStudy').onclick=()=>toggle(false);button.onclick=()=>toggle(!S.inspecting);
 document.addEventListener('keydown',e=>{
   if(S.game)return;
   if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='SELECT')return;
   if(e.key.toLowerCase()==='i')toggle(!S.inspecting);
   if(e.key==='Escape'&&S.inspecting)toggle(false)
 });
 function detail(eye,target,fov){
    S.playing=false;S.detail={eye,target,fov,min:.245,max:230};
    change('detail',S.index,true);
    project();
 }
 picker.add(new Option('Jump to a detail…',''));
 visits.forEach(([name])=>picker.add(new Option(entries[name][0],name)));
 function visit(name){
   const stop=visits.find(row=>row[0]===name);if(!stop)return false;
   if(!S.inspecting)toggle(true);
   const [key,from,to,fov]=stop;
   if(S.progress<.4)S.progress=.695;
   reset();picker.value=key;selected=v(...to);
   detail(v(...from),selected,fov+Math.max(0,1.25-innerWidth/innerHeight)*18);
   show(key);picker.blur();return true
 }
 picker.onchange=()=>visit(picker.value);
 close.onclick=()=>{
   if(!selected||!available())return;
   const d=camera.position.clone().sub(selected);
   const from=selected.clone().add(d.clone().setLength(clamp(d.length()*.38,.34,55)));
   if(from.z<76)from.y=Math.max(from.y,5.254);
   detail(from,selected,38);
 };
 compare.onclick=()=>{
   if(!reference)return;
   const [name,author,n]=references[reference];
   const ref=by('credit'),img=by('sourcePhoto');ref.textContent=name+' · '+(author||'Bernard Gagnon · CC BY-SA 3.0')+' ↗';
   ref.href=n?plate+n:commons(name);
   img.src=m.tex[reference].userData.originalURL||m.tex[reference].image.src;img.alt=name;photo.classList.remove('zoom');photo.showModal()
 };
 by('closePhoto').onclick=()=>photo.close();
 by('enlarge').onclick=e=>{
   const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
   if(photo.classList.toggle('zoom')){
     e.currentTarget.scrollLeft=x*e.currentTarget.scrollWidth-r.width/2;
     e.currentTarget.scrollTop=y*e.currentTarget.scrollHeight-r.height/2;
   }
 };
 tape.onclick=()=>{
   measuring=!measuring;tape.setAttribute('aria-pressed',measuring);
   points=[];corners=[];project();
   reading.textContent=measuring?'Choose the first point on the model.':'Pick a surface to inspect it.';
 };
 const cm=d=>Math.round(d*100)+' cm';
 function pick(e){
   const objects=[];
   precinct.traverse(o=>{if(o.isLOD)o.update(camera)});
   for(const root of [precinct,...ships])root.traverseVisible(o=>{if(o.isMesh)objects.push(o)});
   ray.setFromCamera({x:e.clientX*2/innerWidth-1,y:1-e.clientY*2/innerHeight},camera);
   const hit=ray.intersectObjects(objects,false)[0];
   if(!hit){reading.textContent='Pick a point on the temple, paving or a vessel.';return}
   const {point:p,object:o,instanceId:id}=hit,data=o.userData;
   if(measuring){
     if(points.length===2)points=[];
     points.push(p);selected=p;close.disabled=false;
     if(points.length===1)reading.textContent='Choose a second point on the model.';
     else{
       const d=points[1].distanceTo(points[0]);
       reading.textContent=(d<1?(d*100).toFixed(1)+' cm':d.toFixed(2)+' m')+' in the model · straight line. Pick again to restart.';
     }
     project();return
   }
   reading.textContent='Pick another detail or choose Closer.';
   selected=p;points=[p];corners=[];picker.value='';
   if(data.stones){
     o.getMatrixAt(id,matrix);matrix.premultiply(o.matrixWorld);
     const dims=new T.Vector3().setFromMatrixScale(matrix);
     corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>v(a/2,.002,b/2).applyMatrix4(matrix));
     return show('floor','Slab '+String(data.stones[id]).padStart(4,'0'),null,cm(dims.x)+' × '+cm(dims.z)+' in the model. ')
   }
   if(data.ship!==undefined){
     let sail=o.material.map===m.tex.linen;
     return show(sail?'sail':'vessel',ports[data.ship][0]+' · '+(sail?'cloth':'vessel'))
   }
   if(data.wheel||data.relief){
     let q=p.clone();
     if(data.wheel){o.getMatrixAt(id,matrix);q.applyMatrix4(matrix.premultiply(o.matrixWorld).invert())}
     else{let a=o;while(a.parent&&!a.parent.isLOD)a=a.parent;q.applyMatrix4(matrix.copy(a.matrixWorld).invert())}
     const r=Math.hypot(q.x,q.y);
     if(r<.298)return show('axle');
     if(r>=1.25)return show('rim');
     const j=Math.round(Math.atan2(q.y,q.x)*8/Math.PI);
     return j%2?show('thin'):show('spoke','',o.material.map===m.tex.spoke05?'spoke05':'spoke04')
   }
   const {x,y,z}=precinct.worldToLocal(p.clone()),b=Math.abs(z);
   if(y<.12)return show('floor');
   if(b>50||x>93||x< -76)return show('gate');
   if(x< -41)return show(z>30?'west':'small');
   if(x>47)return show('dance');
   if(x>28&&x<46&&b>5.4&&b<10.8)return show('horses');
   if(o.material.map===m.tex.door||y>=4.7&&Math.abs(x-12)<3.42&&b>15.32&&b<16.93&&y<12.86)return show('doorway');
   if(y<4.93&&((x>27.3&&b<5.5)||(x>7&&x<17&&b>15.1)))return show('stairs');
   if(y<4.7)return show(y<.86?'procession':'platform');
   if(x< -4&&(b>16||x< -34))return show('sun');
   if(y>57)return show('crown');
   if(y>15.5)return show(x< -3?'tower':'hall');
   show('wall')
 }
 canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY,performance.now()]});
 canvas.addEventListener('pointerup',e=>{
   if(!S.inspecting||S.hidden||!down||!available()||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6||performance.now()-down[2]>660)return;
   pick(e)
 });
 // The still uses object-fit:cover. Invert that crop to sample native
 // 8K pixels directly. Only a lens-sized square is blitted on pointer moves.
 const lens=by('lens'),loupe=by('loupe'),still=by('still'),glass=loupe.querySelector('canvas');
 let enabled=false,x0=-1,y0=-1,scheduled=false;
 function magnify(){
   scheduled=false;
   if(!enabled||!S.inspecting||!S.refine||still.hidden||S.hidden||S.playing||x0<0||document.querySelector('dialog[open]')){
     loupe.hidden=true;return
   }
   const size=Math.min(264,Math.floor(Math.min(innerWidth,innerHeight)*.39));
   const density=Math.min(2,Math.max(1,devicePixelRatio));
   const px=Math.round((size-4)*density);
   if(glass.width!==px){glass.width=glass.height=px;loupe.style.width=loupe.style.height=size+'px'}
   const scale=Math.max(innerWidth/still.width,innerHeight/still.height);
   const cx=(x0-innerWidth*.5)/scale+still.width*.5,cy=(y0-innerHeight*.5)/scale+still.height*.5;
   const ctx=glass.getContext('2d');ctx.clearRect(0,0,px,px);
   ctx.drawImage(still,Math.round(cx-px/2),Math.round(cy-px/2),px,px,0,0,px,px);
   loupe.style.left=clamp(x0-size/2,1,innerWidth-size-1)+'px';
   loupe.style.top=clamp(y0-size/2,1,innerHeight-size-1)+'px';loupe.hidden=false;
 }
 function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(magnify)}}
 canvas.addEventListener('pointermove',e=>{x0=e.clientX;y0=e.clientY;if(enabled)queue()},{passive:true});
 canvas.addEventListener('pointerleave',()=>{x0=-1;loupe.hidden=true});
 new MutationObserver(queue).observe(still,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{if(!S.refine){enabled=false;lens.setAttribute('aria-pressed','false')}queue()}).observe(by('ultra8'),{attributes:true,attributeFilter:['aria-pressed']});
 lens.onclick=()=>{
   enabled=!enabled;
   if(enabled&&!S.refine)by('ultra8').click();
   lens.setAttribute('aria-pressed',enabled);queue()
 };
 document.addEventListener('keydown',e=>{
   if(S.game)return;
   if(e.key.toLowerCase()!=='l'||e.metaKey||e.ctrlKey||e.altKey||S.busy||document.querySelector('dialog[open]')||e.target.tagName==='SELECT')return;
   if(!S.inspecting)toggle(true);
   lens.click();
 });
 return {reset,project,visit,toggle}
}

