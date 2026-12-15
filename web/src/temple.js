import * as T from 'three';
import {at,v,PI,TAU,sin,cos,dice,col,mix,clamp,Batch,grid,mesh} from './geometry.js';

import {shrines,bays} from './plan.js';
import {heritage,terrace} from './heritage.js';
import {chariot} from './chariot.js';
import {ornament} from './ornament.js';
import {paving} from './pavement.js';
import {reliefs,calibrateWheel} from './reliefs.js';
import {clipBatch} from './visibility.js';
import {spatial} from './detail.js';
// The main axis runs from the sanctuary in the west toward sunrise in the east.
export function temple(parent,m){
 const group=at(parent,0,5,0), carvings=reliefs(m),decoration=ornament(group,m);
 const rand=dice(748), stone=new Batch(5.6), detail=new Batch(2.9), block=new Batch(5.4), dark=new Batch(), figures=new Batch(2.8);
 const sand=0xfff5e7, coal=0x756057, edge=0xfffdf5, body=0xf2e7d9, hollow=0x5a4743;
 const tone=(f=1)=>col(body,f*(.86+.24*rand()));
 const frame=(b,x,z,yaw)=>b.frame(x,0,z,yaw);
 function cardinal(b,x,z,k){frame(b,x,z,k*PI/2)}
 // Projecting central and intermediate pilasters, separated by deep recesses.
 const half=[[-1,1],[-.752,1],[-.752,.968],[-.709,.968],[-.709,1.046],[-.55,1.046],[-.55,1.012],[-.501,1.012],[-.501,1.103],[-.314,1.103],[-.314,1.063],[-.266,1.063],[-.266,1.178],[-.194,1.178],[-.194,1.222],[0,1.222]];
 const shape=half.concat(half.slice(0,-1).reverse().map(([x,z])=>[-x,z]));
 const simple=[[-1,1],[-.56,1],[-.56,1.064],[-.28,1.064],[-.28,1.16],[.28,1.16],[.28,1.064],[.56,1.064],[.56,1],[1,1]];
 function tier(x,z,y0,y1,r0,r1,c,points=shape,ao=[.83,1]){
   for(let k=0;k<4;k++){
     cardinal(stone,x,z,k);
     for(let i=1;i<points.length;i++){
       const [l,a]=points[i-1],[r,b]=points[i],base=col(c,l===r?.77:(.93+.07*rand()));
       const f=stone.unit;
       let u=l===r?a:l, w=l===r?b:r;
       // Keep the shoulders and voussoirs, leaving the full throat clear.
       if(a===1.222&&b===a&&z===0&&(x===12||x===-18&&k===1)&&y0>=4.69&&y0<10.68){
         const split=Math.min(y1,10.68),mid=mix(r0,r1,(split-y0)/(y1-y0));
         const p=(u,h,t)=>v(u===0?(r===0?-1.63:1.63):u*t,h,t*a);
         stone.face(p(l,y0,r0),p(r,y0,r0),p(r,split,mid),p(l,split,mid),base);
         if(y1>split)stone.face(v(l*mid,split,a*mid),v(r*mid,split,a*mid),v(r*r1,y1,b*r1),v(l*r1,y1,a*r1),base);
         continue
       }
       stone.face(v(l*r0,y0,a*r0),v(r*r0,y0,b*r0),v(r*r1,y1,b*r1),v(l*r1,y1,a*r1),base,
         [u*r0/f,y0/f,w*r0/f,y0/f,w*r1/f,y1/f,u*r1/f,y1/f],[ao[0],ao[0],ao[1],ao[1]]);
     }
   }
   stone.frame()
 }
 function profile(x,z,h,r,rows,pts=shape){
   let y=h,prev=r;
   for(const [dy,r2,t=1,shade=.78] of rows){tier(x,z,y,y+dy,prev,r2,col(body,t),pts,[shade,1]);y+=dy;prev=r2}
 }
 // A single, concave outline seals the terrace around the foot of each finial.
 function cover(x,z,y,r,outline){
   const points=[];
   for(let k=0;k<4;k++){
     const a=PI*k/2;
     for(const [u,t] of outline.slice(0,-1))
       points.push(new T.Vector2(r*(cos(a)*u+sin(a)*t),r*(sin(a)*u-cos(a)*t)));
   }
   const terrace=new T.ShapeGeometry(new T.Shape(points));
   stone.frame().add(terrace,x,y,z,1,1,1,body,[-PI/2,0,0]);terrace.dispose();
 }
 function crown(x,z,y,r,h,flutes=38){
   const parts=[[0,.12,.48,.54,.73],[.12,.22,.54,.52,1],[.22,.27,.52,.6,.75],[.27,.33,.6,.91,1],[.33,.52,.91,.92,.97],[.52,.61,.92,.62,1.04],[.61,.66,.62,.57,1.05],[.66,.75,.57,.21,1.12],[.75,.77,.21,.26,.68],[.77,.79,.26,.16,.95],[.79,.845,.16,.23,1],[.845,.9,.23,.12,1],[.9,.94,.12,.09,.7],[.94,1,.09,.018,1.1]];
   for(const [a,b,p,q,c] of parts)stone.cyl(x,y+h*(a+b)/2,z,r*p,r*q,h*(b-a),col(sand,c),36);
   if(r>3){
     // The radial leaves meet a stepped neck beneath the ribbed amalaka.
     for(const [a,b,p,q] of [[0,.023,.768,.758],[.023,.044,.737,.695],[.044,.063,.69,.622],[.063,.077,.624,.648],[.077,.103,.612,.55],[.114,.131,.57,.58],[.19,.201,.548,.568],[.583,.605,.712,.68],[.649,.659,.61,.593],[.734,.748,.30,.315]]){
       detail.cyl(x,y+h*(a+b)/2,z,r*p,r*q,h*(b-a),col(body,1.04),flutes*2)
     }
     for(let i=0;i<flutes;i++){
       const a=i*TAU/flutes;
       for(const [r0,r1,y0,y1,amp] of [[.587,.251,.656,.748,.04],[.515,.569,.134,.19,.036],[.266,.128,.793,.904,.018]]){
         if(r0<.3&&i%2)continue;
         const leaf=grid(8,10,(u,t)=>{
           const span=sin(t*PI)**.53,d=a+(u-.5)*TAU/flutes*span*(r0<.3?2:1);
           const relief=span*amp*(.16+.67*sin(u*PI)+.22*cos(u*TAU*2));
           const rad=r*(mix(r0,r1,t)+relief*.62);
           const Y=y+h*mix(y0,y1,t)+r*relief;
           return [x+rad*sin(d),Y,z+rad*cos(d)]
         });
         detail.add(leaf,0,0,0,1,1,1,col(sand,.975+.064*cos(i*1.74)));leaf.dispose();
       }
     }
   }
   for(let i=0;i<flutes;i++){
     let a=i*TAU/flutes;
     detail.egg(x+r*.869*sin(a),y+h*.42,z+r*.869*cos(a),r*3.45/flutes,.123*h,.113*r,tone(),[0,a,0],r>3?18:8)
   }
   for(let i=0;i<3;i++)detail.cyl(x,y+h*(.215+.03*i),z,r*(.61+.06*i),r*(.61+.06*i),h*.019,tone(),36)
 }
 function torana(b,x,z,w,y,h){
   b.box(x,y+h/2,z,w,h,.25,coal);
   for(let l=0;l<4;l++){
     const r=w*(.53+.052*l);
     for(let s of [-1,1])b.box(x+s*r,y+h*.52,z+.16,r*.088,h*(1+.042*l),.35,l%2?edge:body);
     b.box(x,y+h*(1+.027*l),z+.2,w*(1.16+.125*l),h*.033,.43,tone())
   }
   for(let layer=0;layer<4;layer++)b.box(x,y+h*(1.13+layer*.045),z+.23,w*(1.79-layer*.32),.046*h,.6,tone());
   b.egg(x,y+h*1.18,z+.54,.19*w,.12*h,.14*w,edge);
 }
 function idol(b,x,y,z,s){
   b.egg(x,y+s*.23,z,s*.20,s*.25,.16*s,tone());
   b.egg(x,y+.56*s,z,s*.19,s*.235,.15*s,body,[0,0,.09]);
   b.egg(x+.035*s,y+.82*s,z,s*.118,s*.127,.13*s,edge);
   b.cyl(x+.035*s,y+.96*s,z,.126*s,.058*s,.157*s,body,8);
   for(let k of [-1,1]){
     b.beam(v(x+k*.14*s,y+s*.68,z),v(x+k*.235*s,y+.45*s,z+.05*s),.052*s,sand);
     b.beam(v(x+k*.235*s,y+.45*s,z+.05*s),v(x+k*.25*s,y+s*(.6+k*.12),z+.1*s),.042*s,sand)
   }
 }
 function plinth(x,z,w,d,h,mat=stone){
   let y=0;
   for(const [dh,e,c] of [[.074,.5,body],[.06,.23,sand],[.04,.4,edge],[.06,.08,body],[.49,0,body],[.04,.17,edge],[.048,.1,body],[.042,.36,edge],[.082,.55,body],[.064,.65,sand]]){
     const cut=(w>=30||w===12.92&&d===9.31)&&h===4.72&&y<4.02;
     mat.box(x,y+dh*h/2,z,w+2*e,h*dh,d+2*(cut?0:e),c);y+=h*dh;
   }
 }
 function stairs(x,z,a,len,w,h,n){
   decoration.flight(x,z,a,len,w,h,n);
   frame(stone,x,z,a);
   for(let j=0;j<n;j++){
     let y=(j+1)*h/n;
     const recess=w>=3.9?.032:0;
     stone.box(0,(y-recess)*.5,len*(1-(j+.5)/n)-recess,w,y-recess,len/n+.01,recess?col(hollow,.53):tone())
   }
   for(let s of [-1,1]){
     for(let j=0;j<6;j++)stone.box(s*(w*.5+.43),h*(j+1)/12+.15,len*(1-(j+.5)/6),1,h*(j+1)/6+.3,len/6+.01,sand);
     stone.box(s*(w*.5+.43),h*.5+.6,len*.5,1.15,.395,Math.hypot(len,h)+.11,edge,[Math.atan2(h,len),0,0])
   }stone.frame()
 }
 function bada(x,z,y,r,h,door){
   let motif=door?0:Math.floor(Math.abs(x+z)*.63);
   profile(x,z,y,r,[[h*.055,r*.975,1.17],[h*.055,r*.93,.94],[h*.05,r*.96],[h*.025,r*.94],[h*.235,r*.94,.94,.68],[h*.024,r*.977,1.07],[h*.027,r*.968],[h*.025,r*.99],[h*.03,r*.94],[h*.265,r*.94,.93,.68],[h*.035,r*.96,1.13],[h*.03,r*.97],[h*.037,r,1.05],[h*.034,r*.98,.82],[h*.04,r*1.04,1.04],[h*.033,r*1.01],[h*.03,r*1.03,1]]);
   for(let k=0;k<4;k++){
     cardinal(detail,x,z,k);cardinal(dark,x,z,k);
     for(let s of [-1,1])for(let [l,a] of [[.85,1],[.63,1.046],[.405,1.103]]){
       const X=r*.94*l*s, Z=r*.94*a;
       for(let row=0;row<2;row++){
         const b=y+h*(.18+row*.336);
         detail.box(X,b+h*.12,Z+.05,r*.163,h*.245,.19,coal);
         for(let j of [-1,1]){
           detail.box(X+j*.078*r,b+h*.12,Z+.19,r*.022,h*.26,.28,edge);
           detail.box(X,b+(j===1?.24:0)*h,Z+.2,r*.185,.165,.48,body)
         }
         carvings.niche(X,b+h*.12,Z+.357,r*.139,h*.208,x,z,k*PI/2,motif++);
         detail.egg(X,b+h*.24,Z+.25,r*.045,h*.029,.151,sand);
         for(let d of [-1,1])for(let t of [.032,.062,.186,.209]){
           detail.box(X+d*.084*r,b+h*t,Z+.26,.41,.086,.41,tone())
         }
       }
     }
     const Z=.94*1.222*r;
     if((door&&k===3)||(x===-18&&z===0&&k===1))continue;
     decoration.main(x,z,k,Z,r,h,y,door&&k!==3);
     if(door&&k!==3){


       // Carved jambs and stepped stone sill within the dark threshold.
       for(const sign of [-1,1]){
         for(let t=0;t<3;t++){
           const u=.138-.007*t;
           dark.box(sign*r*u,y+h*.276,Z+.377,.089,h*.551,.016,0x422f23);
           for(let j=0;j<15;j++)
             dark.egg(sign*r*u,y+h*(.021+j*.035),Z+.397,.034,.046,.033,0x765236,null,6)
         }
         detail.box(0,y+.031,Z+.88+sign*.199,r*.301,.055,.4,col(sand,.61+sign*.095))
       }
       for(let s of [-1,1]){
         for(let j=0;j<4;j++){
           const X=s*r*(.147+.008*j),D=Z+.394+j*.061;
           detail.box(X,y+h*.29,D,.144,h*.58,.126,col(body,.25+j*.12));
           detail.box(X+s*.075,y+h*.29,D+.076,.046,h*.58,.054,col(sand,.32+j*.14))
         }
         for(let j=0;j<5;j++)detail.box(s*r*.155,y+h*(.025+j*.012),Z+.541,.38,.063,.282,sand)
       }
       for(let j=0;j<4;j++){
         const h0=y+h*(.554+j*.009);
         detail.box(0,h0,Z+.396+j*.065,r*(.297+.012*j),.11,.155,col(body,.28+j*.088));
         detail.box(0,y+.028+j*.02,Z+.582-j*.094,r*.303,.048,.118,col(sand,.71-.125*j))
       }

     }else{
       torana(detail,0,Z+.08,r*.25,y+h*.205,h*.44);
       detail.box(0,y+h*.42,Z+.438,r*.215,h*.45,.1,coal)
     }
   }
   detail.frame();dark.frame();
 }
 function deul(x,z){
   const R=12.72;
   bada(x,z,4.7,R,11.3,false);
   const rad=t=>R*(1.006-.063*t-.067*t*t-.327*t**3.4);
   decoration.deul(x,z,rad);
   for(let i=0;i<50;i++){
     const a=i/50,b=(i+1)/50,y=16+a*41,r0=rad(a),r1=rad(b);
     tier(x,z,y,y+.123,r0-.065,r0+.03,col(sand,.89),shape,[.67,1]);
     tier(x,z,y+.123,y+.82,r0+.03,r1-.065,tone(1.035),shape,[1,.78])
   }
   for(let k=0;k<4;k++){
     cardinal(detail,x,z,k);
     for(let s of [-1,1]){
       for(let j=0;j<9;j++){
         let y=17+4.42*j,r=rad((y-16)/41);
         for(let p=0;p<3;p++){
           let factor=p===1?1:.89;
           detail.cyl(s*r*.893,y+.28*p,r*.901,1.79*r/13*factor,1.79*r/13*factor,.27,tone(),12);
         }
         for(let p=0;p<6;p++){
           let t=(p-2.5)*.3;
           detail.egg(s*r*(.896+.14*sin(t)),y+.31,r*(.90+.14*cos(t)),.29,.54,.38,edge,null,6)
         }
       }
       for(let a of [.09,.175,.244,.395,.6,.825,.94]){
         const depth=a<.19?1.223:a<.26?1.18:a<.43?1.105:a<.62?1.048:1;
         for(let j=0;j<18;j++){
           const y1=16+41*j/18,y2=y1+41/18,r1=rad(j/18),r2=rad((j+1)/18);
           detail.beam(v(s*a*r1,y1,r1*depth),v(s*a*r2,y2,r2*depth),.132,sand,.13,5)
         }
       }
     }
     // Chaitya arch at the centre of each fully modelled face.
     for(let j=0;j<15;j++){
       const y=16.3+j*.56,r=rad((y-16)/41),w=(1-j/16)*6.8+.4;
       detail.box(0,y,r*1.222+.04,w,.56,.66,tone());
       detail.box(0,y+.23,r*1.222+.12,w+.24,.15,.82,edge)
     }
     detail.egg(0,18.22,rad(.05)*1.222+.5,1.35,1.42,.26,coal,null,14);
     
   }
   detail.frame();
   profile(x,z,57,rad(1),[[.29,7.29,1.13],[.38,7.08],[.4,6.25],[.23,6.31]],simple);
   cover(x,z,58.3,6.31,simple);
   crown(x,z,58.3,6.38,9.7,48)
 }
 function pidha(x,z,y,r,h,counts,main){
   const pts=main?shape:simple;
   let curr=r;
   const total=counts.reduce((s,a)=>s+a,0);
   const step=h*.8/total,delta=r*.69/total, gap=h*.20/counts.length;
   for(let count of counts){
     for(let n=0;n<count;n++){
       if(main)decoration.eaves(x,z,curr,y+step*.113,step*.239,pts,n);
       profile(x,z,y,curr,[[step*.24,curr,.92,.8],[step*.52,curr-delta*1.7,1.16,.97],[step*.10,curr-delta*1.72,.72],[step*.14,curr-delta,1.03,.66]],pts);
       curr-=delta;y+=step
     }
     tier(x,z,y,y+gap,curr,curr*.984,body,pts,[.5,.81]);
     if(main)for(let k=0;k<4;k++){
       cardinal(detail,x,z,k);
       for(let t=-4;t<=4;t++){
         const l=.216*t;
         const a=Math.abs(l)<.21?1.23:Math.abs(l)<.34?1.183:Math.abs(l)<.53?1.11:Math.abs(l)<.73?1.05:1;
         detail.box(l*curr,y+gap*.5,a*curr,.22,gap,.29,sand);
       }
       if(curr>6)for(let s of [-1,1]){
         idol(detail,s*.8*curr,y,curr*1.066,gap*1.52);
         terrace(detail,s*.8*curr,y,curr*1.066,k,(k+(s===1?1:0))%3)
       }
       detail.frame()
     }
     y+=gap;curr*=.984
   }
   cover(x,z,y,curr,pts)
 }
 // Main continuous chariot platform, the tall rekha deul and the three receding roofs.
 plinth(-18,0,31,31.6,4.72);plinth(12,0,30,31.6,4.72);
 for(const dir of [-1,1])decoration.base(12+dir*15,0,dir*PI*.5,31.6,dir>0?0:30.5,4.72);
 deul(-18,0);bada(12,0,4.7,12.98,11.05,true);
 pidha(12,0,15.75,13.52,12.14,[6,6,5],true);
 crown(12,0,27.89,4.57,5.05,32);
 stairs(27.52,0,PI/2,9.3,6.4,4.7,25);
 stairs(12,16.4,0,8.9,5.8,4.7,25);
 stairs(12,-16.4,PI,8.9,5.8,4.7,25);
 // Small projecting Sun shrines on the south, west and north faces of the deul.
 for(let k of [0,2,3]){
    const a=k*PI/2,x=-18+18.14*sin(a),z=18.14*cos(a);
    plinth(x,z,k===3?9.31:12.92,k===3?12.92:9.31,4.72);
    bada(x,z,4.69,4.51,6.28,false);
    pidha(x,z,10.96,4.98,3.86,[4,3,2],false);crown(x,z,14.82,1.67,2.23,22);
    for(let j of (k===3?[-1,0,1]:[-1,1]))decoration.base(x,z,a+j*PI/2,j===0?12.92:9.31,j===0?4.655:6.46,4.72);
    // A relief after the surviving figure. The three settings are conjectural.
    if(k===2){
      decoration.panel('surya',[x,z,a],[0,8.746,5.634,1.83,2.257],[151,30,1445,1353],.805,.492,126,158);
      detail.frame(x,0,z,a);
      detail.box(0,6.123,5.955,2.376,.309,.811,body);
      for(const s of [-1,1]){
        detail.egg(.31*s,7.562,6.011,.159,.432,.108,sand,[0,0,.462*s]);
        detail.cyl(.462*s,7.102,6.018,.081,.108,.591,body,12);
        detail.egg(.488*s,6.788,6.107,.101,.088,.175,sand)
      }
      detail.frame()
    }else decoration.panel('surya',[x,z,a],[0,7.96,5.634,2.31,3.98],[151,30,1445,2137],.805,.552,143,242);
    detail.frame(x,0,z,a);
    detail.box(0,7.94,5.56,2.48,4.19,.14,hollow);
    for(let side of [-1,1]){
      for(let j=0;j<3;j++){
        detail.box(side*(1.184+.08*j),7.93,5.76-.154*j,.143,4.32,.642,col(body,.89+.051*j));
        detail.box(side*(1.184+.08*j),7.93,6.086-.154*j,.082,4.32,.071,sand);
      }
    }
    detail.box(0,10.086,5.8,2.78,.29,.74,edge);detail.box(0,5.84,5.8,2.66,.29,.63,edge);
    detail.frame()
 }
 // Wheels are modelled in relief with sixteen spokes, eight medallions and a projecting axle.
 function wheelShape(level){
 const near=level===0,far=level===2;
 const wheel=new Batch(2);
 function ring(radius,tube,z,c,n=48){
   const g=new T.TorusGeometry(radius,tube,near?14:far?4:6,near?n*2:far?Math.round(n*.59):n);
   wheel.add(g,0,0,z,1,1,1,c,null,false,TAU*radius/2,.3);g.dispose()
 }
 ring(1.426,.122,.14,sand,64);ring(1.29,.036,.235,edge);ring(1.466,.035,.276,edge,64);
 wheel.cyl(0,0,.217,.33,.33,.44,sand,near?96:far?20:72,[PI/2,0,0]);
 ring(.3,.035,.425,edge);
 wheel.cyl(0,0,.59,.236,.114,.42,body,near?96:far?20:72,[PI/2,0,0]);
 wheel.cyl(0,0,.808,.139,.141,.079,edge,near?96:far?20:72,[PI/2,0,0]);
 for(let i=0;i<16;i++){
   const a=i*PI/8,s=sin(a),c=cos(a);
   const point=(r,z)=>v(s*r,c*r,z);
   wheel.beam(point(.25,.27),point(1.415,.14),i%2?.033:.069,body,i%2?.041:.07,near?14:far?5:8);
   if(!(i%2)){
     wheel.egg(.663*s,.663*c,.206,.185,.185,.087,edge,null,near?20:far?6:12);
     wheel.egg(.663*s,.663*c,.266,.133,.133,.041,body,null,near?16:far?5:8);
     if(!far)for(let r of [.44,.97,1.11,1.18])wheel.egg(r*s,r*c,.181,.081,.057,.065,edge,[0,0,-a],near?10:6)
   }
   if(!far)for(let j=0;j<5;j++){
     const b=a+j*PI/40;
     wheel.egg(sin(b)*1.386,cos(b)*1.386,.228,.034,.041,.03,sand,[0,0,-b],near?10:5)
   }
 }
 const wg=wheel.build();calibrateWheel(wg);
 return wg
 }
 const wg=wheelShape(0);
 const wheels=new T.InstancedMesh(wg,m.rock,24);
 wheels.userData.wheel=true;
 let wi=0;
 for(let s of [-1,1]){
   for(let x of [-30.6,-26.35,-20.4,-15.6,-9.35,-5.1,-.65,3.65,20.4,24.6]){
     wheels.setMatrixAt(wi++,new T.Matrix4().makeRotationY(s===1?0:PI).setPosition(x,2.31,(Math.abs(x+18)<6.4?22.98:15.98)*s))
   }
   // Six at the sanctuary, four at the hall and two against each stair flank.
   stone.box(31.93,2.04,s*3.87,8.91,4.08,1.25,body);
   for(let j of [.19,.64,3.89,4.12])stone.box(31.93,j,s*3.87,9.03,.22,1.61,sand);
   decoration.base(31.93,3.87*s,s===1?0:PI,8.91,.625,4.05);
   for(let x of [29.92,34.02])wheels.setMatrixAt(wi++,new T.Matrix4().makeRotationY(s===1?0:PI).setPosition(x,2.31,4.69*s))
 }
 carvings.install(group,wheels);
 // Keep all twenty-four axles and spoke sets. Resolve the beads and rounded
 // mouldings independently per wheel, only rewriting a batch on a crossing.
 const tiers=[wheels,...[1,2].map(k=>new T.InstancedMesh(wheelShape(k),m.rock,24))];
 const fixed=wheels.instanceMatrix.array.slice(),local=v(),choice=new Int8Array(24).fill(-1);
 for(const mesh of tiers){mesh.castShadow=mesh.receiveShadow=true;group.add(clipBatch(mesh))}
 wheels.selectInstances=(camera,playing,bias)=>{
   group.worldToLocal(local.copy(camera.position));
   let changed=false;
   for(let i=0;i<24;i++){
     const j=i*16,d=(fixed[j+12]-local.x)**2+(fixed[j+13]-local.y)**2+(fixed[j+14]-local.z)**2;
     const next=!playing||d<((choice[i]===0?9:8)*bias)**2?0:d<((choice[i]===2?37:42)*bias)**2?1:2;
     if(choice[i]!==next){changed=true;choice[i]=next}
   }
   if(!changed)return;
   for(const mesh of tiers)mesh.count=0;
   for(let i=0;i<24;i++){
      const mesh=tiers[choice[i]];
      mesh.instanceMatrix.array.set(fixed.subarray(16*i,16*i+16),16*mesh.count++)
   }
   for(const mesh of tiers){
     mesh.visible=mesh.count>0;
     if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
   }
 };
 // Seven sculpted horses in two teams facing east.
 const mount=chariot(group,m);
 mount.position.set(-18,6.145,-24.212);mount.scale.set(.574,.638,.54);
 group.add(mount);
 // Detached nata mandira and the smaller shrines beyond the main plinth.
 plinth(60,0,20,20,3.51);
 for(let k=0;k<4;k++)decoration.base(60,0,k*PI/2,20,10,3.51);
 function pillar(x,z,y,h,r){
   for(const [low,high,w,t] of [[0,.11,1.3,1.25],[.11,.15,1.39,1.38],[.15,.21,1.21,.93],[.21,.72,.96,.84],[.72,.82,.9,1.32],[.82,.87,1.46,1.48],[.87,.945,1.08,1.33],[.945,1,1.52,1.7]]){
     stone.cyl(x,y+h*(low+high)/2,z,w*r,t*r,h*(high-low),tone(),8)
   }
 }
 for(const i of bays)for(const j of bays){
   const x=60+i,z=j;
   pillar(x,z,3.5,6.6,.85);
   stone.box(x,6.76,z,1.414,4.4,1.414,tone());
   for(let k=0;k<4;k++){
     decoration.panel('gallery',[x,z,k*PI/2],[0,6.76,.73,1.412,4.43],[201,20,300,517],1.13);
     decoration.panel('procession',[x,z,k*PI/2],[0,8.97,1.15,2.12,.26],[18,250,338,291],1.09)
   }
 }
 for(let k=0;k<4;k++)stairs(60+10.3*sin(k*PI/2),10.3*cos(k*PI/2),k*PI/2,6.25,4,3.5,19);
 stone.box(60,10.39,0,19.4,.65,19.4,body);
 pidha(60,0,10.7,9.3,6.79,[5,4,3],false);crown(60,0,17.49,2.39,2.64,22);
 for(let [x,z,s] of shrines){
   plinth(x,z,13*s,13*s,1.8*s);
   plinth(x+10*s,z,9.3*s,10*s,1.8*s);
   pidha(x+10*s,z,6*s,4.15*s,3.39*s,[4,3],false);crown(x+10*s,z,9.39*s,1.35*s,1.47*s,14);
   for(let k=0;k<4;k++){
     decoration.base(x,z,k*PI/2,13*s,6.5*s,1.8*s);
     for(let t=-1;t<=1;t++)if(s>.6&&(k!==1||t))decoration.panel(t?'gallery':'shrine',[x,z,k*PI/2],[s*t*3.34,5*s,5.05*s,3.34*s,6.36*s],t?[5,2,164,520]:[84,94,397,448],1.02,.19*s,14,23)
   }
   for(let i=0;i<13;i++){
     const r=t=>s*(5.23-2.98*t*t);
     tier(x,z,(8.23+i*.65)*s,(8.88+i*.65)*s,r(i/13),r((i+1)/13),tone(),simple);
   }
   cover(x,z,16.68*s,2.25*s,simple);
   crown(x,z,16.68*s,2.55*s,3.7*s,24);
   stairs(x+14.6*s,z,PI/2,3.3*s,3.5*s,1.8*s,9);
 }
 // Paired stone elephants flank the northern gateway.
 for(const side of [-1,1]){
    const b=figures;
    b.frame(12+side*5.42,0,-47,PI,1);
    b.box(0,.29,0,3.61,.58,5.86,body);
    b.egg(0,2.66,0,1.52,1.39,2.21,sand,null,18);
    b.egg(0,2.53,1.83,1.109,1.17,.89,body,null,16);
    for(const f of [-1,1]){
      b.egg(1.06*f,2.77,1.55,.51,.92,.37,body,[0,.37*f,.13*f],14);
      b.egg(.77*f,2.61,2.4,.082,.073,.06,coal);
      for(const k of [-1,1])b.cyl(f*.87,1.4,k*1.21,.376,.495,1.8,body,12);
      b.beam(v(.52*f,2.05,2.38),v(.69*f,1.63,3.018),.11,sand,.018,9)
    }
    for(let j=0;j<14;j++){
      const trunk=t=>v(-.36*sin(t*2.8),2.76-1.93*sin(t*2.09),2.29+1.04*t);
      b.beam(trunk(j/14),trunk((j+1)/14),.404-j*.019,body,.413-(j+1)*.019,12)
    }b.frame()
 }
 // Perimeter wall and axial gateways
 for(const [x,z,len,r] of [[10,56,180,0],[10,-56,180,PI],[-80,0,112,-PI/2],[100,0,112,PI/2]]){
   const gate=r===0?2:r===PI?-2:0;
   decoration.gateways(x,z,r,gate);
   frame(block,x,z,r);
   for(let s of [-1,1]){
     let w=len/2-4-gate*s;
     block.box(gate+(w/2+4)*s,1.16,0,w,2.32,1.14,sand);
     block.box(gate+(w/2+4)*s,2.41,0,w,.32,1.37,edge);
     block.box(gate+(w/2+4)*s,2.71,0,w,.27,1.04,body);
     for(let i=6;i<len/2-s*gate;i+=8.6)block.box(gate+s*i,1.46,0,1.12,2.92,1.56,edge)
   }block.frame();
   frame(stone,x,z,r);
   for(let s of [-1,1])stone.box(gate+s*4.05,2.66,0,3.3,5.32,7.2,body);
   stone.box(gate,5.5,0,12,.92,8.7,body);stone.frame();
   pidha(x+gate*cos(r),z-gate*sin(r),5.96,5.36,4.7,[4,4],false);
   crown(x+gate*cos(r),z-gate*sin(r),10.66,1.56,1.9,14)
 }
 // Paved precinct, retaining courses and small votive columns.
 block.box(10,-.33,0,180,.45,112,sand);
 for(let s of [-1,1]){
   for(let i=0;i<3;i++){pillar(48+i*.92,9.46*s,.03,4.5,.29)}
   for(let i=0;i<8;i++)pillar(-35+i*11,39*s,.04,1.49,.21)
 }
 heritage(group,m);paving(group,m);decoration.finish();
 // Partition monumental stone batches into 3D spatial cells (sharing one
 // vertex buffer) so camera and 10.6 m near-shadow frustums cull unseen faces,
 // and draw solid core walls early for TBDR Early-Z occlusion.
 spatial(stone,group,m.rock,36,true,-4);spatial(detail,group,m.rock,34,true,0,true);spatial(block,group,m.blocks,44,true,-4);
 figures.put(group,m.rock);dark.put(group,m.plain,false);
 return group
}
