// No shared-memory headers or JS callbacks are needed. A browser that
// declines WebAssembly or SIMD keeps the original Three.js sphere tests.
export async function shoal(bytes){
 try{
   const {instance}=await WebAssembly.instantiate(bytes);
   const api=instance.exports,buffer=api.memory.buffer;
   const matrices=new Float32Array(buffer,api.transforms(),api.width()*16);
   const planes=new Float32Array(buffer,api.clip(),24);
   const order=new Uint32Array(buffer,api.order(),api.width());
   let next=0;
   return capacity=>{
     if(capacity>api.width()||next+capacity>api.limit())return null;
     const first=next;
     next+=(capacity+3)&~3;
     return {
       order,
       place(source,n,shape,pad,fresh){
         matrices.set(source);
         const {x,y,z}=shape.center;
         api.place(first,n,x,y,z,shape.radius,pad,+fresh)
       },
       select(frustum,n){
         for(let i=0;i<6;i++){
           const p=frustum.planes[i];
           p.normal.toArray(planes,4*i);planes[4*i+3]=p.constant
         }
         return api.selectEye(first,n)
       }
     }
   }
 }catch{return null}
}
