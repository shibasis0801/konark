import * as T from 'three';

// The main camera only needs a prefix of a batch. The mirror and both
// shadow maps still see every instance, including people behind the eye.
// Only opt in meshes whose attributes move together (no gl_InstanceID).
export function clipBatch(mesh,padding=0,range=Infinity){
 if(mesh.instanceMatrix.count>1)mesh.eyeBatch={padding,range};
 return mesh
}

function batch(mesh,camera,allocate){
 const matrix=mesh.instanceMatrix,capacity=matrix.count;
 const {padding,range}=mesh.eyeBatch;
 const columns=[matrix,...Object.values(mesh.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)];
 if(mesh.instanceColor)columns.push(mesh.instanceColor);
 const copies=columns.map(a=>a.array.slice()),ids=mesh.userData.stones?.slice();
 const native=allocate?.(capacity);
 const indices=native?.order??new Uint32Array(capacity),visible=native?null:new Uint8Array(capacity);
 const balls=native?null:Array.from({length:capacity},()=>new T.Sphere());
 const place=new T.Matrix4(),local=new T.Matrix4(),frustum=new T.Frustum();
 let version=-1,form=null,total=0;
 const before=mesh.onBeforeRender,after=mesh.onAfterRender;
 mesh.onBeforeRender=function(r,s,c,g,m,group){
   before.call(this,r,s,c,g,m,group);
   if(c===camera)this.count=this.eyeCount
 };
 mesh.onAfterRender=function(r,s,c,g,m,group){
   if(c===camera)this.count=total;
   after.call(this,r,s,c,g,m,group)
 };
 return (clip,eye)=>{
   total=mesh.count;mesh.eyeCount=total;
   if(total<2||!mesh.visible||!mesh.layers.test(camera.layers))return;
   if(range<Infinity&&eye.distanceToSquared(placePoint.setFromMatrixPosition(mesh.matrixWorld))>range*range)return;
   if(mesh.boundingSphere===null)mesh.computeBoundingSphere();
   frustum.setFromProjectionMatrix(local.multiplyMatrices(clip,mesh.matrixWorld));
   if(!frustum.intersectsSphere(mesh.boundingSphere)){mesh.eyeCount=0;return}
   // A travelling group supplies a fresh set of matrices, bone phases and
   // previous poses each step. Static groups only repack on a crossing.
   const fresh=version!==matrix.version;
   if(fresh){
     for(let i=0;i<columns.length;i++)copies[i].set(columns[i].array);
     version=matrix.version;
     visible?.fill(1)
   }
   if(fresh||form!==mesh.geometry){
     form=mesh.geometry;
     if(!form.boundingSphere)form.computeBoundingSphere();
     const shape=form.boundingSphere;
     if(native)native.place(copies[0],total,shape,padding,fresh);
     else for(let i=0;i<total;i++){
       place.fromArray(copies[0],16*i);
       balls[i].copy(shape).applyMatrix4(place);
       balls[i].radius+=padding
     }
   }
   let n=0,changed=false;
   if(native){
     const result=native.select(frustum,total);
     n=result&65535;changed=!!(result&65536)
   }else for(let i=0;i<total;i++){
     const inView=frustum.intersectsSphere(balls[i])?1:0;
     if(inView)indices[n++]=i;
     if(inView!==visible[i]){visible[i]=inView;changed=true}
   }
   mesh.eyeCount=n;
   if(!changed||!n)return;
   let tail=n;
   if(!native)for(let i=0;i<total;i++)if(!visible[i])indices[tail++]=i;
   for(let k=0;k<columns.length;k++){
     const attr=columns[k],width=attr.itemSize,src=copies[k],dest=attr.array;
     for(let i=0;i<total;i++){
       const offset=indices[i]*width;
       for(let j=0;j<width;j++)dest[i*width+j]=src[offset+j]
     }
     attr.needsUpdate=true
   }
   if(ids)for(let i=0;i<total;i++)mesh.userData.stones[i]=ids[indices[i]];
   version=matrix.version
 }
}
const placePoint=new T.Vector3();
export function visibleBatches(scene,camera,allocate){
 const batches=[],clip=new T.Matrix4();
 scene.traverse(o=>{if(o.eyeBatch)batches.push(batch(o,camera,allocate))});
 return ()=>{
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   for(const choose of batches)choose(clip,camera.position)
 }
}
