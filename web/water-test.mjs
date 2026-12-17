import assert from 'node:assert/strict';
import * as T from 'three';
import {grid} from './src/geometry.js';
import {waterTiles} from './src/water-tiles.js';

// Check the winding, position, normal and UV at every vertex of every face,
// including both copies of every seam and the stretched horizon cells.
const n=224,side=16,axis=t=>100*(t-.5)+1000*(2*t-1)**9;
const base=grid(n,n,(u,v)=>[axis(u),axis(v),0]);
const tiled=waterTiles(base,new T.MeshBasicMaterial());
const g=tiled.geometry;
assert.equal(g.index.count,base.index.count);
let at=0;
for(let y=0;y<n;y+=side)for(let x=0;x<n;x+=side){
 for(let r=0;r<side;r++)for(let k=0;k<side*6;k++){
   const a=base.index.getX(((y+r)*n+x)*6+k),b=g.index.getX(at++);
   for(const name of ['position','normal','uv']){
     const src=base.attributes[name],dest=g.attributes[name];
     for(let j=0;j<src.itemSize;j++)assert.equal(src.getComponent(a,j),dest.getComponent(b,j))
   }
 }
}
tiled.rotation.x=-Math.PI/2;tiled.updateMatrixWorld();
const eye=new T.PerspectiveCamera(60,16/9,.05,6000);
eye.position.y=6;
for(let step=0;step<16;step++){
 eye.rotation.y=step*Math.PI/8;eye.updateMatrixWorld();
 tiled.onBeforeRender(null,null,eye,g,tiled.material);
 assert.ok(tiled._multiDrawCount>0&&tiled._multiDrawCount<(n/side)**2);
}
console.log(at/3,'sea triangles match, including every edge. Culling passed in 16 directions.');
