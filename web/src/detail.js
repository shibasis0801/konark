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
    sample(midrange,start,nx,ny,3,turned);sample(far,start,nx,ny,7,turned)
 }
 for(;cursor<idx.length;cursor++)trim.push(idx[cursor]);
 const add=g=>{const o=new T.Mesh(g,material);o.castShadow=cast;o.receiveShadow=true;root.add(o);return o};
 if(trim.length){const g=indexed(source,trim);bounds(g,trim);add(g)}
 for(const [near,mid,far] of sections.values()){
   const high=indexed(source,near),box=bounds(high,near),o=add(high);
   if(near.length<2400||far.length>.86*near.length)continue;
   const tiers=[indexed(source,mid),indexed(source,far)];
   for(const g of tiers){g.boundingSphere=high.boundingSphere;g.boundingBox=box}
   levels(o,box,[[11,tiers[0]],[30,tiers[1]]])
 }
}
// Partition a large static architectural batch into local 3D spatial cells
// sharing one vertex buffer so camera and near-shadow frustums cull unseen faces.
export function spatial(batch,root,material,cell=26,cast=true,order=0,noMirror=false){
 const source=batch.build(),idx=source.index.array,p=source.attributes.position;
 const a=p.array,stride=p.data.stride,off=p.offset,buckets=new Map();
 for(let i=0;i<idx.length;i+=3){
   const i0=idx[i]*stride+off,i1=idx[i+1]*stride+off,i2=idx[i+2]*stride+off;
   const x=(a[i0]+a[i1]+a[i2])/3,y=(a[i0+1]+a[i1+1]+a[i2+1])/3,z=(a[i0+2]+a[i1+2]+a[i2+2])/3;
   const key=Math.floor(x/cell)+Math.floor(z/cell)*512+Math.floor(y/cell)*262144;
   let list=buckets.get(key);
   if(!list){list=[];buckets.set(key,list)}
   list.push(idx[i],idx[i+1],idx[i+2])
 }
 for(const ids of buckets.values()){
   const g=indexed(source,ids);bounds(g,ids);
   const o=new T.Mesh(g,material);o.castShadow=cast;o.receiveShadow=true;
   if(order)o.renderOrder=order;
   if(noMirror)o.userData.noMirror=true;
   root.add(o)
 }
}
// Use the main eye for every pass. A reflected or shadow camera must never
// replace the geometry that is about to be drawn in the main pass.
//
// A device held in the hands pays several times what a desk does for every
// draw, and shows the picture on far fewer pixels. There (`handheld`), and
// only while it is played on Auto (`paced`), the tiers change by the size of
// the picture with no floor to it, things too small on the glass to matter
// are left out (see sieve below), and `thin` (0 to 3, see main.js) asks for
// more of both when the device still cannot keep its pace. On any other
// setting a device in the hands draws what a desk draws.
const nothing=g=>g.index?g.index.count===0:!(g.attributes.position?.count>0);
const reach=[1,.8,.64,.5];
export function detailControl(scene,camera,handheld=false){
 const parts=[],animated=[],skipMirror=[],point=new T.Vector3();
 let half=0;
 scene.traverse(o=>{
   if(o.screenDetail){parts.push(o);o.screenDetail.mask=o.layers.mask;o.screenDetail.empty=o.screenDetail.ranges.map(r=>nothing(r[1]))}
   else if(o.userData?.noMirror)skipMirror.push([o,o.layers.mask]);
   if(o.selectInstances)animated.push(o)
 });
 const sift=sieve(scene,camera);
 // A tier with nothing in it is not sent to be drawn at all. Left in the
 // list it would still be looked up, bound and set up, for no triangles.
 const show=(o,d,level)=>{
   o.geometry=level<0?d.original:d.ranges[level][1];
   d.gone=level>=0&&d.empty[level];
   o.layers.mask=d.gone||d.speck?0:d.mask
 };
 // The water's mirror is rippled and blurred, and is drawn again several
 // times a second. It takes the coarsest tier of every surface that has one
 // and omits sub-pixel carved ornament that vanishes in the wave blur.
 const coarse=on=>{
   for(const o of parts){
     const d=o.screenDetail;
     if(on){
       if(o.userData?.noMirror){o.layers.mask=0;continue}
       const last=d.ranges.length-1;
       o.geometry=d.ranges[last][1];
       if(d.empty[last])o.layers.mask=0
     }else show(o,d,d.level)
   }
   for(const [o,mask] of skipMirror)o.layers.mask=on?0:mask;
   sift?.mirror(on)
 };
 let sifted=false;
 return Object.assign((game,height,thin=0,paced=false)=>{
   paced=handheld&&paced;
   const focal=height/(2*Math.tan(camera.fov*Math.PI/360));
   const bias=Math.max(paced?.5:.79,Math.min(2.5,focal/1030))*(paced?reach[thin]:1);
   for(const o of animated)o.selectInstances(camera,game,bias);
   // Half of them each frame while playing: a tier changes over metres.
   half^=1;
   for(let i=game?half:0,step=game?2:1;i<parts.length;i+=step){
      const o=parts[i],d=o.screenDetail;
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
      show(o,d,level)
   }
   // Left once it is no longer wanted, everything it left out comes back.
   // On all platforms during live play, apply ultra-conservative sub-pixel culling
   // (< 1.5 px on 8K, < 11 px in blurred water mirrors) for zero visible loss.
   if(game){sifted=true;sift.choose(true,focal,paced?thin:-1)}
   else if(sifted){sifted=false;sift.choose(false,focal,0)}
 },{coarse})
}

// What a handheld leaves out of the picture, by its width on the glass in
// pixels: anything narrower than `speck`, and anything up to four times that
// which has more triangles than it could ever show (six to the pixel: a
// carved horse of 37,000 at eight pixels across). The water's mirror, which
// is rippled and blurred, leaves out whatever is narrower than `faint`.
// Lit, solid surfaces only: a lamp's flame is a few pixels and seen for miles.
const speck=[3,5,8,12],faint=[12,20,32,48];
function sieve(scene,camera){
 const dull=m=>!Array.isArray(m)&&(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial)&&!m.transparent&&m.blending===T.NormalBlending&&
   (!m.emissive||m.emissive.r+m.emissive.g+m.emissive.b===0||m.emissiveIntensity===0)&&!m.emissiveMap;
 const things=[],dim=new Set(),centre=new T.Vector3();
 scene.traverse(o=>{
   if(o.isMesh&&!o.isSkinnedMesh&&o.frustumCulled&&!o.selectInstances&&dull(o.material))
     things.push({o,mask:o.layers.mask,many:!!o.isInstancedMesh,out:false,dim:false,ball:null,x:0,y:0,z:0,wide:0,at:NaN,scale:NaN,form:null,count:0})
 });
 // Its own ball, measured once: centre, and radius squared. One drawn many
 // times over is judged by the largest of its copies, at the nearest that
 // any of them can be.
 const measure=it=>{
   const o=it.o,d=o.screenDetail,g=d?d.original:o.geometry;
   if(!g.boundingSphere)g.computeBoundingSphere();
   const sphere=d?d.box.getBoundingSphere(new T.Sphere()):g.boundingSphere;
   let swell=1;
   if(it.many){
     const m=o.instanceMatrix.array;
     swell=0;
     for(let i=0;i<m.length;i+=16)swell=Math.max(swell,m[i]*m[i]+m[i+1]*m[i+1]+m[i+2]*m[i+2],m[i+4]*m[i+4]+m[i+5]*m[i+5]+m[i+6]*m[i+6],m[i+8]*m[i+8]+m[i+9]*m[i+9]+m[i+10]*m[i+10]);
     if(!(swell>0))swell=1
   }
   return it.ball=[sphere.center.x,sphere.center.y,sphere.center.z,Math.max(0,sphere.radius)**2*swell]
 };
 // Where that ball is in the world, worked out again only when the thing has moved.
 const place=(it,e)=>{
   const b=it.ball;
   it.at=e[12]+e[13]+e[14];it.scale=e[0]+e[5]+e[10];
   it.x=e[0]*b[0]+e[4]*b[1]+e[8]*b[2]+e[12];it.y=e[1]*b[0]+e[5]*b[1]+e[9]*b[2]+e[13];it.z=e[2]*b[0]+e[6]*b[1]+e[10]*b[2]+e[14];
   it.wide=b[3]*Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10])
 };
 const show=it=>{
   const d=it.o.screenDetail;
   if(d){d.speck=it.out;it.o.layers.mask=it.out||d.gone?0:d.mask}else it.o.layers.mask=it.out?0:it.mask
 };
 let turn=0,primed=false;
 return {
   choose(game,focal,thin){
     if(!game){
       primed=false;
       if(dim.size)dim.clear();
       for(const it of things){it.dim=false;if(it.out){it.out=false;show(it)}}
       return
     }
     // A sixteenth of them each frame (full sweep on first entry): nothing grows or shrinks that fast.
     const full=!primed;primed=true;
     turn=(turn+1)&15;
     const eye=camera.position,ex=eye.x,ey=eye.y,ez=eye.z,k=4*focal*focal;
     // thin < 0 is lossless 8K sub-pixel mode: cull only truly sub-pixel specks (< 1.5 px)
     // and mirror-blurred tiny props (< 11 px). Handheld Auto uses its existing stepped tiers.
     const lo=(thin<0?1.5:speck[thin])**2,dimmer=(thin<0?11:faint[thin])**2;
     for(let i=full?0:turn;i<things.length;i+=full?1:16){
       const it=things[i],o=it.o;
       if(!it.ball)measure(it);
       const e=o.matrixWorld.elements;
       if(it.at!==e[12]+e[13]+e[14]||it.scale!==e[0]+e[5]+e[10])place(it,e);
       let far;
       if(it.many){
         const all=o.boundingSphere||(o.computeBoundingSphere(),o.boundingSphere);
         if(!all||!(all.radius>=0))continue;
         centre.copy(all.center).applyMatrix4(o.matrixWorld);
         const near=Math.max(.01,centre.distanceTo(eye)-all.radius*Math.sqrt(it.wide/it.ball[3]||1));
         far=near*near
       }else{
         const x=it.x-ex,y=it.y-ey,z=it.z-ez;
         far=x*x+y*y+z*z
       }
       // Its width on the glass, squared, is wide/far. Gone below the limit,
       // and back only when it is a third wider than that.
       const wide=k*it.wide,limit=(it.out?1.7:1)*lo*far;
       let out=wide<limit;
       if(!out&&thin>=0&&wide<16*limit){
         const g=o.geometry;
         if(it.form!==g){it.form=g;it.count=(g.index?g.index.count:g.attributes.position?.count||0)/3}
         out=it.count*far>6*wide
       }
       const faintly=!out&&wide<dimmer*far;
       if(faintly!==it.dim){it.dim=faintly;faintly?dim.add(it):dim.delete(it)}
       if(out!==it.out){it.out=out;show(it)}
     }
   },
   mirror(on){
     for(const it of dim){
       const d=it.o.screenDetail;
       it.o.layers.mask=on||d&&d.gone?0:d?d.mask:it.mask
     }
   }
 }
}
