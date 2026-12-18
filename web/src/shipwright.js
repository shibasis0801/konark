import * as T from 'three';
import {v,PI,TAU,cos,sin,grid,col,smooth,Batch} from './geometry.js';
import {levels} from './detail.js';
import {strew} from './props.js';
import {surface} from './surface.js';

// A cut block repeats on the border. The pigments tint the light that passes
// through the cotton too. Worn patches remain attached as the yards move.
export function printSail(sh,accent,i,width,height,main){
 const hue=new T.Color(accent);
 sh.uniforms.pigment={value:hue.multiplyScalar(1.45).addScalar(.055)};
 sh.uniforms.lotus={value:new T.Vector4(width/height,[12,8,16,10,12,8,16][i],main?[1,.79,0,.87,.46,0,0][i]:0,i%3)};
 sh.fragmentShader='uniform vec3 pigment; uniform vec4 lotus;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 woven=uv+.0019*vec2(weave-.42,mottling-.44);
    float dx=max(.0005,length(fwidth(uv))*.39);
    float border=min(min(1.-woven.x,woven.x),min(woven.y-.091,1.-woven.y));
    float hem=1.-smoothstep(.002-dx,.003+dx,abs(border-.061));
    float cord=1.-smoothstep(.001-dx,.002+dx,abs(border-.088));
    float warp=abs(fract((min(1.-woven.x,woven.x)<.09?woven.y:woven.x)*32.)-.5);
    float tooth=1.-smoothstep(.43-dx*30.,.47+dx*30.,warp+abs(border-.075)*43.);
    float dye=(hem*.71+cord*.59+tooth*.85)*(1.-smoothstep(.009,.026,dx));
    if(lotus.z>.01){
       vec2 xy=(woven-vec2(.5,.538))*vec2(lotus.x,1.)/(.283*lotus.z);
       float rad=length(xy),angle=atan(xy.y,xy.x+.00001);
       float soft=max(.004,dx/(.283*lotus.z));
       float tips=.5+.5*cos(angle*lotus.y);
       float leaves=.5+.5*cos(angle*lotus.y*2.+3.14159);
       float outer=.718+.262*pow(tips,.59);
       float inner=.33+.225*pow(1.-tips,.62);
       float rings=min(abs(rad-.618)-.024,abs(rad-.679)-.009);
       float petals=max(rad-outer,.706-rad);
       float bud=max(rad-inner,.29-rad);
       float heart=min(rad-.127,abs(rad-.216)-.025);
       float ribs=max(abs(rad-.839)-.066,.934-tips);
       float buds=max(abs(rad-.41)-.087,tips-.114);
       float seed=length(vec2(rad-.592,.159*(1.-leaves)))-.014;
       float ornament=min(min(min(rings,heart),min(max(petals,-ribs),max(bud,-buds))),seed);
       if(lotus.w>1.5)ornament=max(ornament,.25-rad);
       float image=(1.-smoothstep(-soft,soft,ornament))*(1.-smoothstep(.069,.23,soft));
       dye=max(dye,image);
    }
    // Unequal replacement panels with a double seam and individual stitches.
    vec2 patchOrigin=vec2(.192+.191*lotus.w,.284+.225*lotus.w);
    vec2 patchDist=abs(woven-patchOrigin)-vec2(.085,.058);
    float edgePatch=max(patchDist.x,patchDist.y);
    float fix=1.-smoothstep(-dx,dx,edgePatch);
    float patchThread=117.*(woven.x+woven.y);
    float running=mix(step(.34,fract(patchThread)),.66,smoothstep(.21,.8,fwidth(patchThread)));
    float stitchFix=1.-smoothstep(.0007,.002+dx,abs(edgePatch+.005));
    outgoingLight*=mix(vec3(1.),vec3(.85,.77,.69),fix*.87)*(1.-stitchFix*(.14+.26*running));
    float wear=clamp(.67+.37*patina+.24*(mottling-.5)+.14*(weave-.5)-.23*stitches,0.,1.);
    outgoingLight*=mix(vec3(1.),pigment,min(.94,dye*.92)*wear);
    float binding=1.-smoothstep(.002,.004+dx,abs(woven.x-.119));
    outgoingLight*=mix(vec3(1.),vec3(.94,.124,.082),binding*(1.-smoothstep(.007,.022,dx)));
    #include <opaque_fragment>`)
}

// The carved teak figurehead sweeps out of the stempost. Sculpted feather
// scales, fluted crest plumes, scroll ear-volutes and gilt-lacquered brass
// collars take their silhouettes from the Kalinga boita in the Konark museum.
function prow(b,i,hue){
 const teak=0x5e341c,ochre=0xa86826,gold=0xe6ae48,lac=0x8c2316,dark=0x2a150c,black=0x110c0a,ivory=0xdcc396;
 // Sculpted S-curve neck with carved dorsal ridge and subtle faceted chiseled profile
 const neck=grid(28,44,(u,w)=>{
   const a=TAU*u;
   const ridge=.018*Math.pow(Math.max(0,-sin(a)),4)*sin(PI*w);
   const flute=.007*cos(a*12)*sin(PI*w);
   const r=.138+.118*sin(PI*w)**2+.048*cos(w*2*PI)+ridge+flute;
   return [r*cos(a),4.02+2.24*w,-13.98-.58*w-.225*w*w+.125*sin(w*TAU)+r*1.32*sin(a),null,u*2.,w*2.6]
 });
 b.add(neck,0,0,0,1,1,1,ochre,null,false);neck.dispose();
 // Sculpted head, carved brow ridge, fierce arched Makara/Hamsa beak and lower jaw
 const head=grid(22,22,(u,w)=>{
   const a=TAU*u,phi=PI*w;
   const sx=.245*sin(phi),sy=.295*cos(phi),sz=.425*sin(phi);
   const brow=.024*Math.exp(-(((w-.34)/.11)**2))*Math.max(0,cos(a*2));
   const crestSpine=.022*Math.exp(-(((a-PI/2)/.22)**2))*sin(phi);
   const x=(sx+brow)*cos(a),y=6.235+sy*.95+crestSpine,z=-14.845-sz*sin(a);
   return [x,y,z,null,u*1.8,w*1.8]
 });
 b.add(head,0,0,0,1,1,1,ochre,[.24,0,0],false);head.dispose();
 // Carved hooked upper beak & dark recessed mouth line + gilded nasal scroll
 const beak=grid(16,18,(u,w)=>{
   const a=TAU*u,taper=Math.pow(1-w,.62);
   const rx=.175*taper,ry=.105*taper*(.75+.35*Math.max(0,sin(a)));
   const hook=-.11*w*w;
   const x=rx*cos(a),y=6.185+ry*sin(a)+hook,z=-15.05-.42*w;
   return [x,y,z,null,u,w]
 });
 b.add(beak,0,0,0,1,1,1,gold,null,false);beak.dispose();
 b.egg(0,6.125,-15.165,.155,.068,.265,dark,[.14,0,0],14);
 b.egg(0,6.155,-15.175,.142,.042,.245,lac,[.22,0,0],14);
 // Sculpted eyes (deep socket, gilt rim, ivory sclera, obsidian pupil, bright catchlight) & carved cheek volutes
 for(let s of [-1,1]){
   b.egg(.205*s,6.272,-14.948,.048,.094,.168,dark,[.26,0,0],14);
   b.egg(.219*s,6.276,-14.952,.038,.082,.146,gold,[.26,0,0],12);
   b.egg(.235*s,6.279,-14.958,.029,.063,.122,ivory,[.26,0,0],12);
   b.egg(.258*s,6.279,-14.978,.018,.055,.052,black,null,12);
   b.egg(.272*s,6.306,-14.994,.008,.014,.012,gold,null,6);
   // Carved Kalinga ear-scrolls (makara-kundala) and sweeping cheek plumes
   for(let n=0;n<6;n++){
     const a=.225*n-.50;
     const plume=grid(8,12,(u,w)=>{
       const th=TAU*u,tap=sin(PI*Math.min(.98,w*.95+.04));
       const px=.028*tap*cos(th),py=.068*tap*sin(th),pz=.34*w;
       const curl=.045*w*w*sin(w*PI);
       return [px+s*(.012*w*w),py+curl,pz,null,u,w]
     });
     b.add(plume,s*(.178-.005*n),6.04-.28*sin(a),-14.58+.19*cos(a),1,1,1,n%2?gold:lac,[a,s*.14,0],false);plume.dispose()
   }
   // Imbricated carved wood feather-scales along the neck (overlapping beveled shields, not balls)
   for(let n=0;n<11;n++){
     const t=n/10;
     for(let k=0;k<3;k++){
       const X=s*(.175+.034*sin(t*PI)-.024*Math.abs(k-1));
       const Y=4.44+1.42*t,Z=-14.13-.54*t+.168*(k-1);
       const tint=(n+k)%3===0?hue:(k===1?gold:ochre);
       b.egg(X,Y,Z,.036,.138,.098,col(tint,.78+.22*t),[-.58,s*.16,0],10);
       // Carved central feather quill rib
       b.beam(v(X+s*.022,Y-.07,Z+.04),v(X+s*.026,Y+.08,Z-.05),.009,dark,.005,5)
     }
   }
 }
 // Tapered curved carved crest plumes crowning the head (chiseled fins instead of plump sausages)
 const crest=i%2?5:7;
 for(let n=0;n<crest;n++){
   const f=n/(crest-1),a=(f-.5)*1.86;
   const len=.36+.11*Math.cos((f-.5)*PI);
   const fin=grid(10,14,(u,w)=>{
     const th=TAU*u,tap=Math.pow(1-w,.55)*sin(PI*Math.min(.96,w*.88+.08));
     const rib=.009*Math.abs(cos(th));
     const x=(.032*tap+rib)*cos(th);
     const y=w*len;
     const z=.068*tap*sin(th)+.065*w*w;
     return [x,y,z,null,u,w]
   });
   b.add(fin,0,6.36+.13*cos(a),-14.77+.21*sin(a),1,1,1,n%2?lac:gold,[a-.12,0,0],false);fin.dispose()
 }
 // Chased brass & lacquered collar mouldings binding the figurehead to the teak stempost
 for(let j=0;j<6;j++){
   const r=.248-.006*j,y=4.34+j*.062,z=-14.095-j*.014;
   b.cyl(0,y,z,r,r*.98,.048,j%2?lac:gold,26);
   if(j%2===0){
     const g=new T.TorusGeometry(r+.008,.012,7,26);
     b.add(g,0,y,z,1,1,1,gold,[PI/2,0,0],false);g.dispose()
   }
 }
}

// Stoneware patterned after a thirteenth-century Vietnamese jar. The raised
// slip decoration is made of thin beads following the curved wall of the pot.
function stoneware(b,x,y,z,size,phase){
 const body=new T.LatheGeometry([[0,0],[.102,0],[.104,.009],[.103,.02],[.121,.155],[.122,.231],[.115,.256],[.101,.273],[.104,.285],[.098,.289],[.091,.282],[.098,.255],[.105,.19],[.09,.041],[0,.032]].map(v=>new T.Vector2(...v)),36);
 b.frame(x,y,z,phase,size);b.add(body,0,0,0,1,1,1,0xf5d29b,null,false);body.dispose();
 const point=(a,h)=>{
   const r=.001+(h<.155?.103+.018*(h-.02)/.135:h<.231?.122:.122-(h-.231)*.28);
   return v(r*cos(a),h,r*sin(a))
 };
 for(const h of [.038,.086,.188,.234,.249]){
   for(let j=0;j<32;j++)b.beam(point(j*TAU/32,h),point((j+1)*TAU/32,h),.0028,0x54271a,.0028,4)
 }
 for(let j=0;j<9;j++){
   for(let k=0;k<9;k++){
      const p=t=>point(TAU*(j+t)/9,.144+.027*sin(TAU*t));
      b.beam(p(k/9),p((k+1)/9),.0031,0x553222,.0031,4)
   }
   for(let s of [-1,1]){
     const a=TAU*(j+.5+s*.21)/9,h=.144+.027*sin(TAU*(.5+s*.21));
     const p=point(a,h);
     b.egg(p.x,p.y,p.z,.004,.016,.009,0x733818,[s*.75,-a,0],5)
   }
 }
 b.frame()
}
export function outfit(root,m,i,accent,boards,cargo,join){
 m.shipDeck??=surface(m,'teak',2.04,.78,.89);
 m.bales??=[surface(m,'sack',2.22,.65),surface(m,'coir',2.14,.68)];
 boards.put(root,m.shipDeck);
 cargo.put(root,m.bales[i%2]);
 const goods=[];
 for(const s of [-1,1]){
    goods.push({kind:'jar',x:s*1.59,y:1.478,z:4.53+.16*s,turn:1.23*s+i,span:.61});
    goods.push({kind:'cup',x:s*1.56,y:1.478,z:5.16,span:.33});
 }
 goods.push({kind:'ewer',x:-1.19,y:2.374,z:-6.27,span:.568,turn:1.03*i});
 goods.push({kind:'spoon',x:-.89,y:2.375,z:-6.03,span:.32,turn:1.14});
 goods.push({kind:'cup',x:-.852,y:2.374,z:-6.34,span:.32});
 strew(root,m,goods,{near:5,mid:14,far:43,cell:0});
 const ornament=new Batch(.55);
 if(i===0||i===1)prow(ornament,i,accent);
 const chest=1.02;
 for(const [j,x,z,r] of [[0,.764,-6.26,1.31],[1,1.186,-6.391,1.45],[2,chest,-5.97,.93]]){
   stoneware(ornament,x,2.373,z,r,i+j);
 }
 // Broad woven ties hold the jars to the deck chest.
 for(const a of [-.41,.41])join.box(chest+a,2.398,-6.196,.036,.058,.814,0xbf8955);
 for(const a of [-.39,.39])join.box(chest,2.398,-6.196+a,.842,.058,.039,0xa47746);
 // Carved weathered teak with mineral lacquer, flaking sea-salt patina,
 // chisel grain relief and metallic gold-leaf sheen on gilded accents.
 if(!m.paintedWood){
   const pw=new T.MeshStandardMaterial({map:m.tex.grain,normalMap:m.tex.patina,
     normalScale:new T.Vector2(.88,.88),color:new T.Color(1.42,1.38,1.32),
     vertexColors:true,roughness:.58,metalness:.06,side:T.DoubleSide});
   pw.onBeforeCompile=s=>{
     s.uniforms.carvePatina={value:m.tex.patina};
     s.uniforms.carveGrain={value:m.tex.grain};
     s.vertexShader='varying vec3 prowPos; varying vec3 prowNorm;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       prowPos=position;prowNorm=normal;
     `);
     s.fragmentShader='varying vec3 prowPos; varying vec3 prowNorm; uniform sampler2D carvePatina,carveGrain;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       vec2 wp=vec2(prowPos.x*2.4+prowPos.z*1.7,prowPos.y*3.6);
       float g1=texture2D(carveGrain,wp*vec2(1.1,2.8)).g;
       float g2=texture2D(carveGrain,wp*vec2(3.7,1.4)+.31).r;
       float wearTex=texture2D(carvePatina,wp*1.9).r;
       // Distinguish gilded leaf crests/collars from mineral-lacquered carved wood
       float isGilt=smoothstep(.42,.72,diffuseColor.r-diffuseColor.b)*smoothstep(.26,.48,diffuseColor.g);
       // Salt-weathered flaking lacquer exposing dark aged teak beneath
       float chip=smoothstep(.64,.82,wearTex+.22*abs(prowNorm.x)-.14*g1)*(1.-.55*isGilt);
       vec3 rawTeak=vec3(.13,.072,.042)*(.7+.75*g1);
       float chisel=.78+.46*g1+.18*g2;
       diffuseColor.rgb*=chisel;
       diffuseColor.rgb=mix(diffuseColor.rgb,rawTeak,chip*.68);
       // Subtle dark soot & salt-water darkening in stem crevices & lower neck
       float stemDamp=1.-smoothstep(4.0,5.2,prowPos.y);
       diffuseColor.rgb*=1.-.26*stemDamp*(.6+.4*wearTex);
       // Fine carved groove shading across feather ridges
       float groove=smoothstep(.15,.85,abs(sin(prowPos.y*48.+g1*4.5)));
       diffuseColor.rgb*=.88+.14*groove;
     `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       float giltMask=0.;
       #ifdef USE_COLOR
         giltMask=smoothstep(.42,.72,vColor.r-vColor.b)*smoothstep(.26,.48,vColor.g);
       #endif
       float flakeRough=texture2D(carvePatina,vec2(prowPos.x*2.4+prowPos.z*1.7,prowPos.y*3.6)*1.9).r;
       roughnessFactor=mix(clamp(.46+.34*flakeRough,.34,.86),clamp(.22+.20*flakeRough,.18,.44),giltMask);
     `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
       float giltM=0.;
       #ifdef USE_COLOR
         giltM=smoothstep(.42,.72,vColor.r-vColor.b)*smoothstep(.26,.48,vColor.g);
       #endif
       metalnessFactor=mix(.04,.78,giltM);
     `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       vec2 wpN=vec2(prowPos.x*2.4+prowPos.z*1.7,prowPos.y*3.6);
       vec2 grainBump=texture2D(carvePatina,wpN*vec2(2.6,6.2)).xy-.5;
       vec3 gDev=mat3(viewMatrix)*vec3(grainBump.x,.42*grainBump.y,grainBump.x*.5);
       normal=normalize(normal+.45*(gDev-normal*dot(normal,gDev)));
     `)
   };
   m.paintedWood=pw
 }
 const item=ornament.put(root,m.paintedWood,true);
 item.geometry.computeBoundingBox();
 const lower=new Batch();
 if(i===0||i===1){
   lower.beam(v(0,4.25,-14.14),v(0,6.24,-14.83),.232,0xc88639,.21,8);
   lower.egg(0,6.27,-14.883,.241,.318,.438,0xd49940,null,8);
   lower.egg(0,6.56,-14.68,.074,.294,.3,accent,null,7);
 }
 for(let j=0;j<3;j++)lower.cyl(.739+.282*j,2.53,-6.241,.13,.13,.336,0xbc8557,9);
 levels(item,item.geometry.boundingBox,[[19,lower.build()]])
}
