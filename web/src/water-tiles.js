import * as T from 'three';

// Cut the existing nonuniform wave grid only after its normals have been
// calculated. Neighbouring patches must keep bit-identical edge samples.
export function waterTiles(source,material,n=224,side=16){
 const row=side+1,tiles=n/side,vertices=row*row;
 const surface=new T.BatchedMesh(tiles*tiles,vertices*tiles*tiles,6*n*n,material);
 surface.sortObjects=false;
 surface.frustumCulled=false; // test each patch, including the displaced horizon
 surface.renderOrder=3;surface.receiveShadow=true;
 const patch=new T.BufferGeometry(),indices=new Uint16Array(side*side*6);
 for(const name of ['position','normal','uv']){
   const width=source.attributes[name].itemSize;
   patch.setAttribute(name,new T.BufferAttribute(new Float32Array(vertices*width),width))
 }
 let j=0;
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const a=y*row+x,b=a+row;
   indices[j++]=a;indices[j++]=a+1;indices[j++]=b;
   indices[j++]=a+1;indices[j++]=b+1;indices[j++]=b
 }
 patch.setIndex(new T.BufferAttribute(indices,1));
 for(let y=0;y<n;y+=side)for(let x=0;x<n;x+=side){
    for(const [key,attr] of Object.entries(patch.attributes)){
      const src=source.attributes[key].array,w=attr.itemSize;
      for(let r=0;r<row;r++){
         const at=((y+r)*(n+1)+x)*w;
         attr.array.set(src.subarray(at,at+row*w),r*row*w)
      }
    }
    patch.computeBoundingBox();
    // Six swells, the shoreline surge and the signed wake sum to < 1.2 m.
    patch.boundingBox.min.z=-1.25;patch.boundingBox.max.z=1.25;
    patch.boundingSphere=patch.boundingBox.getBoundingSphere(new T.Sphere());
    surface.addInstance(surface.addGeometry(patch))
 }
 return surface
}
