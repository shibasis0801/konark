import * as T from 'three';
import {v,Batch,TAU,cos,sin,dice,col} from './geometry.js';
import {lightLevel} from './firelight.js';

export function bellMetal(m){
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.84,roughness:.31,side:T.DoubleSide});
 metal.onBeforeCompile=s=>{
   s.uniforms.patina={value:m.tex.patina};
   s.uniforms.castgrain={value:m.tex.grain};
   s.uniforms.dusk=lightLevel;
   s.vertexShader='varying vec3 bell;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     bell=position;
   `);
   s.fragmentShader='varying vec3 bell; uniform sampler2D patina,castgrain;uniform float dusk;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
     vec2 pos=vec2(bell.x+.74*bell.z,bell.y-.61*bell.z);
     vec2 ring=vec2(bell.x*1.7+bell.z*.68,bell.y*7.31);
     float dross=texture2D(castgrain,pos*1.74).g;
     float rubbed=texture2D(castgrain,pos*.799).g;
     float pit=texture2D(castgrain,pos*12.52).g;
     float turn=cos(1539.*bell.y+dross*7.9)*(1.-smoothstep(.00064,.0031,fwidth(bell.y)));
     // Deep verdigris & temple-soot patina settling in hammered recesses
     float tarnish=(1.-smoothstep(.085,.175,rubbed*.68+dross*.32))*.82;
     float soot=smoothstep(.45,.88,pit)*tarnish;
     diffuseColor.rgb*=.72+1.08*dross+.48*pit+.075*turn;
     vec3 verdigris=mix(vec3(.038,.062,.042),vec3(.06,.042,.022),soot)*(.55+1.8*pit);
     diffuseColor.rgb=mix(diffuseColor.rgb,verdigris,tarnish);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     // Burnished lathe rims gleam smoothly (~0.15), while recessed patina stays matte (~0.78)
     roughnessFactor=clamp(.16+pit*.42-.07*dross+.54*tarnish+.05*turn,.14,.84);
   `).replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     metalnessFactor=mix(.88,.24,tarnish);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec2 scuff=texture2D(patina,pos*5.42).xy-.5;
     vec2 striae=texture2D(patina,ring).xy-.5;
     vec3 dev=mat3(viewMatrix)*vec3(scuff.x,turn*.024+striae.y*.74,scuff.y);
     normal=normalize(normal+.62*(dev-normal*dot(normal,dev)));
   `).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.072,.052,.028)*(1.-.42*max(0.,dusk-1.));
     #include <opaque_fragment>
   `)
 };
 return metal
}
function ring(b,y,r,t,c,n=48){
 const g=new T.TorusGeometry(r,t,7,n);
 b.add(g,0,y,0,1,1,1,c,[Math.PI*.5,0,0],false);g.dispose()
}
function turned(b,profile,c,n=64){
 const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),n);
 b.add(g,0,0,0,1,1,1,c,null,false);g.dispose()
}
export function tallLamp(b,x,y,z,scale){
 b.frame(x,y,z,0,scale);
 turned(b,[[0,.002],[.311,.002],[.321,.006],[.322,.041],[.314,.045],[.297,.052],
    [.281,.082],[.267,.089],[.256,.109],[.204,.124],[.188,.163],[.129,.181],[.11,.215],
    [.099,.229],[.11,.248],[.109,.269],[.071,.309],[.052,.354],[.044,.913],[.061,.947],
    [.101,.971],[.197,1.007],[.29,1.041],[.346,1.076],[.343,1.093],[.318,1.103],
    [.294,1.087],[.257,1.057],[.084,1.025],[0,1.022]],0xbd7731);
 for(const [h,r,t] of [[.048,.308,.009],[.108,.252,.008],[.173,.142,.012],[.217,.111,.007],
    [.25,.11,.008],[.282,.09,.009],[.387,.062,.011],[.715,.055,.008],[.796,.055,.008],
    [.844,.054,.006],[.945,.069,.012],[1.049,.298,.008],[1.092,.343,.009]])ring(b,h,r,t,0xe1a747);
 for(let j=0;j<3;j++){
    const h=.418+j*.082;
    turned(b,[[.052,h-.036],[.079,h-.019],[.094,h-.009],[.098,h+.009],[.077,h+.021],[.054,h+.038]],0xb06a22,32);
    ring(b,h,.099,.004,0xf3cc77,32)
 }
 for(let k=0;k<48;k++){
   const a=TAU*k/48;
   b.egg(.287*sin(a),.075,.287*cos(a),.013,.027,.009,k%3?0xdb9f45:0x9e5b24,[.47,a,.03,'YXZ'],6);
   b.egg(.314*sin(a),1.065,.314*cos(a),.013,.015,.013,0xd19c54,null,6)
 }
 for(let j=0;j<8;j++){
    const a=TAU*j/8;
    b.egg(.324*sin(a),1.083,.324*cos(a),.044,.014,.081,0xbb7633,[-.156,a,.044,'YXZ'],12);
    b.egg(.337*sin(a),1.097,.337*cos(a),.017,.009,.048,0xe3b568,[-.156,a,0,'YXZ'],9)
 }
 b.cyl(0,1.083,0,.281,.287,.005,0x48270f,60);
 ring(b,1.086,.286,.0036,0xdf9f4e);
 turned(b,[[.09,1.074],[.051,1.101],[.032,1.116],[.025,1.141],[.012,1.15],[0,1.152]],0xb17731,24);
 b.beam(v(0,1.134,0),v(.009,1.194,.004),.009,0x342111,.006,8);
 b.frame()
}
export function clayLamp(b,x,y,z,r){
 b.frame(x,y,z,0,r/.187);
 turned(b,[[0,0],[.078,.001],[.082,.018],[.093,.057],[.131,.089],[.158,.112],[.184,.149],[.182,.157],[.173,.162],[.164,.151],[.145,.123],[.12,.105],[0,.08]],0x9d5228,22);
 ring(b,.149,.182,.0055,0xca833e,24);
 b.cyl(0,.139,0,.154,.162,.004,0x391d11,24);
 b.beam(v(0,.141,0),v(.009,.188,0),.008,0x281a14,.005,7);
 b.frame()
}
export function oilBowl(parent,brass,m,clock={value:0}){
 const cup=new Batch(),oil=new Batch();
 turned(cup,[[0,-.034],[.038,-.034],[.056,-.031],[.066,-.023],[.097,.004],[.109,.018],[.116,.031],[.121,.035],[.121,.04],[.115,.042],[.109,.037],[.105,.026],[.092,.009],[.063,-.016],[0,-.026]],0xba752c,112);
 for(const [y,r,t] of [[-.027,.061,.0028],[.011,.103,.0019],[.023,.113,.0022],[.028,.116,.0012],[.039,.12,.0024]])ring(cup,y,r,t,0xeeb969,112);
 for(let j=0;j<91;j++){
    const a=TAU*j/91;
    cup.egg(.108*sin(a),.017,.108*cos(a),.0029,.0047,.0023,j%3?0xd2a453:0xd7a152,[.538,a,.02,'YXZ'],7)
 }
 turned(oil,[[0,.033],[.097,.033],[.108,.0336],[.111,.0354]],0x361907,96);
 const rng=dice(3509);
 for(let j=0;j<9;j++){
    const a=rng()*TAU,d=.037+rng()*.064;
    oil.egg(sin(a)*d,.03319,cos(a)*d,.0006+rng()*.002,.0004,.0017,col(0xb7791f,.48+rng()*.56),null,7)
 }
 for(let k=0;k<3;k++)for(let j=0;j<11;j++){
   const at=t=>v(.012+.0041*sin(k*2.094+t*6),.033+.0041*t,.029-.00171*t+.0041*cos(k*2.094+t*6));
   cup.beam(at(j),at(j+1),.0039,j>6?0x2c150a:0x88623c,.0038,8)
 }
 // Glossy dark sesame oil with concentric capillary ripples, amber meniscus and live flame mirror reflection
 const mat=new T.MeshStandardMaterial({roughness:.048,vertexColors:true,side:T.DoubleSide,metalness:.06});
 mat.onBeforeCompile=s=>{
    s.uniforms.beaten={value:m.tex.patina};
    s.uniforms.oilTime=clock;
    s.vertexShader='varying vec3 oilPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      oilPos=position;
    `);
    s.fragmentShader='varying vec3 oilPos; uniform sampler2D beaten; uniform float oilTime;\n'+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 fromWick=oilPos.xz-vec2(.012,.024);
      float wr=length(fromWick);
      vec2 wDir=fromWick/max(wr,.0005);
      float ripple=cos(wr*195.-oilTime*5.8)*exp(-wr*16.)*.065+sin(oilPos.x*110.+oilTime*2.4)*cos(oilPos.z*125.-oilTime*1.9)*.018;
      vec2 q=texture2D(beaten,oilPos.xz*9.+oilTime*.04).xy-.5;
      normal=normalize(normal+vec3(wDir.x*ripple+q.x*.045,0.,wDir.y*ripple+q.y*.045));
    `).replace('#include <opaque_fragment>',`
      vec2 fw=oilPos.xz-vec2(.012,.024);
      float rW=length(fw);
      float flick=.92+.08*sin(oilTime*11.3)+.05*cos(oilTime*19.7);
      // Warm glowing amber oil meniscus hugging the wick & rim + crisp dancing flame reflection
      float meniscus=exp(-rW*26.)*.85+smoothstep(.085,.11,length(oilPos.xz))*.28;
      vec3 reflDir=reflect(-normalize(vViewPosition),normal);
      float mirrorFlame=exp(-rW*13.)*(.45+.55*smoothstep(.2,.92,abs(reflDir.y)));
      float ringSpark=pow(max(0.,sin(rW*195.-oilTime*5.8)),6.)*exp(-rW*18.);
      outgoingLight+=flick*(vec3(1.15,.46,.07)*meniscus+vec3(1.9,.86,.22)*(mirrorFlame*.38+ringSpark*.35));
      #include <opaque_fragment>
    `)
 };
 oil.put(parent,mat,false,false);cup.put(parent,brass,false,false)
}
