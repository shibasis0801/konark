import * as T from 'three';

// One set of positions, normals, pigments and photo coordinates. Coarser
// triangle lists still hit both end samples, including non-power-of-two grids.
function indexed(source,ids){
 const g=new T.BufferGeometry();
 for(const name in source.attributes)g.setAttribute(name,source.attributes[name]);
 g.setIndex(ids);
 return g
}
function sample(ids,start,nx,ny,step,turned){
 const stride=nx+1;
 // Keep the section of ropes, column fluting and stepped returns intact.
 const dx=nx<=10||turned?1:Math.min(step,Math.floor(nx/6)),dy=ny<=10?1:Math.min(step,Math.floor(ny/6));
 for(let y=0;y<ny;y+=dy){
    const row=start+y*stride,next=start+Math.min(ny,y+dy)*stride;
    for(let x=0;x<nx;x+=dx){
       const u=Math.min(x+dx,nx);
       if(turned)ids.push(row+x,next+x,row+u,next+u,row+u,next+x);
       else ids.push(row+x,row+u,next+x,row+u,next+u,next+x)
    }
 }
}
function bounds(g,ids){
 // Three's default bounds include every vertex in the shared buffer.
 const box=new T.Box3(),pos=g.getAttribute('position');
 const a=pos.array,stride=pos.data.stride,lo=box.min,hi=box.max;
 for(let j=0;j<ids.length;j++){
   const k=ids[j]*stride+pos.offset,x=a[k],y=a[k+1],z=a[k+2];
   if(x<lo.x)lo.x=x;if(x>hi.x)hi.x=x;
   if(y<lo.y)lo.y=y;if(y>hi.y)hi.y=y;
   if(z<lo.z)lo.z=z;if(z>hi.z)hi.z=z
 }
 g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
 return box
}
export function levels(object,box,ranges){
 object.screenDetail={box,ranges,original:object.geometry,level:-1};
 return object
}
// Split entire panels into local groups instead of re-tessellating unrelated
// carvings at the far side of the precinct when approaching a single jamb.
export function panels(batch,root,material,cast=true){
 const patches=batch.patches;
 if(!patches?.length)return batch.put(root,material,cast);
 const source=batch.build(),idx=source.index.array,p=source.attributes.position;
 const sections=new Map(),trim=[];
 let cursor=0;
 for(const [offset,start,nx,ny,turned] of patches){
    for(;cursor<offset;cursor++)trim.push(idx[cursor]);
    const stop=offset+nx*ny*6;
    const mid=start+Math.floor(ny/2)*(nx+1)+Math.floor(nx/2);
    const key=Math.round(p.getX(mid)/19)+Math.round(p.getZ(mid)/19)*1024;
    if(!sections.has(key))sections.set(key,[[],[],[]]);
    const [near,midrange,far]=sections.get(key);
    for(;cursor<stop;cursor++)near.push(idx[cursor]);
    sample(midrange,start,nx,ny,2,turned);sample(far,start,nx,ny,5,turned)
 }
 for(;cursor<idx.length;cursor++)trim.push(idx[cursor]);
 const add=g=>{const o=new T.Mesh(g,material);o.castShadow=cast;o.receiveShadow=true;root.add(o);return o};
 if(trim.length){const g=indexed(source,trim);bounds(g,trim);add(g)}
 for(const [near,mid,far] of sections.values()){
   const high=indexed(source,near),box=bounds(high,near),o=add(high);
   if(near.length<2400||far.length>.86*near.length)continue;
   const tiers=[indexed(source,mid),indexed(source,far)];
   for(const g of tiers){g.boundingSphere=high.boundingSphere;g.boundingBox=box}
   levels(o,box,[[16,tiers[0]],[52,tiers[1]]])
 }
}
// Use the main eye for every pass. A reflected or shadow camera must never
// replace the geometry that is about to be drawn in the main pass.
export function detailControl(scene,camera){
 const parts=[],animated=[],point=new T.Vector3();
 scene.traverse(o=>{if(o.screenDetail)parts.push(o);if(o.selectInstances)animated.push(o)});
 // The water's mirror is rippled and blurred, and is drawn again several
 // times a second. It takes the coarsest tier of every surface that has one.
 const coarse=on=>{
   for(const o of parts){
     const d=o.screenDetail;
     o.geometry=on?d.ranges[d.ranges.length-1][1]:d.level<0?d.original:d.ranges[d.level][1]
   }
 };
 return Object.assign((game,height)=>{
   const focal=height/(2*Math.tan(camera.fov*Math.PI/360));
   const bias=Math.max(.79,Math.min(2.5,focal/1030));
   for(const o of animated)o.selectInstances(camera,game,bias);
   for(const o of parts){
      const d=o.screenDetail;
      if(!game&&d.level===-1)continue;
      let level=-1;
      if(game){
         point.copy(camera.position);
         o.worldToLocal(point);
         const dist=d.box.distanceToPoint(point)/bias;
         for(let k=0;k<d.ranges.length;k++){
            if(dist<d.ranges[k][0]*(d.level>=k?.91:1))break;
            level=k
         }
      }
      if(level===d.level)continue;
      d.level=level;
      o.geometry=level<0?d.original:d.ranges[level][1]
   }
 },{coarse})
}
