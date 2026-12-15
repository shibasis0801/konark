import {panels} from './detail.js';
import {portals} from './portal.js';
import {field} from './field.js';
import {sculpt} from './lithic.js';
import {v,clamp,mix,col,Batch,grid,mesh,dice,at,sin,cos,PI,TAU} from './geometry.js';

// Each rectangle selects a photographed carving, excluding modern surroundings.
// Fluting and the inset relief change depth in object space, in addition to the
// tiny grooves supplied by the bump map.
export function ornament(parent,m){
 const options={},R=dice(39471);
 for(let [key,W,H,C] of [['gallery',500,543,0xffefde],['elephants',500,750,0xfff2e5],['procession',500,333,0xf8ecdd],['shrine',500,500,0xe7c9ab],['wall',500,389,0xf2e4d4],['sun',598,720,0xa7b3b6],['surya',1600,2188,0xabbfca]]){
   const batch=new Batch();
   const mat=sculpt(m,key,key==='surya'?.002:key==='sun'?.009:.004);
   if(key==='surya')mat.roughness=.59;
   options[key]={W,H,C,mat,batch,sample:field(key)};
 }
 function panel(key,location,local,box,bright=1,depth=0,nx=4,ny=6){
   const {batch,W,H,C,mat,sample}=options[key];
   const [x,z,a]=location,[dx,y,dz,w,h]=local;
   const [u0,v0,u1,v1]=box;
   const l=u0/W,r=u1/W,b=1-v1/H,t=1-v0/H;
   const face=col(C,bright);
   if(!depth && h>.45 && w>.3){
     depth=Math.min(.112,w*.061);nx=16;ny=24;
   }
   if(!depth){
     batch.frame(x,0,z,a);
     batch.face(v(dx-w*.5,y-h*.5,dz),v(dx+w*.5,y-h*.5,dz),v(dx+w*.5,y+h*.5,dz),v(dx-w*.5,y+h*.5,dz),face,[l,b,r,b,r,t,l,t],[.91,.87,1.02,1.04]);
     return
   }
   const stair=key==='gallery'&&h>1.52&&w>1.1;
   if(stair){nx=Math.max(34,nx);ny=Math.max(ny,Math.ceil(19*h));depth=.161}
   if(key==='sun'){nx=60;ny=122}
   const s=grid(nx,ny,(u,w1)=>{
     const tu=mix(l,r,u),tv=mix(b,t,w1);
     const edge=Math.min(1,Math.min(u,1-u)*19,Math.min(w1,1-w1)*31);
     const ridge=Math.pow(Math.max(0,sin(u*PI)),.55);
     const hRelief=sample(tu,tv);
     const profile=key==='surya'?.136*ridge+.94*hRelief:stair?(.52*ridge+.65*hRelief+.33*hRelief**2):(.37*ridge+.99*hRelief);
     const projection=depth*edge*profile;
     return [dx+w*(u-.5),y+h*(w1-.5),dz+projection,null,tu,tv]
   });
   batch.frame(x,0,z,a);batch.add(s,0,0,0,1,1,1,face,null,false,1,1);s.dispose()
 }
 const portal=portals(parent,m,panel);
 const flower=[9,250,348,290],elephant=[26,53,490,120];
 // Edges below the corbelled courses, seen in the 19th-century photographs.
 function eaves(x,z,r,y,h,outline,section){
   for(let k=0;k<4;k++)for(let i=1;i<outline.length;i++){
     const [a,u]=outline[i-1],[b,w]=outline[i];
     if(b-a<.076)continue;
     const key=section%3===0?'elephants':'procession';
     panel(key,[x,z,k*PI/2],[r*(a+b)*.5,y,r*w+.016,(b-a)*r,h],key==='elephants'?elephant:flower,section%3===0?.95:.8)
   }
 }
 function main(x,z,k,d,r,h,bottom,door){
   const pos=[x,z,k*PI/2];
   if(!door){
     panel('sun',pos,[0,bottom+.43*h,d+.514,r*.195,h*.422],[274,247,380,491],1.42,.21,36,72);
   }else portal.threshold(pos,d,bottom)
 }
 function deul(x,z,rad){
   for(let k=0;k<4;k++){
     const loc=[x,z,k*PI/2];
     for(let s of [-1,1])for(let [center,width,protrude] of [[.132,.066,1.222],[.384,.091,1.103],[.627,.084,1.046],[.889,.082,1.]]){
       for(let i=0;i<23;i++){
         const y0=16+41*i/23,y1=16+41*(i+1)/23;
         const rb=rad(i/23),rt=rad((i+1)/23);
         const p=(r,dy,t)=>v((s*center+t*width)*r,dy,r*protrude+.1);
         const {batch,W,H}=options.gallery;
         batch.frame(...[x,0,z,k*PI/2]);
         const u=i%3===0?10:i%3===1?215:411;
         const uv=(a,b)=>[a/W,1-b/H];
         batch.face(p(rb,y0,-.52),p(rb,y0,.52),p(rt,y1,.52),p(rt,y1,-.52),col(0xf9dfc5,.6+.28*R()),[...uv(u,326),...uv(u+79,326),...uv(u+79,204),...uv(u,204)],[.85,.89,1.,1.]);
       }
     }
     panel('sun',loc,[0,18.32,rad(.05)*1.222+.83,1.43,2.51],[274,247,380,491],1.18,.19,24,44);
   }
 }
 function flight(x,z,a,len,w,h,n){
   if(w<3.9)return;
   for(let s of [-1,1]){
     const side=[x+sin(a)*len/2+cos(a)*s*(w/2+.954),z+cos(a)*len/2-sin(a)*s*(w/2+.954),a+s*PI/2];
     for(let j=0;j<6;j++){
       let r=(j+.5)/6-.5,t=(j+1)/6;
       const z0=h*(j+1)/6;
       const cells=Math.max(1,Math.round(z0/1.8));
       for(let n=0;n<cells;n++){
         const tw=len/6,hh=(z0-.024)/cells;
         const plate=[[4,211,91,526],[199,202,298,528],[405,202,490,529]][(j+n)%3];
         panel('gallery',side,[s*len*r,.134+hh*(n+.5),-.002,tw*.682,hh],plate,.94,.14,w<5?19:47,Math.floor((w<5?27:62)*hh));
         for(const f of [-1,1]){
           const p=(j+n+(f>0?1:0))%2;
           panel('gallery',side,[s*len*r+f*tw*.421,.134+hh*(n+.5),-.004,tw*.159,hh],p?[308,208,343,526]:[157,213,191,525],1,.082,12,64)
         }
       }
       panel('procession',side,[s*len*r,h*t+.185,.031,len/6-.013,.17],flower,.9);
     }
     const loc=[x,z,a];
     panel('elephants',loc,[s*(w*.5+.43),.52,len+.027,.97,.957],[148,117,349,531],1.08,.093,15,26)
   }
   portal.treads([x,z,a],len,w,h,n)
 }
 function gateways(x,z,a,gate){
   portal.gatehouse(x+gate*cos(a),z-gate*sin(a),a)
 }
 function base(x,z,yaw,len,offset,h){
   const loc=[x,z,yaw];
   for(let k=0;k<Math.round(len/2.6);k++){
     const w=len/Math.round(len/2.6),a=-len*.5+w*(k+.5);
     panel('wall',loc,[a,h*.48,offset+.04,w,h*.49],k%2?[103,2,272,238]:[270,2,437,238],.84,.08,15,18);
     panel('procession',loc,[a,h*.817,offset+.398,w,.198],flower,.87);
     panel('elephants',loc,[a,h*.143,offset+.47,w,.331],elephant,1);
   }
 }
 function finish(){
   portal.finish();
   for(const [key,{mat,batch}] of Object.entries(options))if(batch.size){
     const before=parent.children.length;
     panels(batch,parent,mat,false);
     if(key==='wall'||key==='procession'||key==='elephants')
       for(let i=before;i<parent.children.length;i++)parent.children[i].userData.noMirror=true;
   }
 }
 return {eaves,main,deul,flight,gateways,base,panel,finish}
}
