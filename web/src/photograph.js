// Render at the requested pixel count even on a small laptop display.
// A single reflection pass spans all tiles. Overscan keeps AO and bloom continuous.
export async function photograph(renderer,camera,water,draw,width,view,notify,preview=null,cancelled=()=>false){
 const height=Math.round(width*9/16),framesize=width===7680?4:2;
 const tw=width/framesize,th=height/framesize,margin=56;
 const sheet=preview||document.createElement('canvas');
 sheet.width=width;sheet.height=height;
 const context=sheet.getContext('2d',{alpha:false});
 if(!context)throw Error('Insufficient canvas memory');
 const reflect=water.onBeforeRender,aspect=camera.aspect,fov=camera.fov,canvas=renderer.domElement;
 const wait=()=>new Promise(r=>requestAnimationFrame(r));
 try{
   camera.aspect=width/height;
   if(aspect>camera.aspect)camera.fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*aspect/camera.aspect);
   camera.updateProjectionMatrix();
   renderer.setDrawingBufferSize(tw+2*margin,th+2*margin,1);
   draw();
   water.onBeforeRender=()=>{};
   for(let j=0;j<framesize;j++)for(let i=0;i<framesize;i++){
     const x=i*tw,y=j*th;
     camera.setViewOffset(width,height,x-margin,y-margin,tw+2*margin,th+2*margin);
     draw();
     context.drawImage(canvas,margin,margin,tw,th,x,y,tw,th);
     notify(Math.round((1+i+j*framesize)*95/framesize**2));
     await wait();if(cancelled())return false;
     if(renderer.getContext().isContextLost())throw Error('Graphics context was lost');
   }
   if(preview)return true;
   const blob=await new Promise(ok=>sheet.toBlob(ok,'image/jpeg',.976));
   if(!blob)throw Error('Image could not be encoded');
   notify(100);
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');a.href=url;a.download='Konark-'+view+'-'+width+'x'+height+'.jpg';
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
 }finally{
   water.onBeforeRender=reflect;
   camera.clearViewOffset();camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
   if(!preview)sheet.width=sheet.height=1;
 }
}
