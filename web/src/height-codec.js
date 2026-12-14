// Lossless median-edge predictor for independent, row-major height grids.
// The residual wraps at 256, so steep ledges survive unchanged.
export function predict(input,grids,decode=false){
 const output=new Uint8Array(input.length);
 const prior=decode?output:input;
 for(const [start,w,h] of Object.values(grids)){
   for(let y=0;y<h;y++){
     for(let x=0,k=start+y*w;x<w;x++,k++){
       const left=x?prior[k-1]:0, up=y?prior[k-w]:0, corner=x&&y?prior[k-w-1]:0;
       const estimate=Math.max(Math.min(left,up),Math.min(Math.max(left,up),left+up-corner));
       output[k]=decode?input[k]+estimate:input[k]-estimate
     }
   }
 }
 return output
}
