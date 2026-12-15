import * as T from 'three';
import {spill,lamps} from './firelight.js';
import bytes from './cast.bin';
import {expressions,expressive,eyeContact} from './expression.js';
import edgePairs from './selvage.json';
import {Batch,grid,PI,TAU,dice,col,sin,cos,mix,v,clamp,smooth} from './geometry.js';
import {bind,pose,shadow,trail,follow,crowd,idle,led} from './rig.js';

// Three poses share one topology, including the garment seams. All distances
// here are in metres. The portrait atlas and the dyed linen use separate UVs.
const data=new DataView(bytes.buffer,bytes.byteOffset);
const n=data.getUint32(0,true), f=data.getUint32(4,true);
const tex=new Uint16Array(bytes.buffer,bytes.byteOffset+8+18*n,n*2);
const indices=new Uint16Array(bytes.buffer,bytes.byteOffset+8+22*n,3*f);
const bodies=[0,1,2].map(k=>{
 const g=new T.BufferGeometry();
 const points=new Int16Array(bytes.buffer,bytes.byteOffset+8+6*k*n,3*n);
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(points,x=>x/16000),3));
 g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(tex,x=>x/16000),2));
 g.setIndex(new T.BufferAttribute(indices,1));g.computeVertexNormals();
 return g
});
// Skin lets sunlight a little way in. At the edge of a shadow the red part
// carries furthest, which keeps a face from looking carved out of clay. Hair
// is lit along its strands in two bands of sheen, not across them.
const direct=T.ShaderChunk.lights_physical_pars_fragment,lambert='reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
if(!direct.includes(lambert))throw Error('Three.js direct lighting has changed');
const lighting=direct.replace(lambert,`
	if(fleshy>.5){
	  const vec3 reach=vec3(.42,.155,.068);
	  irradiance=directLight.color*clamp((dot(geometryNormal,directLight.direction)+reach)/(1.+reach),0.,1.);
	}
	${lambert}
	if(tressy>.5){
	  vec3 halfway=normalize(directLight.direction+geometryViewDir);
	  float a=dot(normalize(strandAlong+geometryNormal*(strandLean-.1)),halfway);
	  float b=dot(normalize(strandAlong+geometryNormal*(strandLean+.14)),halfway);
	  float facing=clamp(.3+.7*dot(geometryNormal,directLight.direction),0.,1.);
	  reflectedLight.directSpecular+=directLight.color*facing*(vec3(.06)*pow(max(0.,1.-a*a),70.)+vec3(.05,.033,.02)*pow(max(0.,1.-b*b),14.));
	}`);
// The first texture coordinate says what a vertex belongs to, in steps of 64:
// woven cloth, skin, an eye or hair. What is left over places it there.
export function portrait(s,m){
 s.uniforms.portraits={value:m.tex.faces};
 s.uniforms.weave={value:m.tex.linenform};
 s.uniforms.lightingWave=lamps;
 s.uniforms.tentLights=m.tentLights;
 s.fragmentShader=spill+`uniform sampler2D portraits,weave;uniform vec3 tentLights[4];
  float fleshy=0.,tressy=0.,strandLean=0.;vec3 strandAlong=vec3(0.,1.,0.);
  // The directions in which the two texture coordinates grow across a surface.
  mat3 surfaceFrame(vec3 at,vec3 n,vec2 uv){
    vec3 q0=dFdx(at),q1=dFdy(at);vec2 s0=dFdx(uv),s1=dFdy(uv);
    vec3 a=cross(q1,n),b=cross(n,q0);
    vec3 t=a*s0.x+b*s1.x,u=a*s0.y+b*s1.y;
    float size=max(dot(t,t),dot(u,u));
    float k=size==0.?0.:inversesqrt(size);
    return mat3(t*k,u*k,n);
  }
 `+s.fragmentShader
  .replace('#include <lights_physical_pars_fragment>',lighting)
  .replace('#include <map_fragment>',`
    float part=max(0.,floor(vMapUv.x/64.+.008));
    bool exposed=part==1.,ocular=part==2.,tress=part==3.;
    vec2 st=vMapUv-vec2(64.*part,0.);
    vec3 fibre=texture2D(map,st*5.).rgb;
    vec3 tint=texture2D(portraits,st).rgb;
    vec3 cloth=mix(vec3(.87),fibre*vec3(1.94,2.32,2.58),.72);
    // Slope of the scanned threads in red and green, their height in blue.
    vec3 thread=texture2D(weave,st*5.).rgb;
    float seen=1.-smoothstep(.0006,.0038,length(fwidth(st)));
    // Authentic Odisha handloom warp/weft slub variation and subtle woven kumbha hem detail
    float warpSlub=.94+.12*sin(st.x*420.+thread.r*5.)*cos(st.y*380.+thread.g*5.);
    float loomBand=smoothstep(.88,.94,fract(st.y*3.2))*smoothstep(.3,.7,sin(st.x*160.));
    cloth*=mix(1.,warpSlub,.65*seen)*(1.+seen*(thread.b-.5)*.58);
    cloth*=mix(vec3(1.),vec3(1.09,1.02,.89),loomBand*.28*seen);
    vec2 p=st*vec2(8192.,4096.);
    float pores=fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));
    float close=1.-smoothstep(.72,2.2,length(fwidth(p)));
    tint*=vec3(.96,.995,1.04)*(1.+close*(pores-.5)*.28);
    vec3 surface=exposed?tint*vec3(1.04,.995,1.01):cloth;
    if(exposed){
      fleshy=1.;
      // Brows, hair by hair, along the ridge above each eye. They are placed
      // on the skin's own map: across the face from its centre line, then down it.
      vec2 q=vec2(fract(st.x*2.),st.y);
      float t=(abs(q.y-.4831)-.0163)/.0387;
      if(t>-.2&&t<1.15&&abs(q.x-.8225)<.012){
        float f=clamp(t,0.,1.);
        float ridge=.821-.0034*sin(3.1416*f)*(1.-f)+.0063*f*f*f;
        float across=(q.x-ridge)/mix(.0041,.0015,smoothstep(.15,1.,f));
        float hairs=fract(sin(floor((q.y*sign(q.y-.4831)*.8+q.x*1.9)*2300.)*37.13)*9631.7);
        float brow=(1.-smoothstep(.45,1.,abs(across)))*smoothstep(-.14,.1,t)*(1.-smoothstep(.88,1.1,t));
        vec3 dark=mix(vec3(.03,.022,.017),vec3(.21,.19,.17),step(.5,st.x));
        surface=mix(surface,dark*(.7+.6*hairs),brow*(.5+.5*hairs));
      }
    }
    if(ocular){
      // The front of the eyeball, from -1 to 1 across it and in true proportion.
      vec2 e=(st-.5)/.49*vec2(1.,.876);
      float r=length(e),turn=atan(e.y,e.x);
      float ray=.5+.5*sin(turn*41.+2.6*sin(turn*9.)+r*23.);
      float fleck=fract(sin(floor(turn*31.83+6.)*12.9898)*43758.5453);
      vec3 iris=mix(vec3(.105,.052,.022),vec3(.33,.19,.085),smoothstep(.12,.33,r)*(.3+.7*ray)*(.55+.45*fleck));
      iris*=1.-.72*smoothstep(.26,.345,r);
      iris=mix(vec3(.006),iris,smoothstep(.095,.118,r));
      vec3 white=mix(vec3(.43,.4,.37),vec3(.2,.15,.13),smoothstep(.36,.9,r));
      white*=1.-.1*(1.-smoothstep(.2,.8,abs(sin(turn*5.+r*9.))))*smoothstep(.45,.9,r);
      surface=mix(iris,white,smoothstep(.335,.36,r));
      // The upper lid and its lashes keep the top of the eye in shade.
      surface*=mix(1.,.42,smoothstep(-.05,.62,e.y));
    }
    if(tress){
      // One tone and one tilt for each lock, and a finer one for each strand.
      float lock=fract(sin(floor(st.x*230.)*91.7)*43758.5453),fine=fract(sin(floor(st.x*900.)*17.31)*24634.63);
      strandLean=(lock-.5)*.3+(fine-.5)*.22;
      surface=vec3(.6+.75*lock*fine);
      if(st.x<1.){
        // Along the brow the strands begin at different heights.
        float front=clamp(-1.7*sin(6.2832*(st.x-.01)/.98),0.,1.);
        if(front>.02&&smoothstep(.5,.64,st.y)<mix(lock,fine,.6)*front)discard;
      }
    }
    diffuseColor.rgb*=surface;
  `)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    // Natural matte-satin human skin (no plastic vinyl shine), crisp wet cornea, fibrous handloom cloth
    roughnessFactor=exposed?clamp(.58+.14*tint.g+(pores-.5)*.08,.50,.78):ocular?.065:tress?.88:clamp(.86-(thread.b-.5)*.14,.74,.96);
  `)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(exposed){
     vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
     vec3 a=cross(dy,normal),b=cross(normal,dx);
     float det=dot(dx,a);
     vec2 diff=vec2(dFdx(tint.g),dFdy(tint.g));
     normal=normalize(normal-.00059*sign(det)*(diff.x*a+diff.y*b)/max(abs(det),1.e-11));
    }else if(tress){
     mat3 lay=surfaceFrame(-vViewPosition,normal,vec2(fract(st.x),st.y));
     strandAlong=lay[1];tressy=1.;
     normal=normalize(normal+lay[0]*strandLean*.5);
    }else if(!ocular){
     // The scanned weave, until its threads fall below a pixel.
     mat3 lay=surfaceFrame(-vViewPosition,normal,st);
     normal=normalize(lay*vec3((thread.xy*2.-1.)*(1.35*seen),1.));
    }
  `)
  .replace('#include <opaque_fragment>',`
    vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 worldN=(vec4(normal,0.)*viewMatrix).xyz;
    float ndvC=max(0.,dot(normal,normalize(vViewPosition)));
    float rim=pow(1.-ndvC,2.2);
    // Warm human skin translucency & shadow lift; crisp wet-cornea catchlight on eyes;
    // soft grazing microfiber fuzz (Charlie sheen) on handloom silk-cotton folds.
    if(exposed)outgoingLight+=diffuseColor.rgb*(vec3(.095,.034,.014)*rim+vec3(.032,.011,.004));
    else if(ocular){
      vec3 eyeR=reflect(-normalize(vViewPosition),normal);
      float catchlight=pow(max(0.,dot(eyeR,normalize(vec3(.35,.68,.62)))),96.)*.95;
      outgoingLight+=vec3(1.,.96,.90)*catchlight+vec3(.12,.16,.22)*pow(1.-ndvC,3.);
    }
    else if(part<1.)outgoingLight*=1.+.42*pow(1.-ndvC,2.8);
    #if NUM_HEMI_LIGHTS > 0
    if(tress){
      float c=dot(normalize(strandAlong+normal*strandLean),normalize(hemisphereLights[0].direction+normalize(vViewPosition)));
      outgoingLight+=hemisphereLights[0].skyColor*(.016*pow(max(0.,1.-c*c),9.));
    }
    #endif
    // Project the nearest wick onto moving skin and folded linen. Normal
    // directions keep the unlit side in shadow as the porter turns.
    if(worldP.z>14.&&worldP.z<73.){
       float side=sign(worldP.x-12.);
       vec3 closest=vec3(12.+side*2.94,5.314,clamp(worldP.z,28.13,52.1));
       if(worldP.z>55.)closest=vec3(12.+side*2.62,6.47,60.66);
       float facing=smoothstep(-.37,.935,dot(worldN,normalize(closest-worldP)));
       vec3 light=warmth(worldP)*(.224+1.27*facing+.38*rim);
       if(worldP.z>60.){
         for(int i=0;i<4;i++){
           vec3 d=tentLights[i]-worldP;
           float direct=smoothstep(-.23,.85,dot(worldN,normalize(d)));
           light+=vec3(.457,.201,.065)*(.134+.851*direct)/(.395+dot(d,d));
         }
       }
       outgoingLight+=light*(diffuseColor.rgb+vec3(.034,.029,.023)*rim);
    }
    #include <opaque_fragment>
   `)
}
export function actorMaterial(m){
 const mat=new T.MeshStandardMaterial({map:m.tex.linen,roughness:.77,vertexColors:true,side:T.DoubleSide});
 // Skin is lit a little past the edge of the sun, so it asks for its shadow there as well.
 mat.defines={...mat.defines,THIN_SHEET:1};
 mat.onBeforeCompile=s=>portrait(s,m);
 return mat
}
const balls={};
// Tell the shader what the ball just added is: 2 an eye, 3 hair. `at` gives
// the two numbers it needs at each vertex, from the unit ball's place and its
// own coordinates round and down.
function label(b,from,segs,code,at){
 const {position:p,uv}=(balls[segs]??=new T.SphereGeometry(1,segs,Math.max(4,Math.floor(segs*.64)))).attributes;
 for(let i=from;i<b.size;i++){
   const j=i-from,[u,w]=at(p.getX(j),p.getY(j),uv.getX(j),uv.getY(j));
   b.buf[i*11+9]=code*64+u;b.buf[i*11+10]=w
 }
}
const tuft=(b,from,segs)=>label(b,from,segs,3,(x,y,u,w)=>[1.01+.98*u,w]);
export function citizen(b,x,y,z,yaw,scale,cloth,skin,role=''){
 const sister=role==='sister',elder=role==='keeper',load=role==='porter',pose=elder?2:load?1:0;
 const phase=x*75.13+z*26.21+yaw*6.006;
 const trim=sister?0xf4bd6c:sin(phase*5)>.12?0x972a1b:0xe9b960;
 const sash=sister?0xb32730:elder?0xe6752a:cos(phase*1.85)>.34?0x973728:0xf0d69a;
 const coat=sister?0x7d232b:elder?0xba5925:sin(phase*8)>.17?col(cloth,.96):0xe2cca1;
 const pigment=col(coat,.98),tone=col(0xffffff,sister?1.08:elder?1.01:.81+.216*sin(phase)+.07*cos(phase*13));
 const first=b.size;
 // Record which part of the body each run of vertices belongs to, for the skeleton.
 let mark=b.size;
 const tag=(kind,i,j)=>{if(b.size>mark)(b.rig??=[]).push([kind,mark,b.size,i,j,first]);mark=b.size};
 b.frame(x,y,z,yaw,scale);
 b.add(bodies[pose],0,0,0,1,1,1,0xffffff,null,false);tag('body');
 const {position:p}=bodies[pose].attributes;
 for(let i=0;i<n;i++){
   const k=(i+first)*11,skin=b.buf[k+9]<1.5;
   const Y=p.getY(i),X=p.getX(i),Z=p.getZ(i);
   if(skin){
     b.buf[k+9]=64+(elder?.5:0)+b.buf[k+9]*.5;
     if(sister&&Y>1.454){
       // Keep the eyes and hairline registered to their own meshes.
       const jaw=smooth(1.462,1.497,Y)*(1-smooth(1.506,1.584,Y));
       b.buf[k]-=.147*X*jaw;
       b.buf[k+2]-=.0046*jaw;
     }
     const occ=Y<.2?.64+Y*1.8:Y>1.44&&Y<1.491?.72:1;
     b.buf[k+6]=tone.r*occ;b.buf[k+7]=tone.g*occ;b.buf[k+8]=tone.b*occ
   }else{
     const crease=sin(Y*62+sin(X*16+Y)+Z*16)+.46*sin(Y*142+Z*19-X*34);
     const bias=(crease*.0026+.008)*smooth(.004,.042,1.447-Y);
     const norm=bodies[pose].attributes.normal;
     const dx=norm.getX(i),dz=norm.getZ(i);
     b.buf[k]+=bias*scale*(cos(yaw)*dx+sin(yaw)*dz);b.buf[k+2]+=bias*scale*(cos(yaw)*dz-sin(yaw)*dx);
     b.buf[k+9]=X+.47*Z;b.buf[k+10]=Y;
     const light=(.91+.078*crease)*(.81+.19*smooth(.94,1.1,Y));
     b.buf[k+6]=pigment.r*light;b.buf[k+7]=pigment.g*light;b.buf[k+8]=pigment.b*light
   }
 }
 // Bind the short sleeves to the exact arm contours of all three poses.
 // Join the two layers so a raised arm never exposes the inside of the shirt.
 const seam=bodies[pose].attributes.normal;
 const point=i=>v().fromBufferAttribute(p,i);
 const rolled=i=>{
   const n=v().fromBufferAttribute(seam,i);
   return point(i).addScaledVector(n,.0086)
 };
 for(const [i,j] of edgePairs){
   const A=rolled(i),B=rolled(j);
   b.face(point(i),point(j),B,A,col(coat,.64));
   if(p.getY(i)<1.41||Math.abs(p.getX(i))>.138)b.beam(A,B,.0041,trim,.0041,5);
   tag('pair',i,j)
 }
 // Lay the weave on in metres, by the width and the drop of each piece
 // measured along its middle.
 const along=(f,n)=>{
   let d=0,a=f(0);
   for(let i=1;i<=n;i++){const q=f(i/n);d+=Math.hypot(q[0]-a[0],q[1]-a[1],q[2]-a[2]);a=q}
   return d
 };
 function surface(nx,ny,at,c){
   const wide=along(u=>at(u,.5),nx),drop=along(t=>at(.5,t),Math.max(2,ny));
   const g=grid(nx,ny,(u,t)=>{const q=at(u,t);return [q[0],q[1],q[2],undefined,u*wide,t*drop]});
   b.add(g,0,0,0,1,1,1,c,null,false);g.dispose()
 }
 // Wound lower garment. A second panel crosses the waistband and creates
 // a real overlapping edge running down into the accordion pleats.
 const hem=sister?.097:elder?.109:.204+.05*sin(phase*5.21);
 function fold(u,t,extra=0){
   const a=TAU*u,swirl=a+.166*sin(t*2+a*3)+.183*sin(phase)*t;
   const crease=.011*sin(13*swirl)+.005*sin(23*swirl)+.008*cos(6*swirl);
   const r=extra+crease*(1.1-.54*t);
   const h=hem+.039*sin(a*2+phase)+.018*cos(a+2);
   return [(mix(.222,.179,t)+r+.006*sin(PI*t))*sin(a),
      mix(h,.974+.015*sin(a+4),t),
      (.139+.031*(1-t)+r+.024*sin(PI*t))*cos(a)+.01]
 }
 // Adjacent woven stripes share the exact hem boundary. This avoids
 // z-fighting between a short trim strip and a curved base panel.
 const bands=[0,.029,.056,.083,.094,.91,.921,1];
 for(let i=1;i<bands.length;i++){
   const a=bands[i-1],z=bands[i];
   surface(64,Math.max(1,Math.round((z-a)*14)),(u,t)=>fold(u,mix(a,z,t)),i%2?cloth:trim)
 }
 surface(16,16,(u,t)=>{
   const a=.426+.162*u-.042*t;
   const p=fold(a,t,.012+.009*cos(30*u+t*3));p[1]+=.057*u*(1-t);return p
 },col(cloth,.87));
 surface(52,8,(u,t)=>{
   const a=TAU*u,r=.004*cos(16*t+sin(a*5));
   return [(.203+r)*sin(a),.896+.085*t+.016*sin(a+2),(.166+r)*cos(a)+.01]
 },sash);
 tag('skirt');
 // Draped uttariya crosses one shoulder and passes round the back.
 surface(38,8,(u,t)=>{
   const a=TAU*u,r=.004*cos(t*17+a*.42);
   return [(.121-.053*t+r)*sin(a),1.398+.064*t+.014*cos(a),-.007+(.105-.04*t+r)*cos(a)]
 },col(coat,.764));
 tag('chest');
 const side=cos(phase*4)>-.25?1:-1;
 const drape=(u,t,lift=0)=>{
   const a=TAU*u,dy=cos(a);
   const w=(sister?.106:.068)*(2*t-1),x=side*(.014+.137*dy+w);
   const r=.177+.009*sin(22*t+sin(a*3))+.006*cos(8*a+2*t)+lift;
   return [x,1.169+.262*dy-w*.33, .006+(r-Math.pow(Math.abs(x),2)*.68)*Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),.55)]
 };
 surface(44,9,(u,t)=>drape(u,t),sash);
 for(const i of [.045,.87])surface(44,1,(u,t)=>drape(u,i+.059*t,.0025),trim);
 tag('torso');
 const hair=elder?0x443833:0x1d1512;
 // Eyes and ear ornaments. The shader draws the brows on the skin.
 const eyes=elder?1.595:1.601,depth=elder?-.09527:-.09928;
 for(const sign of [-1,1]){
   const cx=sign*.029;
   // The shader draws the iris, the pupil and the wet shine on one ball.
   const ball=b.size;
   b.egg(cx,eyes,depth,.0177,.0155,.01755,0xffffff,null,16);
   label(b,ball,16,2,(x,y)=>[.5+.49*x,.5+.49*y]);
   if(elder||sister||sin(phase)>.3){
     const loop=new T.TorusGeometry(.013,.002,5,13);
     b.add(loop,.072*sign,1.543,-.011,1,1.22,1,0xd79a43,[0,.64*sign,0],false);
     loop.dispose()
   }
 }
 const wrapped=!sister&&(elder||cos(phase*2.3)>-.16);
 const turban=elder?0xb83a12:cos(phase*4)>.15?cloth:0xddba87;
 // The cap of hair thins to single strands along the brow.
 let lock=b.size;
 b.egg(0,1.66,-.012,.079,.063,.104,hair,null,44);
 label(b,lock,44,3,(x,y,u,w)=>[.01+.98*u,w]);
 lock=b.size;b.egg(0,1.609,.035,.076,.082,.051,hair,null,14);tuft(b,lock,14);
 if(wrapped){
   b.egg(0,1.684,-.019,.097,.059,.116,turban,null,18);
   for(let i=0;i<5;i++){
     const a=i*.76+phase;
     surface(36,6,(u,t)=>{
       const f=TAU*u,w=.011*sin(PI*t)+.002*cos(f*7)+.007*sin(i*.93);
       return [(.091+w)*sin(f),1.624+.014*i+.037*t+.014*cos(f+a)+.014*(i%2?1:-1)*sin(f),(.112+w)*cos(f)-.02]
     },col(turban,.71+.092*i))
   }
 }else{
   // Oiled hair drawn back into a knot.
   lock=b.size;b.egg(0,1.637,.093,.057,.048,.05,hair,null,24);tuft(b,lock,24);
 }
 if(sister){
   // Centre part, curved locks over the temples and a jasmine-covered
   // braid drawn forward over the left shoulder.
   for(const side of [-1,1]){
     lock=b.size;
     b.egg(side*.045,1.657,-.018,.048,.078,.112,hair,[.173,0,side*.472],26);
     tuft(b,lock,26);
     for(let i=0;i<10;i++){
       const a=i*.156;
       b.egg(side*(.078+.013*sin(a)),1.546+.052*cos(a),.018-.106*sin(a),.009,.011,.009,i%4?0xfff1d9:0xfaac53)
     }
   }
   for(let i=0;i<35;i++){
     const t=i/34,a=t*23,dist=.029-.012*t;
     const x=-.13-.028*sin(PI*t)+.102*(1-smooth(0,.19,t));
     const z=.068-.229*smooth(0,.346,t);
     lock=b.size;
     b.egg(x+.008*cos(a),1.638-.54*t,z+.006*sin(a),dist,.035,dist,hair,[.37,-a,.337*cos(a)],11);
     tuft(b,lock,11);
     if(i%4===0)for(let k=-1;k<=1;k++)b.egg(x+k*.018,1.641-.54*t,z-.022,.012,.01,.011,k?0xffe3c1:0xfff8db)
   }
   // A pleated wrap continues the shoulder sash past the waist.
   const wrap=(u,t)=>{
     const w=(u-.5)*(.205+.176*t),rise=.017*cos(47*u+1.37*t)+.006*sin(t*12+u*17);
     return [w-.072+.082*t,1.425-.591*t+.047*u,-.162-.03*sin(t*PI)+rise+.14*w*w]
   };
   surface(46,18,wrap,sash);
   for(const j of [0,.04,.92,.965])surface(2,24,(u,t)=>wrap(j+.021*u,t),trim);
   b.egg(0,1.633,-.118,.005,.006,.003,0x972026,null,10);
   for(let i=0;i<17;i++){
     const a=TAU*i/17;
     b.egg(.06*cos(a),1.644+.046*sin(a),.105,.012,.011,.014,i%5===0?0xe34a59:0xffedcc,null,8)
   }
   for(const d of [-1,1]){
     b.egg(.082*d,1.531,-.012,.009,.012,.009,0xe9aa47,null,10);
     for(let k=0;k<4;k++)b.egg((.074+k*.005)*d,1.519,-.012,.003,.004,.004,0xffe7aa)
   }
   tag('head');
   for(let i=0;i<=34;i++){
     const a=i*PI/34;
     b.egg(.121*cos(a),1.424-.113*sin(a),-.005-.179*sin(a),.007,.008,.007,i%4?0xe3af61:0xf9dfad)
   }
   b.egg(0,1.29,-.184,.014,.022,.005,0xe9b95c,null,12);
   tag('chest')
 }
 if(elder){
   b.egg(0,1.626,-.123,.0048,.011,.002,0xd66d1b,null,10);
   const rng=dice(2741);
   // Brush individual curved whiskers along the jaw and upper lip.
   // Each root is set into the skin. The tips curl freely away from it.
   function strand(root,end,h,c,bow){
     let p=root,d=v(h,0,0);
     const angle=rng()*6,width=.0005+rng()*.0016;
     for(let k=1;k<=4;k++){
       const t=k*.25,u=root.clone().lerp(end,t);
       u.z-=sin(PI*t)*bow+sin(5*t+angle)*width;
       u.x+=sin(6*t+angle)*.002;
       const w=v(h*(1-t*.92),.00008*sin(angle),.00026*cos(angle)*(1-t));
       b.face(p.clone().sub(d),p.clone().add(d),u.clone().add(w),u.clone().sub(w),c,undefined,[.53+.45*t,.53+.45*t,.66+.39*t,.66+.39*t]);
       d=w;p=u
     }
   }
   for(let i=0;i<2500;i++){
     const a=(rng()-.5)*2.51,q=rng(),x=.061*sin(a);
     const y=1.511+.039*Math.pow(Math.abs(a)*.8,1.36)-.021*q+.003*(rng()-.5);
     const z=-.116+.019*a*a+.006*q+.004*rng();
     const root=v(x,y,z),end=v(x*(.7+.23*rng())+.007*(rng()-.5),y-(.024+rng()*.034)*(1.15-.56*a*a),z-.011+.013*rng());
     const grey=rng();
     strand(root,end,.00048+.00083*rng(),col(0xc9b89e,.058+.86*grey**2.6),.004+.008*rng())
   }
   for(const sign of [-1,1])for(let j=0;j<381;j++){
     const a=rng(),q=rng(),x=.023*a,y=1.541+.002*rng()-.011*a-.005*q;
     const root=v(x*sign,y,-.124+.009*a*a);
     strand(root,v((x+.004+.011*rng())*sign,y-.009-.02*a*rng(),-.128+.011*a+.005*rng()),.00049+rng()*.00062,
        col(0xab9d84,.086+.9*rng()**2.2),.003+rng()*.002)
   }
   tag('head');
   for(let i=0;i<=37;i++){
     const a=PI*i/37;
     b.egg(.135*cos(a),1.398-.184*sin(a),-.037-.125*sin(a),.0086,.0087,.0086,i%5===0?0xc48842:0x552d19)
   }
   tag('chest')
 }
 tag('head');
 b.frame()
}
// Build a modelled villager and bind it to the skeleton.
export function rigged(b,yaw=0){
 const tags=b.rig;b.rig=null;
 const g=b.build();
 if(yaw)g.rotateY(-yaw);
 return bind(g,tags)
}

// A small distant mesh per outfit keeps the complete flotilla affordable.
// Collapse within material and UV islands only. The close model retains every
// fingertip and fold. Variants share buffers across all seven ships.
export function simplify(source,far=false){
 const pos=source.attributes.position.data.array;
 const remap=[],fused=[],sums=[],out=[],cells=new Map(),origin=[];
 for(let i=0;i<pos.length;i+=11){
    const kind=Math.max(0,Math.floor(pos[i+9]/64)),q=far?(kind?12:8):(kind?37:21);
    const x=Math.round(pos[i]*q),y=Math.round(pos[i+1]*q),z=Math.round(pos[i+2]*q);
    const key=((x*128+y)*128+z)*4+kind;
    let j=cells.get(key);
    if(j===undefined){j=fused.length/11;cells.set(key,j);fused.push(...pos.subarray(i,i+11));sums.push(1);origin.push(i/11)}
    else{
      for(let k=0;k<9;k++)fused[j*11+k]+=pos[i+k];
      sums[j]++
    }
    remap.push(j)
 }
 for(let i=0;i<sums.length;i++)for(let j=0;j<9;j++)fused[i*11+j]/=sums[i];
 const ix=source.index.array;
 for(let i=0;i<ix.length;i+=3){
   const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]];
   if(a!==b&&b!==c&&a!==c)out.push(a,b,c)
 }
 const b=new Batch();b.buf=new Float32Array(fused);b.size=sums.length;b.index=out;
 const g=b.build();
 // Each merged vertex moves with the bones of the first vertex it replaced.
 for(const name of ['rigBones','rigWeights']){
   const from=source.attributes[name];if(!from)continue;
   const array=new Uint8Array(4*origin.length);
   origin.forEach((k,j)=>array.set(from.array.subarray(4*k,4*k+4),4*j));
   g.setAttribute(name,new T.BufferAttribute(array,4,from.normalized))
 }
 return g
}
const outfits=new Map();
function uniform(k,c){
 const key=k*16777216+c;
 if(!outfits.has(key)){
   const b=new Batch(),a=k*.619;
   citizen(b,0,0,0,a,1,c,0x915337);
   const g=rigged(b,a);
   outfits.set(key,[expressions(g),simplify(g),simplify(g,true)])
 }
 return outfits.get(key)
}
// Each crowd shares its body with every other crowd of the same dress, and
// adds one number a person: the seed of the loop they play. A sixth entry in
// an actor's row names that seed, to choose the loop by hand.
const seeded=(template,list)=>{
 const shape=new T.BufferGeometry();
 shape.setIndex(template.index);
 for(const name in template.attributes)shape.setAttribute(name,template.attributes[name]);
 shape.boundingBox=template.boundingBox;shape.boundingSphere=template.boundingSphere;
 shape.setAttribute('rigSeed',new T.InstancedBufferAttribute(Float32Array.from(list,([x,,z,,,seed])=>seed??Math.abs(x*5.31+z*.93)),1));
 return shape
};
// `lead` names one movement the whole group can be drawn into, and how far:
// {clip:{value:loop(name)},drawn:{value:0..1}}.
export function company(parent,m,time,actors,call=null,id=0,lead=null){
 const candidate=new T.Object3D(),poses=new T.Group();
 const set=call?[0xe3c693,0xa94d27,0xd8a441]:[0xe5a553,0xf1d8ae,0x9d3725,0xd7cd98,0x658a78];
 parent.add(poses);
 const live=s=>{
   s.uniforms.chronos=time;s.uniforms.signal=call||{value:50};s.uniforms.rigIdle=idle;
   s.uniforms.reunion=lead?.reunion||{value:0};
   if(lead){s.uniforms.drawn=lead.drawn;s.uniforms.rigLead=lead.clip}
 };
 const motion=lead?led:crowd;
 const actorsAt=[expressive(motion),motion].map((moves,level)=>{
   const name=(lead?'company-led':'company')+(level?'-far':''),mat=actorMaterial(m);
   mat.onBeforeCompile=s=>{portrait(s,m);live(s);pose(s,moves);if(!level)eyeContact(s)};
   mat.customProgramCacheKey=()=>name;
   return {mat,depth:shadow(name,moves,null,live),path:trail(moves,null,live)}
 });
 for(let i=0;i<set.length;i++){
   const list=actors.filter((a,j)=>(j+id)%set.length===i);
   if(!list.length)continue;
   const lod=new T.LOD(),templates=uniform(i,set[i]),origin=v();
   for(const [x,y,z] of list)origin.add(v(x,y,z));
   lod.position.copy(origin.divideScalar(list.length));
   // 3-tier character LOD: detailed expressive close-up (0-16m), mid silhouette
   // (16-42m), ultra-light distant crowd (>42m, ~1.2k tris, no motion-trail cost).
   const coarse=seeded(templates[1],list),distant=seeded(templates[2],list);
   for(let level=0;level<3;level++){
     const {mat,depth}=actorsAt[level?1:0];
     const geo=level===0?seeded(templates[0],list):level===1?coarse:distant;
     const actor=new T.InstancedMesh(geo,mat,list.length);
     actor.castShadow=level<2;actor.receiveShadow=true;actor.customDepthMaterial=depth;
     if(level===2)actor.userData.noMirror=true;
     if(level<2)follow(actor,actorsAt[1].path,level===0?coarse:distant,call?75:46);
     list.forEach(([x,y,z,angle,size],j)=>{
       candidate.position.set(x,y,z).sub(lod.position);
       candidate.rotation.y=angle;candidate.scale.setScalar(size);candidate.updateMatrix();
       actor.setMatrixAt(j,candidate.matrix)
     });
     actor.computeBoundingSphere();
     lod.addLevel(actor,level===0?0:level===1?(call?16:18):(call?44:42),.09)
   }
   poses.add(lod)
 }
 return poses
}

// Soft contact term at each foot, including under canopies where sunlight is
// blocked. The long directional shadow comes from the real light maps.
export function contacts(parent,count){
 const shape=new T.PlaneGeometry(1,1);shape.rotateX(-PI/2);
 const mat=new T.ShaderMaterial({
  vertexShader:`varying vec2 p;void main(){
   p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,fragmentShader:`varying vec2 p;void main(){
    float r=dot(p,p);gl_FragColor=vec4(.008,.005,.004,.4*exp(-5.34*r)+.1*max(0.,1.-r));
    #include <colorspace_fragment>
  }`,
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 });
 const patch=new T.InstancedMesh(shape,mat,count),point=new T.Object3D();
 patch.frustumCulled=false;parent.add(patch);
 return (i,x,y,z,yaw,width=.8,length=.75,tilt=0)=>{
   point.position.set(x,y+.007,z);point.rotation.set(tilt,yaw,0,'XYZ');
   point.scale.set(width,1,length);point.updateMatrix();patch.setMatrixAt(i,point.matrix);
   patch.instanceMatrix.needsUpdate=true
 }
}
