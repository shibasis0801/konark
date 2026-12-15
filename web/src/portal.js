import {panels} from './detail.js';
import {Batch,v,col,dice,grid,clamp,mix,PI,TAU,cos,sin} from './geometry.js';
import {field} from './field.js';
import {sculpt} from './lithic.js';

// Pratishkhedekar's photograph, surveyed in a 640 x 960 working frame.
// The two jambs diverge slightly in the source. Sample each with its own
// perspective correction. Profile and returns are reconstructed in metres.
export function portals(parent,m,panel){
 const blocks=new Batch(3.31),carving=new Batch(),sample=field('door'),R=dice(63937);
 const seam=0x514036,sand=0xfbe6cd,highlight=0xfff6e0;
 const paint=(n=1)=>col(sand,n*(.89+.173*R()));
 const ribs=[0,.078,.11,.19,.225,.318,.354,.435,.56,.68,.73,.785,.895,.93,1];
 const shape=[.005,.21,.12,.34,.19,.39,.27,.45,.47,.62,.51,.73,.72,.92,1];
 function arch(loc,base,d,x,h,wide,projection,detail){
   const [cx,cz,yaw]=loc;
   blocks.frame(cx,0,cz,yaw);carving.frame(cx,0,cz,yaw);
   // A continuous, mitred section. Each band carries its own relief and
   // returns into the shadow joint of the preceding one.
   for(let i=1;i<ribs.length;i++){
     const start=ribs[i-1],end=ribs[i],mid=(start+end)*.5;
     const depth=d+shape[i]*projection,w=(end-start)*wide;
     const ledge=base+h+start*wide;
     const relief=(i%2?.028:.015)*(wide+.35);
     for(const s of [-1,1]){
       blocks.box(s*(x+mid*wide),(base+ledge)*.5,d-.13,w+.007,ledge-base,.26+2*(depth-d),col(0x95877a,.65+.026*i));
       if(!detail&&i%2===0)continue;
       const part=grid(detail?7:4,detail?88:37,(u,t)=>{
         const r=mix(start,end,u),height=h+wide*r;
         const a=s===-1?mix(217,120,r)-(1-t)*(2+8*r):mix(374,472,r)+(1-t)*r*6;
         const b=mix(922,666-100*r,t);
         const q=sample(a/640,1-b/960);
         const bulge=Math.pow(sin(PI*u),.52);
         const z=depth+.001+bulge*(relief*(.297+q*1.54)+.007*cos(4*PI*u));
         return [s*(x+r*wide),base+t*height,z,null,a/640,1-b/960]
       });
       carving.add(part,0,0,0,1,1,1,col(0xbecaca,1.47+R()*.184),null,false);part.dispose()
     }
     blocks.box(0,base+h+mid*wide,d-.13,2*(x+end*wide),w+.006,.26+2*(depth-d),col(0x91887b,.66+.02*i));
     const lintel=grid(detail?99:40,detail?7:4,(t,u)=>{
       const r=mix(start,end,u),a=mix(217-r*97,374+r*98,t),b=666-100*r+1.6*t;
       const z=depth+.001+Math.pow(sin(PI*u),.52)*relief*(.322+1.7*sample(a/640,1-b/960));
       return [(x+r*wide)*(2*t-1),base+h+r*wide,z,null,a/640,1-b/960]
     });
     carving.add(lintel,0,0,0,1,1,1,col(0xc6d2d2,1.55),null,false);lintel.dispose()
   }
   for(const s of [-1,1])for(const [height,dy,p] of [[.052,.10,.106],[.131,.046,.071],[.201,.085,.044],[.278,.04,.09],[.335,.05,.029]]){
     blocks.box(s*(x+wide*.50),base+height,d+.061,wide+.052,dy,.17+projection*2+p,paint(.66))
   }
 }
 function threshold(loc,d,base){
   d+=.591;
   arch(loc,base,d+.635,1.631,5.98,1.511,.476,loc[2]===0);
   const top=base+7.49;
   // Receding, square-cut shoulders above the stone portal.
   for(let s of [-1,1])for(let i=0;i<7;i++){
     const w=.47+i*.268,outer=3.531;
     blocks.box(s*(outer-w*.5),top+.127+i*.235,d+.38,w,.226,1.296-.079*i,paint(.88));
     blocks.box(s*(outer-w*.5),top+.208+i*.235,d+.967-i*.041,w,.043,.176,paint())
   }
   blocks.box(0,top+1.799,d+.27,7.244,.314,1.145,paint(.76));
   blocks.box(0,top+1.971,d+.251,7.467,.109,1.379,paint(1.12));
 }
 // The closest courses are separate stones. The slight breaks in alignment
 // let glancing sunlight pick up the joints, especially on the inner cheeks.
 function courses(xmin,xmax,y0,y1,z,n,width){
   const h=(y1-y0)/n;
   for(let j=0;j<n;j++){
     const y=y0+(j+.5)*h;
     let x=xmin;
     while(x<xmax-.001){
       let w=width*(.73+.52*R());
       if(x+w+.34>xmax)w=xmax-x;
       const dx=z+.011*R();
       blocks.offsetU=R()*5;blocks.offsetV=R()*5;
       blocks.box(x+w*.5,y,dx-.074,w-.013,h-.011,.148,paint(.912));
       blocks.box(x+w*.5,y+h*.5-.013,dx-.002,w-.029,.014,.007,paint(1.21));
       x+=w
     }
   }
   blocks.offsetU=blocks.offsetV=0;
 }
 function lotus(x,y,z,size){
   for(const [drop,r,R,h] of [[.026,.99,1,.074],[.081,.925,.954,.061],[.121,.828,.871,.031],[.127,.798,.777,.044],[.214,.255,.34,.19],[.29,.159,.226,.061]])
     blocks.cyl(x,y-drop,z,size*r,size*R,h,paint(.95),48);
   for(let layer=0;layer<2;layer++){
     const n=layer===0?24:14;
     for(let k=0;k<n;k++){
       const patch=grid(8,10,(u,t)=>{
         const a=(k+.31*layer+(u-.5)*(.3+.76*sin(PI*t)**.56))*TAU/n;
         const r=size*(layer===0?.425+t*.487:.182+t*.466);
         const h=sin(PI*t)**.46*(.072+.109*sin(PI*u)**.66+.024*cos(TAU*u*2));
         return [x+r*cos(a),y-(.093+layer*.069+h*(1.11-t*.43)),z+r*sin(a)]
       });
       blocks.add(patch,0,0,0,1,1,1,paint());patch.dispose()
     }
   }
 }
 function passage(loc){
   const [cx,cz,a]=loc;
   for(let s of [-1,1]){
     const wall=[cx+s*2.4*cos(a),cz-s*2.4*sin(a),a-s*PI*.5];
     blocks.frame(wall[0],0,wall[1],wall[2]);
     courses(-3.588,3.588,.018,5.02,.032,11,1.29);
     for(const [y,h,w] of [[.093,.186,.213],[.225,.065,.173],[.331,.129,.138],[.451,.097,.161],[.541,.061,.19],[1.143,.083,.115],[3.618,.092,.118],[4.259,.192,.138],[4.418,.095,.201],[4.581,.221,.253],[4.758,.085,.283]])
       blocks.box(0,y,w*.5,7.26,h,w+.014,paint());
     // Recessed bays sit between octagonal shafts with broad, square capitals.
     for(let j=0;j<3;j++){
       const x=(j-1)*2.212;
       blocks.box(x,2.354,.061,1.813,2.496,.08,seam);
       const key=j===1?'elephants':s<0?'gallery':'wall';
       const box=j===1?[14,135,489,647]:s===-1?j===0?[2,204,205,530]:[292,210,488,530]:j===0?[111,149,299,378]:[243,16,429,246];
       panel(key,wall,[x,2.368,.109,1.823,2.383],box,.934,.108,53,69);
       for(let k of [-1,1]){
         const y=2.352+k*1.524;
         panel('procession',wall,[x,y,.078,1.812,.45],k===1?[81,8,366,83]:[91,112,421,212],.826,.059,38,12);
         blocks.box(x,2.353+k*1.254,.095,1.85,.048,.149,paint())
       }
     }
     for(let j=0;j<4;j++){
       const x=(j-1.5)*2.212;
       blocks.box(x,2.455,.052,.399,4.96,.132,paint(.77));
       for(const d of [0,1]){
         const y=d?4.876:0,sign=d?-1:1;
         for(const [t,h,w,r] of [[.148,.293,.524,0],[.322,.065,.502,0],[.421,.121,.438,0],[.539,.084,.48,0],[.629,.098,.39,1],[.723,.087,.422,1],[.847,.128,.347,1],[.947,.089,.401,1],[1.02,.051,.36,1]]){
           if(!r)blocks.box(x,y+t*sign,.099,w,h,w*.591,paint());
           else blocks.cyl(x,y+t*sign,.088,w*.521,w*.5,h,paint(),12)
         }
       }
       blocks.cyl(x,2.44,.089,.153,.157,2.81,paint(),12);
       for(let f of [-1,1])blocks.box(x+f*.131,2.44,.188,.034,2.82,.054,paint());
       panel('gallery',wall,[x,2.432,.239,.222,2.807],j%2?[107,13,146,512]:[307,18,344,521],.904,.041,9,56);
       for(const y of [1.088,2.173,2.725,3.801])blocks.cyl(x,y,.084,.186,.179,.059,paint(),12);
     }
   }
   blocks.frame(cx,0,cz,a);
   // Both returns of the lintel are visible from inside the passage.
   for(const s of [1,-1]){
     const loc=[cx,cz,a+(s===1?0:PI)];
     blocks.frame(cx,0,cz,loc[2]);
     blocks.box(0,4.665,-3.29,4.713,.912,.42,paint(.823));
     for(const [y,h,d] of [[4.237,.093,-3.021],[4.344,.062,-3.039],[4.714,.114,-3.056],[4.802,.044,-3.011]])
       blocks.box(0,y,d,4.836,h,.272,paint());
     for(let j=0;j<2;j++)panel('procession',loc,[(j-.5)*2.314,4.519,-3.068,2.291,.301],[6,248,353,289],1.269,.044,49,9)
   }
   blocks.frame(cx,0,cz,a);
   for(let x of [-2.066,2.066])for(let j=0;j<3;j++)blocks.box(x,4.883,(j-1)*2.399,.711,.306,2.39,paint());
   for(let i=0;i<4;i++){
     const z=(i-1.5)*2.212;
     for(const [y,w] of [[4.944,.565],[4.843,.434],[4.771,.301]])blocks.box(0,y,z,4.664,.117,w,paint());
   }
   for(let j=0;j<3;j++){
     const z=(j-1)*2.212;
     lotus(0,5.036,z,j===1?.943:.805);
     for(let s of [-1,1])for(let i of [0,1])blocks.box(s*(1.574-.144*i),4.984+i*.021,z,.115,.116,1.73,paint());
   }
 }
 function gatehouse(cx,cz,a){
   const near=a===0;
   for(const side of [1,-1]){
     const loc=[cx,cz,a+(side===1?0:PI)];
     blocks.frame(cx,0,cz,loc[2]);
     if(near)arch(loc,.009,3.658,2.314,4.219,.893,.282,true);
     for(let s of [-1,1]){
       const c=s*(near?4.479:4.049),w=near?2.548:3.295;
       for(const [y,h,d,stretch] of [[.085,.17,.243,.045],[.23,.101,.204,.006],[.51,.448,.136,0],[.798,.12,.232,.042],[.903,.061,.188,.027],[3.965,.099,.174,.034],[4.323,.112,.216,.057],[4.421,.062,.153,.024],[4.675,.41,.174,0],[4.928,.092,.253,.071],[5.011,.08,.327,.098]])
        blocks.box(c,y,3.58,w+stretch,h,d*2+.04,paint(.925));
       const plate=s*side>0?[8,204,296,528]:[205,204,493,528];
       panel('gallery',loc,[c,2.431,3.633,w-.08,3.011],plate,.817,.149,near?67:19,near?76:24);
       panel('procession',loc,[c,.511,3.743,w-.051,.409],s*side===1?[73,4,340,80]:[86,110,411,208],.893,.051,near?57:17,10);
       for(const [height,depth] of [[4.13,3.681],[4.683,3.794]])
         panel('procession',loc,[c,height,depth,w-.045,height===4.13?.211:.345],[12,249,351,287],.905,.032,near?48:13,6);
       for(let f of [-1,1]){
         blocks.box(c+f*(w*.5-.053),2.407,3.732,.123,3.042,.251,paint(.831));
         blocks.box(c+f*(w*.5-.058),2.407,3.881,.079,3.013,.052,paint());
       }
     }
     for(const [y,h,w,d] of [[5.056,.076,12.18,.178],[5.144,.101,12.09,.101],[5.702,.076,12.127,.132],[5.816,.144,12.294,.224],[5.941,.071,12.453,.293]])
       blocks.box(0,y,4.301,w,h,d*2,paint());
     for(let j=0;j<4;j++){
       const x=(j-1.5)*2.966;
       panel(j%2?'elephants':'procession',loc,[x,5.431,4.362,2.942,.456],j%2?[24,53,485,122]:[74,111,397,208],.887,.043,near?62:18,9);
       for(const s of [-1,1])blocks.box(x+s*1.469,5.427,4.387,.063,.499,.178,paint())
     }
   }
   passage([cx,cz,a])
 }
 // The front and tread are one unbroken surface, from the lower bed
 // round a hand-worn nosing to the joint beneath the following riser.
 function treads([cx,cz,a],len,w,h,n){
   blocks.frame(cx,0,cz,a);
   const rise=h/n,run=len/n,hero=a===0&&cx===12;
   const section=[[-.004,.049],[-.001,.009],[.012,.004],[rise*.48,.001],[rise-.032,0],[rise-.014,.003],[rise-.006,.009],[rise-.001,.024],[rise,.053],[rise,.176],[rise,run+.051]];
   for(let j=0;j<n;j++){
     let l=-w*.5;
     const front=len-j*run;
     while(l<w*.5-.001){
       let span=.878+R()*.887;
       if(l+span+.569>w*.5)span=w*.5-l;
       const phase=R()*12,du=R(),dv=R(),lean=.004*R();
       const uCount=hero?26:10;
       const g=grid(uCount,section.length-1,(u,v,i,k)=>{
         const [dy,dz]=section[k];
         const x=l+u*(span-.009)+.004;
         const step=.5+.32*sin(x*3.12+.21*j)+.18*sin(13.39*x+.694*j);
         const edge=Math.min(u,1-u);
         const wear=(.003+.014*step)*Math.exp(-x*x*.237);
         const corner=.012*Math.max(0,1-14*edge);
         const chip=R()**11*.011+.0024*cos(x*22+phase)+corner;
         const height=dy+lean-(k>3?(wear+chip)*Math.min(1,(k-3)*.32)*(1-.66*dz/run):0);
         const z=front-dz-(k>3&&k<8?chip:0)-.0024*cos(x*21.4+phase);
         return [x,j*rise+height,z,null,du+x*.398,dv+(dy+dz)*.398]
       });
       const tint=col(R()<.56?0xebdac4:0xe0d4c4,.767+.284*R());
       const first=blocks.size;
       blocks.add(g,0,0,0,1,1,1,tint,null,false);
       for(let k=first;k<blocks.size;k++){
         const i=(k-first)%(uCount+1),row=Math.floor((k-first)/(uCount+1));
         const shade=(i===0||i===uCount?.681:1)*[.23,.49,.692,.896,.991,1,1.126,1.074,1,.967,.48][row];
         for(let c=6;c<9;c++)blocks.buf[11*k+c]*=shade;
       }
       g.dispose();l+=span;
     }
   }
 }
 return {gatehouse,threshold,treads,finish(){
   panels(blocks,parent,m.rock);
   const mat=sculpt(m,'door',.0038);mat.roughness=.61;
   panels(carving,parent,mat,false)
 }}
}
