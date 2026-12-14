import * as T from 'three';
import {Batch,TAU,sin,cos,col,dice,v} from './geometry.js';
import model from './citrus.bin';

// Oliver Harries, Food Lime 01, Poly Haven (CC0). A compact copy of
// the textured mesh is shared by every piece of fruit in both loads.
const n=new DataView(model.buffer,model.byteOffset).getUint32(0,true);
const data=new Int16Array(model.buffer,model.byteOffset+4,n*8);
const indices=new Uint16Array(model.buffer,model.byteOffset+4+n*16);
const lime=new T.BufferGeometry();
for(const [key,size,offset,scale] of [['position',3,0,30000],['normal',3,3,32000],['uv',2,6,32000]]){
 const array=new Float32Array(size*n);
 for(let i=0;i<n;i++)for(let j=0;j<size;j++)array[i*size+j]=data[i*8+j+offset]/scale;
 lime.setAttribute(key,new T.BufferAttribute(array,size))
}
lime.setIndex(new T.BufferAttribute(indices,1));

export function basket(m,ripe){
 const weave=new Batch(.83),fruit=new Batch(),r=dice(ripe?299:854);
 const radius=t=>.149+.108*t+.019*sin(Math.PI*t);
 const edge=(angle,t,d=0)=>{
   const a=angle+.042*t,R=radius(t)+d+.00146*sin(3*a+2*t);
   return v(R*sin(a),1.741+.171*t+.002*sin(a*3),R*cos(a))
 };
 const ribs=46;
 // A tight interlace, with darker recessed fibres and a doubled binding.
 weave.cyl(0,1.776,0,.14,.19,.07,0x734527,40);
 for(let i=0;i<ribs;i++){
   const a=TAU*i/ribs,b=TAU*(i+1)/ribs;
   for(let t=0;t<1;t+=.25){
     weave.beam(edge(a,t),edge(a,t+.25),.0047,col(0xb58b51,.63+.48*r()),.0047,5)
   }
   for(let h=0;h<12;h++){
     const low=h/12,high=low+.079,d=((i+h)%2?1:-1)*.0057;
     const reed=col(h===2||h===9?(ripe?0x87291e:0x3f5448):0xd29952,.73+.36*r());
     weave.face(edge(a,low,d),edge(b,low,-d),edge(b,high,-d),edge(a,high,d),reed,null,[.58,.64,1.05,1.04])
   }
   for(const t of [0,.955,1]){
     const tone=col(t===.955?0x754624:0xe3bc7f,.76+.25*r());
     weave.beam(edge(a,t),edge(b,t),.0068,tone,.0068,7)
   }
   if(i%3===0)weave.beam(edge(a,.908,.006),edge(a,1.023,.006),.0032,0xe9c590,.0032,5)
 }
 // Offset each tier so the upper fruit rests on the layer beneath.
 weave.cyl(0,1.863,0,.215,.223,.039,ripe?0x74421f:0x4a5214,36);
 for(const [rad,y,count] of [[.2,1.909,17],[.13,1.922,11],[.059,1.93,5],[.164,1.964,13],[.09,1.981,7],[.02,1.99,1]]){
   const angle=r()*TAU;
   for(let j=0;j<count;j++){
     const a=angle+TAU*(j+r()*.07)/count,s=.97+r()*.19;
     const green=ripe?.4+r()*.38:.81+r()*.36;
     const hue=new T.Color(ripe?3.4:1.1,green,ripe?.45:.96).multiplyScalar(.79+.28*r());
     fruit.add(lime,rad*cos(a),y+.009*r(),rad*sin(a),s,s,s,hue,[r()*TAU,a,r()*TAU],false)
   }
 }
 const goods=new T.MeshStandardMaterial({map:m.tex.citrus,normalMap:m.tex.zest,normalScale:new T.Vector2(.78,-.78),roughness:.54,vertexColors:true});
 // The outline and colour bands survive beyond the point where the
 // individual fruit and split fibres fall below a few pixels.
 const far=new Batch(.83);
 for(let h=0;h<5;h++)far.cyl(0,1.758+.034*h,0,radius(h/5),radius((h+1)/5),.035,h===3?0x78552c:0xbc8d53,14);
 far.egg(0,1.906,0,.236,.104,.236,ripe?0xc67023:0x92933f,null,10);
 return [[weave.build(),m.linen],[fruit.build(),goods],[far.build(),m.linen]]
}
