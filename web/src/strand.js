import * as T from 'three';
import {at,mesh,v,dice,col,grid,TAU,PI,sin,cos,Batch,clamp,smooth} from './geometry.js';
import {height} from './coast.js';
import {shore} from './sea.js';
import {floatShip} from './swell.js';
import {cloth} from './life.js';
import {skiffs,huts} from './moorings.js';
import {levels} from './detail.js';

export function fishingBoat(parent,m,clock,k,river=false){
 const cable=(b,a,z,r,drop,tone,n)=>{
   let prev=a;
   for(let j=1;j<=n;j++){
     const t=j/n,p=a.clone().lerp(z,t);p.y-=drop*4*t*(1-t);
     b.beam(prev,p,r,tone,r,5);prev=p
   }
 };
 const body=new Batch(1.49),trim=new Batch(.74),line=new Batch(.35),fabric=new Batch();
 const rand=dice(13227+k*9),paint=[0x2d554f,0x853329,0x43332a,0x706448][k%4];
 const p=(t,j,s)=>{
    const end=Math.abs(t),foot=(river?.562:.631)*(1-t*t)+.246*(1-t*t)**.48;
    return v(s*(.02+foot*(.237+.774*sin(.5*PI*j))),-.347+.942*j+(river?.57+.37*t:.536+.12*t)*end**3+end**12*.194,3.98*t)
 };
 // Strakes are separately lifted off the keel, rising faster at the ends.
 for(const s of [-1,1]){
   for(let j=0;j<8;j++){
     const base=[0x473325,0x6f523b,0x86593b,0xb4865f,0xb18c60,0xa3633a,paint,0xe9bd79][j];
     for(let i=0;i<42;i++){
       const a=2*i/42-1,b=2*(i+1)/42-1;
       let f=p(a,j/8,s),g=p(b,j/8,s),h=p(b,(j+1)/8,s),d=p(a,(j+1)/8,s);
       f.x+=.012*s;g.x+=.012*s;
       body.face(f,g,h,d,col(base,.86+rand()*.27),[a*3,j*.134,b*3,j*.134,b*3,(j+1)*.134,a*3,(j+1)*.134],[.75,.8,1.04,1.08]);
       if(j===7||j===5)body.beam(h,d,j===7?.049:.024,j===7?0xbd7847:0x633321,j===7?.05:.021,7);
       if(j===6&&i%2===0){
         const stud=p(a,.839,s);
         trim.egg(stud.x+.021*s,stud.y,stud.z,.022,.031,.032,0xd7af6a,null,6)
       }
     }
   }
   for(let j=0;j<17;j++){
     const t=(j-8)/9;
     for(let q=0;q<5;q++){
       const a=p(t,q*.196,s),b=p(t,(q+1)*.196,s);
       a.x-=s*.038;b.x-=s*.038;
       body.beam(a,b,.038,0x966d45,.045,6)
     }
   }
   if(s>0)for(const a of [-.57,-.104,.385,.731]){
     const e=p(a,.782,1);
     body.box(0,e.y+.038,e.z,e.x*1.97,.064,.296,0xc59556,[.025,0,0])
   }
   let prow=p(s,1,s);
   for(let j=0;j<8;j++){
     const u=j/8,a=prow.clone().add(v(0,.068+.024*cos(u*PI),s*(.058-.141*u)));
     body.beam(prow,a,.081-.005*j,0xa56134,.079-.005*j,9);prow=a
   }
   for(let j=0;j<6;j++)line.cyl(.633*s,.172+j*.025,-.995,.097,.097,.022,0xc89048,11);
   if(!river)body.beam(v(s*1.51,.34,-1.29),v(s*.32,.71,1.51),.029,0xe4bc78,.027,8);
   if(!river)body.egg(s*1.625,.283,-1.53,.117,.036,.411,0xc78d4d,[.12,-.384*s,.22],9);
   // Coir fenders and braided wraps along the inner rail.
   for(let j=0;j<3;j++){
      const t=-.352+.376*j,b=p(t,1,s);
      cable(line,b,b.clone().add(v(s*.112,-.29,.031)),.012,.014,0xcda268,4);
      for(let n=0;n<9;n++){
        const u=(n-4)/4.5,w=.066+.035*(1-u*u);
        line.cyl(b.x+s*.09,b.y-.201+u*.161,b.z+.019,w,w,.034,0xca935a,9)
      }
   }
 }
 for(let n=0;n<9;n++){
   const a=n-4;
   body.box(a*.148,.073,.62,.14,.052,3.73-.27*Math.abs(a),0x84513b)
 }
 // Segmented bamboo, a furled cotton sail with gathering bands, stays,
 // a woven cover aft and mooring rope coiled on the thwart.
 if(!river&&k%4!==2){
   const pole=3.21+.179*(k%3);
   body.beam(v(0,-.24,-1.347),v(.059,pole,-1.412),.066,0xe4ac62,.041,8);
   const cap=v(.056,pole-.153,-1.41);
   for(const s of [-1,1]){
     cable(line,cap,p(.169,1,s),.013,.064,0xc08f57,13);
     cable(line,cap,p(-.92,1,s),.011,.08,0x9d733e,12)
   }
   const tail=v(0,1.37,2.501);
   body.beam(cap,tail,.048,0xe5af62,.043,7);
   const uv=(u,t)=>{
     const h=cap.clone().lerp(tail,u),r=(.042+.152*sin(PI*u)**.73)*(.86+.128*sin(36*u)+.117*cos(t*31+u*22));
     return [h.x+r*cos(TAU*t),h.y+r*sin(TAU*t)-.154*sin(PI*u),h.z+.48*r*sin(TAU*t),col(0xffffff),u*3,t]
   };
   const furled=grid(56,14,uv);fabric.add(furled,0,0,0,1,1,1,0xd6aa72,null,false);furled.dispose();
   for(let j=1;j<=5;j++){
     const u=j/6;
     for(let h=0;h<11;h++){
       const a=uv(u,h/11),b=uv(u,(h+1)/11);
       line.beam(v(...a.slice(0,3)),v(...b.slice(0,3)),.014,0x6f4d32,.014,5)
     }
   }
   cloth(parent,m,clock,.03,pole-.153,-1.419,1.14,.341,.164,paint,.112)
 }
 if(!river)for(let j=0;j<8;j++){
   const d=.31-.026*j;
   for(let n=0;n<19;n++){
     const p=a=>v(.017+cos(a)*d,.485+j*.008+.008*sin(a*3+j),1.526+sin(a)*d*.6);
     line.beam(p(TAU*n/19),p(TAU*(n+1)/19),.014,0xe1b976,.014,4)
   }
 }
 body.put(parent,m.wood);
 const trimM=trim.put(parent,m.rail,false),lineM=line.put(parent,m.rail,false);
 for(const o of [trimM,lineM]){o.userData.noMirror=true;o.geometry.computeBoundingBox();levels(o,o.geometry.boundingBox,[[46,new T.BufferGeometry()]])}
 if(fabric.size)fabric.put(parent,m.linen)
}
// Bamboo work sheds are open on the water side. Each course of dried
// leaves overlaps the one below. Ends split and droop under their own weight.
function shelter(x,z,w,d,wood,straw,fibre,r){
 const y=height(x,z);
 for(const s of [-1,1]){
   for(let j=0;j<=4;j++){
     const a=x+(j-2)*w*.5,b=z+s*d;
     wood.cyl(a,y+.998,b,.083,.052,3.51,0x996839,8);
     wood.beam(v(a,y+2.23,b),v(a,y+3.79,z-.22),.078,0x99653b,.053,8);
     if(j<4&&s===-1){
       for(let i=0;i<26;i++){
         const X=a+.5*w*i/26;
         wood.cyl(X,y+.92,z-d,.051,.044,3.02,col(0xc5a471,.5+.53*r()),6)
       }
     }
   }
   for(let j=0;j<3;j++){
     const Y=y+(j===2?2.432:.12+j*1.91);
     wood.beam(v(x-w-.23,Y,z+s*d),v(x+w+.23,Y,z+s*d),.081,0xc89a5c,.071,8)
   }
   const point=(t,u,displace=0)=>v(x+t*(w+.586),y+3.979-u*1.895+.12*t*t-.17*sin(PI*u)+displace,z-.183+s*(d+.871+.183*s)*u);
   // The scanned thatch runs unbroken under every course: one repeat of the
   // photograph spans 1.7 m of roof.
   const K=(w+.586)/1.7,V=Math.hypot(1.895,d+.871)/1.7,dry=f=>new T.Color(f,f*.95,f*.84);
   for(let j=0;j<39;j++){
     const t=j/19.5-1,b=(j+1)/19.5-1;
     straw.face(point(t,0),point(b,0),point(b,1),point(t,1),dry(.62),[t*K,0,b*K,0,b*K,V,t*K,V])
   }
   for(let i=0;i<6;i++){
     const u=i/6;
     for(let j=0;j<169;j++){
       const t=j/84.5-1,wt=.013+r()*.023,down=.171+r()*.086,drop=r()*.08;
       const L=point(t,u,.066),R=point(t+wt,u,.066);
       const tip=point(t+.012,u+down,.092-drop),b=point(t+.012+wt*.7,u+down-.019,.111-drop);
       const color=dry(.74+.5*r());
       straw.face(L,R,b,tip,color,[t*K,u*V,(t+wt)*K,u*V,(t+.012+wt*.7)*K,(u+down)*V,(t+.012)*K,(u+down)*V],[.49,.52,1.,1.23]);
       if(j%3)continue;
       const out=tip.clone().add(v(r()*.052,-.117*r(),.13*s));
       straw.face(tip,b,out,out.clone().add(v(.018,0,0)),color)
     }
   }
   // A fishing net on drying poles. The headline sags between ties.
   const X=x+s*(w-.539);
   const at=(u,t)=>{
     const fall=.328*sin(PI*u);
     return v(X-s*2.573*u,y+2.236-fall-t*(1.77-.219*sin(PI*u))+.071*sin(13*u+2*t),z+d+.156+.161*sin(PI*t)*cos(12*u)+.09*t)
   };
   for(let i=0;i<21;i++){
     const u=i/20;
     fibre.egg(...at(u,0).toArray(),.059,.055,.041,i%3?0xb78654:0x704721,null,5);
     for(let j=0;j<9;j++)fibre.beam(at(u,j/9),at(u,(j+1)/9),.006,0xb18d5e,.006,3);
     if(i>0)for(let j=0;j<13;j++)fibre.beam(at(u,j/12),at(u-.05,j/12),.006,0x98784e,.006,3)
   }
 }
 wood.beam(v(x-w-.37,y+4.091,z-.188),v(x+w+.37,y+4.091,z-.188),.102,0xd8a563,.103,9)
}

export function strand(world,m,clock){
 const rand=dice(783515),wood=new Batch(1.76),fibre=new Batch(.59),thatch=new Batch(.81),moor=[];
 m.inshore={value:skiffs.filter(s=>!s[4]).map(()=>new T.Vector4())};
 const boats=skiffs.map(([x,z,yaw,s,dry],i)=>{
   const node=at(world,x,0,z,yaw);
   node.scale.setScalar(s);fishingBoat(node,m,clock,i);
   if(dry){
     node.position.y=height(x,z)+s*.239;
     node.rotation.order='YXZ';node.rotation.z=.284*(i%2?1:-1);
     node.rotation.x=(height(x-sin(yaw)*3,z-cos(yaw)*3)-height(x+sin(yaw)*3,z+cos(yaw)*3))/6;
     for(const a of [-1,1]){
       const X=x+sin(yaw)*a*1.876,Z=z+cos(yaw)*a*1.876;
       wood.beam(v(X-cos(yaw)*1.277,height(X,Z),Z+sin(yaw)*1.277),v(X+cos(yaw)*1.277,height(X,Z),Z-sin(yaw)*1.277),.128,0x9d7450,.08,9)
     }
   }else{
     const X=x-sin(yaw)*5.49,Z=z-cos(yaw)*5.49;
     wood.cyl(X,.041,Z,.112,.076,3.89,0x947253,10);
     for(let j=0;j<6;j++)fibre.cyl(X,1.231+.038*j,Z,.112,.113,.04,0xc6a768,9);
     moor.push({i,post:v(X,1.361,Z)})
   }
   return node
 });
 for(const h of huts)shelter(...h,wood,thatch,fibre,rand);
 thatch.put(world,m.thatch,true,true);
 wood.put(world,m.wood);fibre.put(world,m.rail,false,true);
 // A changing catenary follows each boat, with one stationary bank anchor.
 const count=10,lineGeom=new T.CylinderGeometry(1,1,1,5,1,true);
 const ties=new T.InstancedMesh(lineGeom,new T.MeshLambertMaterial({color:0x987346}),moor.length*count);
 const finger=new T.Object3D(),axis=v(0,1,0),end=v(),delta=v(),p=v(),q=v();
 ties.frustumCulled=false;world.add(ties);
 function update(t){
    for(let j=0;j<moor.length;j++){
      const {i,post}=moor[j],b=boats[i],[x,z,yaw,s]=skiffs[i];
      b.position.x=x+.09*sin(.58*t+i);b.position.z=z+.135*cos(.591*t-i);
      floatShip(b,yaw+.033*sin(.42*t+2*i),t,.338*s);
      m.inshore.value[j].set(b.position.x,b.position.z,b.rotation.y,s);
      const fade=.35+.65*smooth(-2,17,b.position.z-shore(x));
      b.position.y*=fade;b.rotation.x*=fade;b.rotation.z*=fade;
      end.set(0,1.125,-3.984).multiplyScalar(s).applyQuaternion(b.quaternion).add(b.position);
      const sag=.31+.088*sin(t*.92+i);
      p.copy(post);
      for(let k=1;k<=count;k++){
        const u=k/count;q.copy(post).lerp(end,u);q.y-=4*u*(1-u)*sag;
        finger.position.lerpVectors(p,q,.5);delta.subVectors(q,p);
        finger.scale.set(.017,delta.length()+.003,.017);
        finger.quaternion.setFromUnitVectors(axis,delta.normalize());finger.updateMatrix();
        ties.setMatrixAt(j*count+k-1,finger.matrix);p.copy(q)
      }
    }
    ties.instanceMatrix.needsUpdate=true
 }
 update(clock.value);return update
}
