import * as T from 'three';
import poses from './horses.bin';
import alternate from './steeds.bin';
import {v,col,PI,TAU,cos,sin,clamp,grid,Batch,at,mesh,dice} from './geometry.js';
import {levels} from './detail.js';
function figures(m){
 let offset=0,cursor=0;
 return [-1,1].map(sign=>{
   const [n,k]=new Uint32Array(poses.buffer,poses.byteOffset+offset,2);offset+=8;
   const xyz=new Int16Array(poses.buffer,poses.byteOffset+offset,3*n);offset+=n*6;
   const geom=new T.BufferGeometry(),uv=new Float32Array(n*2),colors=new Float32Array(n*3);
   geom.setAttribute('position',new T.BufferAttribute(Float32Array.from(xyz,x=>x/5000),3));
   geom.setIndex(new T.BufferAttribute(new Uint16Array(poses.buffer,poses.byteOffset+offset,k),1));offset+=2*k;
   const p=geom.attributes.position;
   for(let i=0;i<n;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
     uv[i*2]=.19*x+.071*z;uv[i*2+1]=.181*y+.053*z;
     const g=.97+.068*sin(y*41)*cos(x*35+z*71)+.04*cos(z*12+29*y);
     colors.set([g,g*.964,g*.926],i*3)
   }
   geom.setAttribute('color',new T.BufferAttribute(colors,3));geom.setAttribute('uv',new T.BufferAttribute(uv,2));
   geom.computeVertexNormals();geom.computeBoundingSphere();
   const group=new T.Group();
   mesh(group,geom,m.rock);
   geom.computeBoundingBox();
   const ranges=[16,53].map(distance=>{
     const count=new DataView(alternate.buffer,alternate.byteOffset+cursor).getUint32(0,true);
     const g=new T.BufferGeometry();
     for(const name in geom.attributes)g.setAttribute(name,geom.attributes[name]);
     g.setIndex(new T.BufferAttribute(new Uint16Array(alternate.buffer,alternate.byteOffset+cursor+4,count),1));
     cursor+=4+count*2;
     g.boundingBox=geom.boundingBox;g.boundingSphere=geom.boundingSphere;
     return [distance,g]
   });
   const detail=new Batch(2.3);
   // Index triangles by their projection on the flank. The harness only needs
   // intersections along Z, so it can be fitted without a full mesh traversal.
   const bins=new Map(),ids=geom.index.array,cell=x=>Math.floor(x*12);
   for(let j=0;j<ids.length;j+=3){
     const a=ids[j],b=ids[j+1],c=ids[j+2];
     const l=cell(Math.min(p.getX(a),p.getX(b),p.getX(c))),r=cell(Math.max(p.getX(a),p.getX(b),p.getX(c)));
     const lo=cell(Math.min(p.getY(a),p.getY(b),p.getY(c))),hi=cell(Math.max(p.getY(a),p.getY(b),p.getY(c)));
     for(let u=l;u<=r;u++)for(let t=lo;t<=hi;t++){
       const bucket=u+t*100;
       if(!bins.has(bucket))bins.set(bucket,[]);
       bins.get(bucket).push(j)
     }
   }
   const clay=0xf7e0c9,edge=0xfff1d3,dark=0x986f55;
   function relief(x,y,side,d=.017){
     let reach=-Infinity;
     for(const j of bins.get(cell(x)+100*cell(y))||[]){
       const a=ids[j],b=ids[j+1],c=ids[j+2];
       const ax=p.getX(a),ay=p.getY(a);
       const bx=p.getX(b)-ax,by=p.getY(b)-ay,cx=p.getX(c)-ax,cy=p.getY(c)-ay;
       const D=bx*cy-cx*by;
       if(Math.abs(D)<1e-10)continue;
       const u=((x-ax)*cy-(y-ay)*cx)/D,w=((y-ay)*bx-(x-ax)*by)/D;
       if(u>=0&&w>=0&&u+w<=1)reach=Math.max(reach,side*((1-u-w)*p.getZ(a)+u*p.getZ(b)+w*p.getZ(c)))
     }
     return v(x,y,((Number.isFinite(reach)?reach:.36)+d)*side);
   }
   const trace=(a,b,r,c)=>detail.beam(a,b,r,c,r,8);
   // Necklaces follow the changing cross-section. Fine lines and the lower
   // fringe are individually cut rather than baked into the hide.
   for(let s of [-1,1]){
     for(let j=0;j<4;j++){
       let old=null;
       for(let i=0;i<=38;i++){
         const a=i/38;
         const point=relief(.35+a*.814+.037*j,2.824-.55*a+.043*j,s,.006);
         if(old)trace(old,point,j===1?.04:.022,j===1?dark:edge);
         if(j===1&&i%2===0)detail.egg(point.x,point.y,point.z+s*.019,.045,.041,.038,clay,null,9);
         if(!j&&i%3===1)detail.egg(point.x,point.y-.058,point.z,.046,.083,.039,edge,[0,0,.28],10);
         old=point
       }
     }
     const paths=[
       [[.42,2.614],[.21,2.217],[-.19,2.029],[-.74,1.943],[-1.166,1.863],[-1.396,1.598]],
       [[.36,2.516],[.14,2.091],[-.24,1.923],[-.786,1.834],[-1.164,1.785],[-1.39,1.47]],
       [[-.97,2.313],[-.859,1.88],[-.713,1.489]],
       [[1.076,3.517],[1.266,3.103],[1.638,2.722]],
       [[1.818,2.801],[1.69,2.727],[1.51,2.629]]
     ];
     paths.forEach((path,j)=>{
       const line=new T.CatmullRomCurve3(path.map(([x,y])=>v(x,y,0)));
       let prev;
       for(let i=0;i<=28;i++){
          const q=line.getPoint(i/28);
          const pt=relief(q.x,q.y,s,.004);
          if(prev)trace(prev,pt,j<3?.028:.021,j===1?edge:clay);
          if(j===0&&i%2===0)detail.egg(pt.x,pt.y-.052,pt.z,.052,.047,.042,edge,null,10);
          if(j===1&&i%5===2)detail.egg(pt.x,pt.y-.072,pt.z,.033,.08,.033,edge,[0,0,.066],10);
          prev=pt
       }
     });
     // The crest, brows and carved bands at the fetlocks.
     for(let j=0;j<17;j++){
       let t=j/16,x=.321+.729*t,y=2.836+.82*Math.pow(t,.74);
       const a=relief(x,y-.113,s,-.026),b=relief(x+.083,y-.186,s,.012);
       const mid=v(x,y-.024,s*.167);
       detail.beam(v(x-.024,y,.008*s),mid,.061,edge,.052,8);
       detail.beam(mid,a,.056,clay,.048,8);
       detail.beam(a,b,.056,edge,.027,9);
     }
     detail.egg(1.48,3.146,.339*s,.053,.04,.033,0xaca08e,[0,0,-.29],14);
     trace(v(1.563,2.661,s*.214),v(-1.397,1.884,s*.545),.029,edge);
     for(let k=0;k<3;k++){
        const up=sign===s;
        const x=up?1.621-k*.018:1.309-k*.006,y=(up?1.777:.953)+.037*k;
        detail.cyl(x,y,s*.35,.142,.142,.025,k===1?clay:edge,16,[0,0,up?.48:.23]);
        detail.cyl(-1.21+s*.139*sign,.41+.031*k,s*.306,.121,.12,.021,edge,16)
     }
   }
   detail.put(group,m.rock);
   return {group,ranges}
 })
}
export function chariot(parent,m){
 const bodies=figures(m),base=new Batch();
 // Share the buffers, but let each horse choose its own triangle list.
 const copy=index=>{
   const {group,ranges}=bodies[index],g=group.clone();
   const [statue,harness]=g.children;
   statue.userData.noMirror=harness.userData.noMirror=true;
   levels(statue,statue.geometry.boundingBox,ranges);
   if(!harness.geometry.boundingBox)harness.geometry.computeBoundingBox();
   levels(harness,harness.geometry.boundingBox,[[44,new T.BufferGeometry()]]);
   return g
 };
 for(const side of [1,-1])for(let j=0;j<(side===1?4:3);j++){
   const x=29.79+j*4.08,z=(6.91+.32*j)*side;
   const g=copy(j%2);
   g.position.set(x,0,z);g.scale.setScalar(1.028+.022*sin(j*2+side));
   g.rotation.y=-side*(.028+.026*j);
   parent.add(g);
   base.box(x,.123,z,3.97,.243,1.36,0xf3e5d7);
   base.box(x,.06,z,4.024,.089,1.442,0xffeee0)
 }
 base.put(parent,m.rock);
 return copy(0)
}

