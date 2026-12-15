// Sculpture for the east axis. The photographs show the objects after the
// temple fell into ruin. Placement, ornament and the missing edges are inferred.
import * as T from 'three';
import {v,at,Batch,sin,cos,PI,TAU,col} from './geometry.js';
import {lamps,spill} from './firelight.js';
import {pillar} from './home.js';

const edge=0xffedd1,clay=0xe9d9c8,shadow=0x8d7467,deep=0x4b4140;
const eyeSocket=0xaa9380,eyeStone=0xdccab6,eyeRing=0xbda792,eyeCore=0xa08875,mouth=0x6f594c,claw=0xebd6bc;
const green=0x8c9b99,gleam=0xb6c1b7,cut=0x546361;

// Polished dark-emerald Odisha chlorite schist (muguni pathara) used for the
// Aruna Stambha monolith and Navagraha architrave. Distinct satin sheen and
// deep forest-charcoal mineral body contrasting against warm khondalite walls.
function chlorite(m){
 if(m.chlorite)return m.chlorite;
 const mat=new T.MeshStandardMaterial({map:m.tex.stone,normalMap:m.tex.relief,
   normalScale:new T.Vector2(.46,.46),vertexColors:true,roughness:.36,metalness:.08,side:T.DoubleSide});
 mat.customProgramCacheKey=()=>'odisha-chlorite';
 mat.onBeforeCompile=s=>{
   s.uniforms.stoneGrain={value:m.tex.grain};
   s.uniforms.grainNormal={value:m.tex.patina};
   s.uniforms.lightingWave=lamps;
   s.vertexShader='varying vec3 chlPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
     chlPoint=(modelMatrix*vec4(transformed,1.)).xyz;
     #include <project_vertex>`);
   s.fragmentShader=spill+'varying vec3 chlPoint;uniform sampler2D stoneGrain, grainNormal;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       vec3 raw=diffuseColor.rgb;
       vec3 vc=vColor.rgb;
       float isMuguni=smoothstep(.06,-.002,vc.r-vc.b);
       vec2 coords=vec2(chlPoint.x+.685*chlPoint.z,chlPoint.y-.48*chlPoint.z);
       float grain=texture2D(stoneGrain,coords*1.35).g;
       float fine=texture2D(stoneGrain,coords*4.9).g;
       float lum=dot(raw,vec3(.24,.62,.14));
       float vLum=dot(vc,vec3(.24,.62,.14));
       // Warm khondalite plinth base vs deep polished emerald-charcoal chlorite monolith
       vec3 khond=mix(lum*vec3(1.26,1.02,.81),raw,.32)*(.82+.62*grain);
       vec3 muguni=vec3(.082,.100,.088)*(.46+2.15*vLum)*(.78+.50*grain+.24*fine);
       // Subtle pale dust in deep chisel cuts and specular mineral mica flecks
       float recess=1.-smoothstep(.12,.38,vLum);
       muguni=mix(muguni,vec3(.20,.19,.16),recess*.24);
       muguni+=vec3(.024,.032,.028)*smoothstep(.52,.82,fine);
       diffuseColor.rgb=mix(khond,muguni,isMuguni);`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       float polish=clamp(.26+.28*(1.-smoothstep(.12,.45,vLum))-.1*smoothstep(.45,.82,fine),.20,.64);
       roughnessFactor=mix(.84,polish,isMuguni);`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       float gf=1.-smoothstep(8.,34.,length(vViewPosition));
       if(gf>.01){
         vec2 gn=(texture2D(grainNormal,coords*3.8).xy*2.-1.)*.32*gf;
         vec3 sl=mat3(viewMatrix)*vec3(gn.x,gn.y,.685*gn.x-.48*gn.y);
         normal=normalize(normal+sl-normal*dot(sl,normal));
       }`)
     .replace('#include <opaque_fragment>',`
       outgoingLight+=diffuseColor.rgb*warmth(chlPoint)*1.45;
       #include <opaque_fragment>`);
 };
 return m.chlorite=mat;
}
// Swept carving with a varying radius. Smooth joins even around the trunk.
function sweep(b,knots,radii,c,n=16,sides=8){
 const spline=new T.CatmullRomCurve3(knots.map(q=>v(...q)));
 const geo=new T.TubeGeometry(spline,n,1,sides),p=geo.attributes.position;
 const pt=v(),q=v();
 for(let i=0;i<=n;i++){
   const u=(radii.length-1)*i/n,j=Math.min(radii.length-2,Math.floor(u));
   const r=radii[j]+(radii[j+1]-radii[j])*(u-j);
   spline.getPointAt(i/n,pt);
   for(let k=i*(sides+1);k<(i+1)*(sides+1);k++){
     q.fromBufferAttribute(p,k).sub(pt).multiplyScalar(r).add(pt);
     p.setXYZ(k,q.x,q.y,q.z)
   }
 }
 geo.computeVertexNormals();b.add(geo,0,0,0,1,1,1,c);geo.dispose()
}
function ring(b,x,y,z,r,t,w,d,c,turn=0){
 const g=new T.TorusGeometry(r,t,6,32);
 b.add(g,x,y,z,w,d,1,c,[turn,0,0]);g.dispose()
}
function aruna(root,m){
 const b=new Batch(1.9),base=at(root,pillar[0],0,pillar[1],PI/2);
 for(const [y,w,h,c] of [[.089,3.31,.18,clay],[.203,3.14,.061,edge],[.318,2.956,.19,shadow],[.463,2.817,.106,clay],[.582,2.647,.14,green],[.661,2.757,.058,gleam],[.721,2.71,.066,cut],[.82,2.42,.14,green],[.975,2.552,.19,green],[1.107,2.61,.097,gleam],[1.198,2.29,.125,cut],[1.307,2.21,.112,green]]){
    b.box(0,y,0,w,h,w,c)
 }
 for(let i=0;i<4;i++){
   b.frame(0,0,0,PI/2*i);
   for(let j=-10;j<=10;j++){
     const x=.122*j;
     b.egg(x,.584,1.325,.044,.04,.041,gleam,null,7);
     b.egg(x*.935,.98,1.278,.057,.087,.049,j%2?green:gleam,[.29,0,.09*sin(4*j)],9);
     b.box(.134*j,.314,1.485,.106,.129,.056,clay,[0,0,.185])
   }
   for(let j=-3;j<=3;j++){
     b.egg(.284*j,1.269,1.109,.121,.103,.052,green);
     b.egg(.284*j,1.268,1.157,.04,.047,.016,gleam)
   }
 }
 b.frame();
 // Faceted monolith, with the broad lotus bed and a stepped square capital.
 for(const [y,a,d,h,c] of [[1.376,1.17,1.08,.106,green],[1.482,1.11,1.12,.14,cut],[1.622,1.138,.853,.19,green],[1.811,.79,.612,.25,green],[2.058,.67,.67,.092,gleam],[2.15,.613,.526,.116,green],[2.266,.495,.347,8.76,green],[11.026,.389,.426,.066,gleam],[11.092,.408,.56,.171,green],[11.263,.57,.631,.128,green],[11.391,.687,.687,.099,gleam]]){
   b.cyl(0,y+h/2,0,a,d,h,c,16)
 }
 for(let k=0;k<32;k++){
    const a=k*TAU/32;
    b.frame(0,0,0,a);
    b.egg(0,1.663,1,.098,.187,.112,gleam,[-.78,0,0],10);
    b.egg(0,1.452,1.102,.08,.059,.059,green);
    b.egg(0,1.918,.677,.064,.152,.073,green,[-.62,0,0]);
    if(k%2)b.egg(0,11.22,.5,.11,.176,.083,gleam,[.67,0,0])
 }
 b.frame();b.box(0,11.555,0,1.401,.14,1.401,green);
 b.box(0,11.663,0,1.479,.067,1.479,gleam);
 b.cyl(0,11.761,0,.56,.437,.153,green,24);
 // Kneeling charioteer facing the temple, palms joined at the breast.
 b.frame(0,11.812,0,PI);
 b.egg(0,.537,0,.228,.347,.182,green,null,16);
 b.egg(0,.961,.049,.159,.21,.186,gleam,[.152,0,0],18);
 for(const s of [-1,1]){
   b.egg(.164*s,.157,-.028,.15,.157,.394,green,null,14);
   b.egg(.139*s,.287,.085,.138,.116,.277,gleam,[.31,0,0],14);
   sweep(b,[[.18*s,.706,0],[.272*s,.458,.14],[.061*s,.659,.286]],[.1,.081,.054],green);
   b.egg(.033*s,.73,.279,.036,.113,.043,gleam);
   b.egg(.147*s,.914,.117,.027,.077,.039,gleam);
 }
 b.cyl(0,1.174,0,.19,.088,.247,green,16);
 for(let i=0;i<4;i++)b.cyl(0,1.088+i*.061,0,.194-i*.027,.194-i*.027,.026,gleam,16);
 b.egg(0,1.319,0,.063,.072,.063,gleam);
 b.put(base,chlorite(m))
}
function guardians(root,m){
 // One continuous line from the low elephant to the projecting muzzle.
 const b=new Batch(1.7);
 b.box(0,.125,0,2.69,.25,4.08,shadow);b.box(0,.278,0,2.77,.122,4.16,edge);
 b.egg(0,1,-.196,1.014,.782,1.294,clay,[.165,0,0],22);
 b.egg(0,1.046,.763,.711,.686,.721,clay,null,22);
 sweep(b,[[0,1.253,1.198],[-.059,.98,1.44],[-.15,.521,1.714],[.116,.435,1.903],[.273,.556,1.935]],[.322,.254,.181,.112,.078],clay,22,14);
 b.egg(0,2.443,-.639,1.044,1.209,1.14,clay,[-.48,0,0],22);
 b.egg(0,2.857,.088,.986,.98,1.067,clay,[-.494,0,0],24);
 b.egg(0,3.578,.067,.893,.901,.982,clay,null,24);
 b.egg(0,4.099,.536,.81,.792,.762,clay,null,28);
 b.egg(0,3.741,.964,.619,.237,.512,mouth,null,16);
 b.egg(0,3.627,1.062,.503,.147,.487,clay,null,18);
 b.egg(0,3.801,1.33,.207,.077,.188,shadow);
 b.egg(0,4.19,1.176,.285,.41,.296,clay,[-.47,0,0],16);
 b.egg(0,4.087,1.517,.272,.152,.171,shadow,null,18);
 for(const s of [-1,1]){
   const e=(x,y,z,a,d,f,c,r=null,n=12)=>b.egg(x*s,y,z,a,d,f,c,r,n);
   e(.75,.652,.512,.357,.301,.758,clay);
   e(.804,.597,1.012,.321,.226,.473,clay);
   for(let i=0;i<4;i++)e(.55+.156*i,.532,1.36-.04*Math.abs(i-1),.097,.113,.117,edge);
   e(.684,1.069,.698,.26,.642,.485,clay,[.26,.37*s,.08*s],16);
   e(.507,1.18,1.27,.087,.042,.033,eyeRing);
   e(.504,1.253,1.248,.122,.052,.063,clay,[0,.4*s,.2*s]);
   sweep(b,[[.298*s,.904,1.303],[.395*s,.863,1.591],[.47*s,1.001,1.852]],[.132,.093,.009],claw,11,9);
   e(.798,1.683,-.996,.379,1.189,.497,clay,[.116,0,.089*s],16);
   e(.791,2.172,-.934,.44,.659,.63,clay);
   for(let i=0;i<3;i++)ring(b,.845*s,1.667+.072*i,-.986,.425,.036,1,1.36,edge,PI/2);
   for(let j=0;j<13;j++)e(1.195,1.489-.176*sin(j*PI/12),-1.436+.078*j,.043,.056,.053,edge);
   sweep(b,[[.676*s,3.136,-.263],[.952*s,3.259,.092],[.898*s,3.211,.619]],[.356,.316,.238],clay);
   e(.877,3.191,.668,.363,.196,.293,clay);
   for(let j=0;j<4;j++){
      const x=.614+.169*j;
      e(x,3.155,.843,.112,.141,.147,edge);
      e(x,3.109,.941,.073,.1,.063,clay)
   }
   e(.724,4.543,.392,.184,.288,.197,clay,[0,0,-.38*s]);
   e(.795,4.542,.531,.093,.195,.083,shadow,[0,0,-.38*s]);
   e(.501,4.024,1.002,.312,.291,.288,clay);
   e(.321,4.38,1.199,.236,.215,.085,eyeSocket);
   e(.32,4.38,1.259,.164,.155,.116,eyeStone,null,18);
   e(.322,4.37,1.365,.075,.088,.037,eyeRing);
   e(.321,4.38,1.391,.040,.044,.020,eyeCore);
   e(.337,4.565,1.151,.303,.073,.117,clay,[0,.19*s,.23*s]);
   e(.212,3.981,1.34,.297,.16,.262,clay,null,18);
   e(.119,4.083,1.644,.063,.046,.054,eyeSocket);
   b.beam(v(.309*s,3.917,1.412),v(.342*s,3.628,1.481),.075,claw,.014,9);
   for(let i=0;i<5;i++)e(.111*i,3.74,1.49-.057*i,.054,.063,.049,claw)
 }
 // Rope collar, scalloped locks, raised crest and tucked tail.
 for(let k=0;k<3;k++)ring(b,0,3.433+k*.075,.17,.873,.047,1,1.1,k===1?shadow:edge,1.071);
 for(let j=-10;j<=10;j++){
   const a=.129*j;
   b.egg(.772*sin(a),4.628+.229*cos(a),.661+.139*cos(a),.062,.142,.111,clay,[.47,0,-a*.44],9)
 }
 for(let k=0;k<5;k++)for(let j=0;j<30;j++){
   const a=TAU*(j+(k%2)*.5)/30;
   b.egg(.875*cos(a),3.18+.167*k+.226*sin(a),.039+.941*sin(a),.111,.195,.11,k%2?clay:edge,[.27,0,-.166],7)
 }
 sweep(b,[[.38,2.263,-1.41],[.694,1.768,-1.745],[.179,1.222,-1.754],[-.343,1.361,-1.651]],[.128,.089,.077,.133],clay);
 const pair=b.put(root,m.rock);pair.position.set(79.98,0,4.23);pair.rotation.y=PI/2;
 const twin=pair.clone();twin.position.z=-4.23;twin.scale.x=-1;root.add(twin)
}
export function heritage(root,m){
 aruna(root,m);guardians(root,m);lintel(root,m)
}
// The nine deities above the east entrance. Low relief, dark recessed ground,
// with a face alone for Rahu and a coiled lower body for Ketu.
function lintel(root,m){
 const b=new Batch(.87);
 b.frame(29,12.06,0,PI/2);
 b.box(0,.71,-.412,6.26,1.48,.824,cut);
 for(const y of [0,1.434]){
   b.box(0,y,.037,6.4,.129,.244,green);
   b.box(0,y+.079,.11,6.46,.042,.15,gleam);
   for(let j=-34;j<=34;j++)b.egg(j*.091,y,.166,.037,.038,.032,gleam,null,6)
 }
 for(let k=0;k<9;k++){
    const x=.681*(k-4);
    b.box(x-.34,.705,.022,.047,1.322,.135,green);
    b.cyl(x,.173,.093,.316,.287,.104,gleam,12);
    ring(b,x,.879,.051,.281,.028,.969,1.29,green);
    const head=k===7?.787:.934,d=k===7?1.78:1;
    b.egg(x,head,.156,.127*d,.158*d,.135*d,gleam,null,14);
    b.egg(x,head-.012*d,.285*d,.022*d,.041*d,.023*d,green);
    for(const s of [-1,1]){
      b.egg(x+s*.046*d,head+.01*d,.281*d,.029*d,.012*d,.008*d,cut);
      b.egg(x+s*.125*d,head-.05*d,.19*d,.023*d,.066*d,.04*d,green);
      if(k!==7){
        b.egg(x+.107*s,.339,.163,.166,.083,.121,gleam,[0,0,.29*s]);
        const upper=k===0||k===2&&s<0||k===4||k===6&&s>0;
        sweep(b,[[x+.143*s,.704,.148],[x+.218*s,.535,.204],[x+(upper?.239:.079)*s,upper?.807:.436,.307]],[.068,.056,.037],gleam,7,6);
        b.egg(x+(upper?.239:.079)*s,upper?.827:.437,.309,.046,.061,.033,green);
        if(k===0)b.egg(x+.24*s,.917,.309,.064,.082,.055,gleam)
      }
    }
    const r=k===7?.257:.157;
    for(let j=0;j<4;j++)b.cyl(x,head+.135*d+.06*j,.142,r-j*.031,r-j*.034,.048,gleam,14);
    if(k!==7){
      b.egg(x,.589,.093,.176,.257,.172,green,null,12);
      ring(b,x,.672,.194,.123,.015,1,1.09,gleam);
      b.cyl(x,.489,.116,.163,.159,.051,gleam,16)
    }
    if(k===8)sweep(b,[[x-.083,.42,.237],[x+.219,.299,.287],[x,.254,.323],[x-.229,.28,.286],[x-.142,.328,.29]],[.087,.079,.06,.035,.012],green,12)
 }
 const panel=b.put(root,chlorite(m));panel.userData.noMirror=true
}
// Barrel drums, cymbals and long-stemmed lutes at the breaks in the roof.
// The stone boats sit in pairs on the lower terrace.
export function terrace(b,x,y,z,face,rank){
 const c=0xf0d8bb;
 if(rank===0){
   b.cyl(x,y+.66,z+.178,.117,.115,.498,clay,12,[0,0,1.771]);
   for(let j=-2;j<=2;j++)b.cyl(x+.109*j,y+.66+.022*j,z+.178,.13,.13,.023,edge,10,[0,0,1.771])
 }else if(rank===1){
   for(const s of [-1,1])b.cyl(x+.113*s,y+.813+.026*s,z+.159,.092,.051,.054,c,14,[0,0,s*.64])
 }else{
   b.beam(v(x-.191,y+.457,z+.18),v(x+.223,y+1.112,z+.18),.035,c);
   b.egg(x-.135,y+.536,z+.168,.121,.133,.104,clay)
 }
 if(face===0||face===2){
   const t=x*.79;
   const hull=q=>v(t+q*.943,y+.136+.258*q**4,z+.052);
   for(let i=-8;i<8;i++)b.beam(hull(i/8),hull((i+1)/8),.099,c,.101,8);
   for(const s of [-1,1]){
     const off=t+s*.521,h=y+(s<0?.455:.59);
     b.egg(off,h,z+.024,.102,.202,.096,c);
     b.egg(off,h+.223,z+.033,.079,.087,.081,edge);
     b.beam(v(off+.122,h+.057,z+.143),v(off-.19,y+.054,z+.177),.026,clay,.045)
   }
 }
}
