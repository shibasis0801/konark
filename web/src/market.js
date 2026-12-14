import * as T from 'three';
import {Batch,grid,v,mesh,at,dice,col,sin,cos,PI,TAU,smooth,clamp} from './geometry.js';
import {panels} from './detail.js';
import {clayLamp} from './metal.js';
import {market as stalls} from './plan.js';
import {translucent} from './thin.js';
export {stalls};

// The seam and the printed border follow the woven coordinates through
// each fold. Wind is zero at tied edges and greatest along the loose hem.
export function dyedCotton(m,time){
 const cotton=new T.MeshStandardMaterial({vertexColors:true,map:m.tex.linen,bumpMap:m.tex.linen,
   bumpScale:.0066,roughness:.868,side:T.DoubleSide});
 cotton.onBeforeCompile=s=>{
   s.uniforms.breeze=time;
   s.vertexShader='uniform float breeze;varying vec2 thread;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     thread=uv;
     float wind=sin(position.x*3.59+position.z*.78+breeze*2.97)+.51*sin(position.z*3.1-breeze*4.05);
     float freeEdge=smoothstep(1.69,2.17,abs(position.z))*smoothstep(1.7,2.47,position.y);
     float flex=smoothstep(0.,.58,3.32-abs(position.x));
     transformed.y+=wind*flex*freeEdge*.043;
     transformed.z+=wind*flex*freeEdge*.067;
   `);
   s.fragmentShader='varying vec2 thread;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     vec2 t=thread;
     vec3 fiber=texture2D(map,t*1.37).rgb;
     float rinse=texture2D(map,t*.222+vec2(.239,.72)).g;
     float crossing=abs(fract(t.x*1.35)-.5);
     float welt=1.-smoothstep(.009,.018,crossing);
     float hem=abs(t.y-.12);
     float edge=abs(hem-.097);
     float line=1.-smoothstep(.003,.009,edge);
     vec2 repeatCell=abs(fract(vec2(t.x*7.4,t.y*8.5))-.5);
     float rhombus=abs(repeatCell.x+repeatCell.y-.277);
     float block=(1.-smoothstep(.028,.078,rhombus))*(1.-smoothstep(.054,.077,hem));
     float border=max(max(line,block),.84*(1.-smoothstep(.002,.006,abs(edge-.022))));
     diffuseColor.rgb*=mix(1.,1.78,border)*(.86+rinse*.66)*(vec3(.38)+1.24*fiber);
     diffuseColor.rgb*=1.-.29*welt;
     diffuseColor.rgb+=vec3(.27,.139,.048)*border*(.38+fiber.g);
   `).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.074,.045,.028);
     #include <opaque_fragment>`)
 };
 return translucent(cotton,{pass:.62,tint:[1.12,1.,.8]})
}

export function marketStall(stage,m,cotton,earthen,brass,seed,x,y,z,pots){
 const rnd=dice(75132+997*seed),root=at(stage,x,y,z);
 const post=new Batch(1.67),cargo=new Batch(.61),reed=new Batch(.38),metal=new Batch(),textile=new Batch(.63);
 const canopy=[0x386f75,0xaf5c35,0xb07b40,0x6c3d36][seed];
 const shades=[0xd5b472,0x8d3020,0x375f64,0x61282b,0x32455c,0xbe8245,0xd4bb8a];
 const cords=0xab8958;
 function rope(b,a,c,r,sag,color=cords,n=10){
    let p=a;
    for(let j=1;j<=n;j++){
       const t=j/n,q=a.clone().lerp(c,t);q.y-=4*sag*t*(1-t);
       b.beam(p,q,r,color,r,5);p=q
    }
 }
 function ring(b,x,y,z,R,r,color,n=24){
    const g=new T.TorusGeometry(R,r,5,n);
    b.add(g,x,y,z,1,1,1,color,[PI/2,0,0],false);
    g.dispose()
 }
 // Lashings wrap split bamboo, including the high ridge support.
 for(const i of [-1,1]){
   for(const j of [-1,1]){
     const X=i*3.23,Z=1.88*j;
     post.cyl(X,1.301,Z,.087,.052,3.385,0xcb9765,10);
     for(let k=0;k<7;k++)post.cyl(X,.29+.347*k,Z,.083-k*.002,.078-k*.002,.025,0xbf7f43,9);
     post.beam(v(X,2.08,Z),v(X-.79*i,2.91,Z),.043,0xc99758,.045,8);
     for(let k=0;k<7;k++)ring(reed,X,2.76+k*.03,Z,.084+.008*sin(k),.017,0xcba877,12);
     post.beam(v(X,2.883,Z),v(0,3.583,Z),.048,0xf3ce9a,.049,8);
     rope(reed,v(X,3.105,Z),v(X+.57*i,.066,Z+.12*j),.013,.033)
   }
   post.beam(v(i*3.23,2.774,-2.023),v(i*3.23,2.774,2.12),.067,0xa58054,.047,9)
 }
 post.beam(v(0,3.592,-2.11),v(0,3.592,2.28),.076,0xa67e57,.061,9);
 const roof=(u,t)=>{
   const q=u*2-1,h=Math.abs(q),flow=sin(t*PI),drop=smooth(.915,1,t);
   const line=sin(PI*h),slack=.27+.095*sin(2.4+seed*1.71+q);
   const ripple=.027*sin(34*q+flow*2)+.013*cos(q*66+flow*4+seed);
   const X=q*(3.414-.082*flow)+.047*flow*sin(7*q+seed);
   const Y=3.718-h*.751-line*slack*smooth(.07,.43,t)*(1-smooth(.68,.954,t))-(.136+line*.112)*flow+(.34+line)*ripple
      -drop*(.218+.176*line+.073*sin(11*q)+.054*seed);
   const Z=4.55*t-2.161+.083*line+drop*(.103*ripple-.107)+.051*sin(q*9+seed);
   return [X,Y,Z,col(canopy,.787+.275*line+.076*sin(16*q+seed)+3.3*ripple),u*6.88,(1-t)*4.55]
 };
 mesh(root,grid(158,48,roof),cotton).userData.awning=true;
 for(const side of [-1,1]){
   const anchor=side<0?.021:.979;
   // Sun and rain drape on the outward wall. The central route stays open.
   if((seed<2?1:-1)===side){
     const curtain=grid(63,34,(u,t)=>{
       const k=.94-.934*u,row=roof(anchor,k),arch=sin(PI*u);
       return [row[0]+side*(.162*arch+.056*sin(u*31+2*t)+.19*t),
         row[1]-(1.87+.52*arch+.31*sin(4*u+seed))*t,
         row[2]+.09*sin(t*2.52+14*u),col(shades[(seed+5)%7],.82+.194*cos(u*31+t)),4.2*u,(1-t)*2.27]
     });
     mesh(root,curtain,cotton)
   }
 }
 // A line of different lengths of dyed cotton, hung through loops.
 post.beam(v(-3.21,2.485,-1.63),v(3.21,2.485,-1.63),.035,0xbe8b57,.035,7);
 for(let j=0;j<5;j++){
   const lx=(j-2)*1.05-.22;
   const length=.78+.171*rnd()+.576*(1+cos(j*1.28)),w=.39+.478*rnd();
   const g=grid(21,17,(u,t)=>{
     const b=u-.5,q=sin(4*b+seed+2.81*j);
     return [lx+w*b+.077*t*q,2.5-t*length-t*.051*q,-1.57+.068*sin(u*21+t*1.78)+.11*t*t,
       col(shades[(seed+j+2)%7],.78+.19*sin(u*21+t*1.78)),u*w,(1-t)*length]
   });
   textile.add(g,0,0,0,1,1,1,shades[(seed+j+2)%7],null,false);g.dispose();
 }
 // Split planks, an uneven apron and two braced trestles.
 for(let j=0;j<6;j++)post.box(0,.687,.342+.221*j,5.326+.068*rnd(),.102,.216,0xe0be93,[0,.004*sin(j),0]);
 for(const a of [-1,1]){
   for(const side of [-1,1]){
     post.beam(v(2.251*a,-.35,.921+.68*side),v(2.251*a,.652,.921-.41*side),.085,0xa68055,.074,8);
     post.beam(v(2.34*side,-.36,.931+.461*a),v(.66*side,.598,.931+.461*a),.048,0xa7835b,.044,7)
   }
   post.box(2.25*a,.589,.921,.173,.134,1.56,0xd2995c)
 }
 for(let j=0;j<2;j++){
   const X=j?1.671:-1.982;
   const g=grid(35,33,(u,t)=>{
     const X1=X+(u-.5)*(j?.915:.711),k=Math.max(0.,t-.58);
     return [X1+.043*k*sin(13*u),.754-1.29*k-.009*sin(17*u),.617+1.836*Math.min(.558,t)+.084*sin(k*5.55)+k*.097*sin(17*u),
       col(0xffffff),u,(1-t)*1.89]
   });
   textile.add(g,0,0,0,1,1,1,shades[(1+seed+j*3)%7],null,false);g.dispose()
 }
 // Tapered baskets. Reeds alternate inside and outside the warp.
 function basket(X,Y,Z,R,H,goods){
   const n=28,layers=H>.4?12:7;
   const rib=(u,t,a)=>v(X+u*sin(a),Y+t*H,Z+u*cos(a));
   const edge=t=>R*(.68+.32*t+.054*sin(PI*t));
   for(let j=0;j<n;j++){
     const a=TAU*j/n,b=TAU*(j+1)/n;
     reed.face(rib(edge(0),0,a),rib(edge(0),0,b),rib(edge(1),1,b),rib(edge(1),1,a),col(j%2?0x996131:0xaf8046,.61+.4*rnd()),null,[.28,.29,1.1,1.22]);
     if(j%2===0)reed.beam(rib(edge(0)+.003,0,a),rib(edge(1)+.003,1,a),.0073,0xecc786,.0086,4)
   }
   for(let h=0;h<layers;h++){
     const t=h/layers,r=edge(t),w=.27/layers;
     for(let j=0;j<n;j++){
        const a=TAU*j/n,b=TAU*(j+1)/n,d=(h+j)%2?.006:-.006;
        reed.face(rib(r+d+.005,t,a),rib(r-d+.005,t,b),rib(r-d+.006,t+w*2,b),rib(r+d+.006,t+w*2,a),col(0xe3b477,.766+rnd()*.4))
     }
   }
   ring(reed,X,Y+H,Z,R,.015,0xc5975b);
   ring(reed,X,Y+H-.024,Z,R,.009,0x714322);
   const tones=[0xc88b2c,0x69782a,0xa04e21,0x593927,0xc59151];
   const top=Y+H*.95,base=tones[goods];
   cargo.cyl(X,top-.041,Z,R*.872,R*.954,.072,col(base,.69),24);
   for(let k=0;k<46;k++){
     const t=k/46,a=k*2.39996,rad=Math.sqrt(t)*R*.817,sz=R*(.112+.087*rnd());
     const off=.31*R*(1-t)+sz*.343;
     cargo.egg(X+rad*cos(a),top+off,Z+rad*sin(a),sz,sz*(goods===1?1.2:.843),sz*1.13,col(base,.59+rnd()*.8),[.48,a,rnd()],7)
   }
 }
 for(let j=0;j<5;j++){
    const dir=seed%2?1:-1;
    const X=dir*(j-2)*1.012;
    if(j===1||j===3){
       pots(cargo,X-.134,.762,.824,.89+rnd()*.38);
       pots(cargo,X+.254,.766,1.283,.46+.21*rnd())
    }else basket(X,.769,1.087,.385-.06*rnd(),.213+.108*rnd(),(seed+j)%5)
 }
 for(let j=0;j<3;j++)pots(cargo,2.1-j*.527,-.012,-.66,.81+.49*rnd());
 for(let j=0;j<2;j++){
   const a=seed%2?1:-1;
   basket(a*(2.732-j*.656),-.031,1.593,.35-j*.084,.607-.173*j,(seed+j+3)%5)
 }
 // A hand balance swings from the front rail. Thin rods support both pans.
 const anchor=-.83+.28*seed,tilt=.073-.043*seed;
 const beam=v(anchor,2.082,1.492);
 rope(reed,v(anchor,3.196,1.492),beam,.012,.0,0x966633,1);
 for(let j of [-1,1]){
   const top=beam.clone().add(v(.439*j,tilt*j,0));
   metal.beam(beam,top,.019,0xd29a56,.01,7);
   const pan=top.clone().add(v(0,-.413,0));
   for(let k=0;k<3;k++){
     const a=TAU*k/3;
     reed.beam(top,pan.clone().add(v(.172*sin(a),0,.172*cos(a))),.004,0xf2d8a5,.004,4)
   }
   metal.cyl(pan.x,pan.y-.022,pan.z,.078,.18,.045,0xdc9c52,24);
   ring(metal,pan.x,pan.y,pan.z,.178,.006,0xe7b566)
 }
 // Leaf toran, knots, marigolds and seed heads follow the dip of the rope.
 for(let i=0;i<2;i++){
   const x1=i?-3.23:.01;
   const curve=t=>v(x1+t*3.22,2.882+.46*(i?t:1-t)-.661*sin(PI*t),2.006);
   rope(reed,curve(0),curve(1),.012,.66,0xb48352,24);
   for(let j=1;j<64;j++){
      const a=j/64,p=curve(a),tone=j%11<4?0xd88211:j%11<7?0xa9330d:0xe5af3b;
      cargo.egg(p.x,p.y,p.z,.04,.052,.053,col(tone,.71+.68*rnd()),[0,.4,j*.8],6);
      if(j%3)continue;
      const len=.093+.203*rnd(),slope=(rnd()-.5)*.16;
      const tip=p.clone().add(v(slope,-len,.051+.078*rnd()));
      const mid=p.clone().lerp(tip,.51);mid.z+=.03;
      for(const dir of [-1,1]){
         cargo.face(p,mid.clone().add(v(.034*dir,0,-.026)),tip,mid,col(0x6d7e37,.53+rnd()*.61))
      }
   }
 }
 // The copper lamp is suspended clear of the cloth with a three-point bridle.
 const hx=seed%2?-1.81:1.81;
 clayLamp(metal,hx,1.791,1.571,.148);
 for(let j=0;j<3;j++){
   const a=TAU*j/3;
   metal.beam(v(hx+.134*cos(a),1.897,1.571+.134*sin(a)),v(hx,2.497,1.571),.006,0x7c5622,.006,5)
 }
 metal.beam(v(hx,2.497,1.571),v(hx,3.053,1.571),.009,0xa17837,.007,6);
 post.put(root,m.wood);textile.put(root,cotton);
 panels(metal,root,brass);panels(cargo,root,earthen);
 const woven=reed.put(root,earthen);
 woven.castShadow=false;
 return [x+hx,y+1.967,z+1.571,.538]
}
