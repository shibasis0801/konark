// CC BY-SA 4.0, PJeganathan (front) and Pinakpani (relief).
// The atlas contains nine bytes per point in a right/down/forward camera
// basis. Farther points have positive depth. No surveyed scale is implied.
import fs from 'node:fs';
const atlas=process.argv[2]||'../asset-research/atlas';
const clouds=JSON.parse(fs.readFileSync(atlas+'/Konark-atlas.html','utf8').split('clouds=')[1].split(';\nconst $=')[0]);
const clip=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
function reconstruct(name,W,H){
 const wheel=name==='front',data=Buffer.from(clouds[name].data,'base64'),n=W*H;
 const buckets=Array.from({length:n},()=>[]),tone=new Float32Array(n),count=new Uint16Array(n);
 // Rectify the wall in the local camera plane, or unwrap just the stone
 // annulus. Discard the bottom of the frame crossed by a modern guard rail.
 for(let a=0;a<data.length;a+=9){
   const x=(data.readInt16LE(a)+(wheel?9668:7505))*650/(wheel?19398:16711);
   const y=(data.readInt16LE(a+2)+(wheel?6456:8800))*650/(wheel?19398:16711);
   const z=data.readInt16LE(a+4);let u,v,h;
   if(wheel){
     if(y>375)continue;
     const dx=x-326.5,dy=(247-y)*1.011;
     const radius=Math.hypot(dx,dy);
     u=(1+Math.atan2(dx,dy)/(Math.PI*2))%1;
     v=(radius-201)/36;
     h=-z-742+.86*dx+1.36*dy;
     if(h< -329||h>491)continue
   }else{
     v=(y-55-.057*(x-300))/346;
     u=(x-31-v*47)/441;
     h=5650+7.61*x-23*y-z;
     if(Math.abs(h)>3200)continue
   }
   if(u<0||u>=1||v<0||v>=1)continue;
   const index=Math.floor(v*H)*W+Math.floor(u*W);
   buckets[index].push(h);count[index]++;
   tone[index]+=data[a+6]*.23+data[a+7]*.65+data[a+8]*.12;
 }
 const depth=new Float32Array(n),strength=new Float32Array(n);
 for(let i=0;i<n;i++)if(count[i]){
   const b=buckets[i].sort((a,b)=>a-b);
   depth[i]=b[b.length>>1];tone[i]/=count[i];strength[i]=1
 }
 const idx=(x,y)=>(wheel?(x+W)%W:clip(x,0,W-1))+W*clip(y,0,H-1);
 // Symmetry only supplies the occluded arc. No central hub or railing enters
 // the model. Repeated relaxation fills tiny unobserved patches in the wall.
 const observed=count.reduce((sum,c)=>sum+c,0);
 if(wheel)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=idx(x,y),other=idx(x+W/2,y);
   if(x>W*.31&&x<W*.69&&strength[other]){depth[k]=depth[other];tone[k]=tone[other];strength[k]=1}
 }
 const tmp=new Float32Array(n);
 for(let step=0;step<42;step++){
   for(const f of [depth,tone]){
     for(let y=0;y<H;y++)for(let x=0;x<W;x++){
       const k=idx(x,y);
       let sum=f[k]*strength[k]*2,w=strength[k]*2;
       for(const j of [idx(x-1,y),idx(x+1,y),idx(x,y-1),idx(x,y+1)]){
         sum+=f[j]*strength[j];w+=strength[j]
       }
       const retain=step<3?.24:strength[k]===1?.86:0;
       tmp[k]=f[k]*retain+sum/(w||1)*(1-retain)
     }
     f.set(tmp)
   }
   for(let i=0;i<n;i++)if(!strength[i]&&tone[i])strength[i]=.58;
 }
 const bytes=Buffer.alloc(n*2);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=idx(x,y);let local=0;
    for(let j=-5;j<=5;j+=2)for(let k=-5;k<=5;k+=2)local+=depth[idx(x+k,y+j)]/36;
    // Reduce the slowly varying carrier plane without removing large motifs.
    const h=wheel?clip(.5+(.91*depth[i]-.55*local)/420):clip(.52+(depth[i]-.71*local)/1730);
    bytes[i*2]=Math.round(h*255);
    bytes[i*2+1]=Math.round(255*clip(tone[i]/(wheel?218:166)));
 }
 fs.writeFileSync('src/'+name+'depth.bin',bytes);
 console.log(name,observed,'retained points',count.filter(x=>x>0).length,'observed cells of',n);
 if(!observed||!depth.every(Number.isFinite))throw Error(name);
}
reconstruct('front',768,32);
reconstruct('relief',176,128);
