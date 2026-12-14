// Keep the output grid fixed at the selected aspect. The internal raster
// may change independently, in pairs of pixels, without resizing the canvas.
export function output8k(width,height,scale=1,least=.4){
 width=Math.max(1,width);height=Math.max(1,height);
 const ratio=Math.min(7680/Math.max(width,height),4320/Math.min(width,height));
 const x=Math.max(1,Math.round(width*ratio)),y=Math.max(1,Math.round(height*ratio));
 const f=Math.min(1,Math.max(least,scale*.50));
 return {x,y,w:Math.max(1,Math.min(x,2*Math.round(x*f/2))),h:Math.max(1,Math.min(y,2*Math.round(y*f/2)))}
}
