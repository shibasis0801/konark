import * as T from 'three';
import {clipBatch} from './visibility.js';
import {cutStone,floorFinish} from './flags.js';
import {v,grid,mesh,clamp,mix,col,dice,at,PI} from './geometry.js';

// Courses follow the axes of the complex. Slab sizes and small edge losses
// vary within each run. The individual medieval joints are not surveyed.
export function paving(parent,m){
 const rng=dice(20250210);
 let serial=0;
 const deck=at(parent,0,0,0),distant=[];
 const mat=new T.MeshStandardMaterial({map:m.tex.grain,normalMap:m.tex.patina,
   normalScale:new T.Vector2(.64,.64),roughness:.82,metalness:0,vertexColors:true,side:T.DoubleSide});
 floorFinish(mat);
 // Irregular chamfers stop polished highlights from forming an unbroken grid.
 function flagstone(id,simple){
   if(simple)return grid(1,1,(u,w)=>[u-.5,0,.5-w,col(0xffffff)]);
   const rand=dice(12+id*666),vertices=[],colors=[],tex=[],indices=[];
   let corners=[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]];
   const points=[];
   for(let k=0;k<4;k++){
     const [x,z]=corners[k],[dx,dz]=corners[(k+1)%4];
     const t1=.003+rand()**3*.028,t2=1.-.006-rand()**4*.022;
     for(let t of [t1,.21+.48*rand(),t2])points.push([mix(x,dx,t),mix(z,dz,t),rand()*.009+.006]);
   }
   const n=points.length;
   let cx=(rand()-.5)*.009,cz=(rand()-.5)*.008;
   for(let level=0;level<3;level++)for(const [x,z,s] of points){
     let r=level===0?1-s*2:1., y=level===0?0:level===1?-.004-s*.41:-.046;
     let c=level===0?1.:level===1?.88:.34;
     vertices.push(x*r,y+x*cx+z*cz,z*r);colors.push(c,c,c);tex.push(x+.5,z+.5);
   }
   for(let i=1;i<n-1;i++)indices.push(0,i,i+1);
   for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;
      indices.push(a,a+n,b,b,a+n,b+n)
   }
   const g=new T.BufferGeometry();
   for(const [key,arr,d] of [['position',vertices,3],['uv',tex,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(arr,d));
   g.setIndex(indices);g.computeVertexNormals();
   const norm=g.getAttribute('normal');
   for(let i=0;i<n;i++)norm.setXYZ(i,0,1,0);
   return g;
 }
 const hi=Array.from({length:2},(_,i)=>flagstone(i,false)),lo=flagstone(0,true);
 const near=Array.from({length:4},(_,i)=>cutStone(i));
 const palette=[0xfff6e7,0xf1ebdf,0xece7de,0xf5efe3,0xe8e6da,0xd9d5d0,0xf4e7dc,0xfff7ea,0xf5ece0];
 const grout=new T.MeshStandardMaterial({map:m.tex.grain,color:0xad9683,roughness:1});
 function court(x0,x1,z0,z1,y,scale=1){
   const joints=grid(1,1,(u,w)=>[mix(x0,x1,u),y-.015,mix(z1,z0,w),null,9*u,9*w]);
   mesh(deck,joints,grout,false,true);
   const pieces=new Map();
   const rows=Math.round((z1-z0)/(.618*scale));
   let z=z0;
   for(let i=0;i<rows;i++){
     const zn=i===rows-1?z1:mix(z0,z1,(i+1)/rows)+.089*scale*(rng()-.5);
     let x=x0;
     while(x<x1-.01){
       let xe=Math.min(x1,x+(.715+.68*rng())*scale);
       if(x1-xe<scale*.462)xe=x1;
       let X=.5*(x+xe),Z=.5*(z+zn);
       if(y<1&&((X>-33&&X<26.6&&Math.abs(Z)<15.47)||(X>51&&X<69&&Math.abs(Z)<9.6))){x=xe;continue}
       const key=Math.floor(X/18)+','+Math.floor(Z/18);
       if(!pieces.has(key))pieces.set(key,[]);
       const g=.0038+.0051*rng(),mat=new T.Matrix4().makeScale(xe-x-g,1,zn-z-g);
       mat.setPosition(X,y+(rng()-.5)*.0081,Z);
       const c=col(palette[Math.floor(rng()*palette.length)],1.54+.271*rng());
       pieces.get(key).push({serial:++serial,matrix:mat,tint:c,type:Math.floor(rng()*near.length)});
       x=xe;
     }
     z=zn;
   }
   for(let batch of pieces.values()){
     let lod=new T.LOD(),closeGroup=new T.Group(),nearGroup=new T.Group();
     const mid=v().setFromMatrixPosition(batch[Math.floor(batch.length/2)].matrix);
     lod.position.copy(mid);
     for(const item of batch)distant.push([item.matrix.clone(),item.tint,item.serial]);
     for(const it of batch)it.matrix.premultiply(new T.Matrix4().makeTranslation(-mid.x,-mid.y,-mid.z));
     function sheet(geo,parts){
       let draw=new T.InstancedMesh(geo,mat,parts.length);
       draw.receiveShadow=true;draw.userData.stones=parts.map(o=>o.serial);
       parts.forEach((b,j)=>{draw.setMatrixAt(j,b.matrix);draw.setColorAt(j,b.tint)});
       return draw
     }
     for(let i=0;i<hi.length;i++){
       const items=batch.filter(it=>it.type%hi.length===i);
       if(items.length)closeGroup.add(sheet(hi[i],items))
     }
     for(let i=0;i<near.length;i++){
       const items=batch.filter(it=>it.type===i);
       if(items.length)nearGroup.add(clipBatch(sheet(near[i],items),.01,16));
     }
     lod.addLevel(nearGroup,0);lod.addLevel(closeGroup,9.5,.05);lod.addLevel(sheet(lo,batch),22,.065);deck.add(lod)
   }
 }
 court(-41.2,75.8,-29.6,29.6,.056);
 for(let d of [-1,1])court(8.6,15.4,d===1?29.6:-56,d===1?56:-29.6,.056);
 court(9.61,14.39,56,60.227,.056);
 court(-80,-41.2,-4,4,.056);
 court(75.8,100,-4,4,.056);
 court(49.65,70.35,-10.35,10.35,3.574,1.18);
 const far=new T.InstancedMesh(lo,mat,distant.length);
 far.receiveShadow=true;
 far.userData.stones=distant.map(([matrix,color,id],i)=>{
    far.setMatrixAt(i,matrix);far.setColorAt(i,color);return id
 });
 parent.add(far);far.visible=false;
 deck.selectInstances=(camera,playing,bias)=>{
    const away=playing&&camera.position.z>56+40*bias;
    deck.visible=!away;far.visible=away
 };
 return deck
}
