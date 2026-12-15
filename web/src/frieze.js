import * as T from 'three';
import {field} from './field.js';
import {sculpt} from './lithic.js';
import {v,PI,TAU,cos,sin,at,col,dice,grid,mix,clamp,mesh,Batch,smooth} from './geometry.js';
// The section is in metres from the court and the back of the plinth.
// Each course is swept independently. Repeated heights are intentional:
// a projecting lip has an underside that is visible when looking up.
const sections=[
 // height, outward offset, reference y, amplitude (metres), occlusion
 [0,.021,768,0,.4],[.04,.48,766,0,.53],[.067,.49,762,.004,.79],
 [.091,.5,757,.012,1.05],[.112,.486,754,.016,.82],[.121,.361,751,.013,.69],
 [.281,.375,720,.048,.96],[.294,.486,717,.021,.98],[.326,.496,712,.008,1.1],
 [.352,.48,708,.009,1.01],[.36,.326,704,0,.65],[.401,.322,698,.016,.9],
 [.434,.348,693,.022,.99],[.523,.349,677,.035,1.1],[.561,.326,673,.013,1.06],
 [.647,.288,656,.02,.91],[.678,.237,652,0,.69],[.699,.337,648,.007,.89],
 [.743,.396,640,.01,.98],[.793,.423,632,.012,1.03],[.837,.425,624,.019,1.02],
 [.916,.386,614,.012,1.06],[.95,.283,608,0,.75],[.958,.26,606,0,.63],
 [.962,.294,603,.013,.86],[1.012,.305,596,.027,1.02],[1.044,.275,591,0,.96],
 [1.063,.154,587,0,.6],[1.136,.153,580,.031,.92],[1.155,.096,577,.003,.63],
 [1.194,.105,567,.017,1.],[1.213,.149,560,.019,1.04],[1.291,.15,544,.024,1.09],
 [1.302,.061,542,.007,.73],[1.362,.045,531,.08,.91],[1.908,.05,405,.117,1],
 [1.958,.039,397,.075,.83],[1.976,.147,392,.011,.81],[2.037,.158,383,.022,1.06],
 [2.066,.129,379,.002,.72],[2.077,.083,376,.003,.69],[2.121,.118,371,.011,1.03],
 [2.146,.111,364,.012,1.04],[2.16,.084,361,.001,.67],[2.181,.147,357,.01,.86],
 [2.252,.148,344,.021,1.05],[2.272,.12,341,.004,.93],[2.285,.058,338,.007,.75],
 [2.373,.061,321,.103,1.04],[3.257,.06,148,.142,1.04],[3.374,.052,124,.085,.81],
 [3.412,.085,121,.01,.64],[3.437,.234,117,.003,.76],[3.464,.241,116,.024,.89],
 [3.486,.217,113,.017,.86],[3.507,.174,110,.009,.74],[3.642,.175,86,.077,1.],
 [3.666,.237,82,.016,1.01],[3.69,.241,80,.025,1.02],[3.709,.228,78,.012,.78],
 [3.741,.219,75,.01,.84],[3.766,.346,70,.013,.96],[3.832,.362,65,.016,1.05],
 [3.857,.327,60,.005,.83],[3.886,.394,57,.009,.97],[3.968,.422,47,.024,1.],
 [3.989,.399,44,.004,.8],[4.009,.347,41,0,.63],[4.023,.462,39,.005,.81],
 [4.05,.485,35,.014,1.01],[4.092,.501,28,.012,1.07],[4.093,0,27,0,.8]
];
const reference=field('carved');
function bay(variant,level){
 const nx=[28,82,190][level],ny=[13,51,128][level],rows=[];
 for(let k=1;k<sections.length;k++){
   const a=sections[k-1],b=sections[k];
   const n=Math.max(1,Math.ceil((b[0]-a[0])*ny));
   for(let j=0;j<n;j++)rows.push(a.map((x,i)=>mix(x,b[i],j/n)));
 }
 rows.push(sections.at(-1));
 const right=variant!==1;
 const centers=right?[[1120,42],[1189,23],[1258,47],[1344,41]]:[[168,18],[211,19],[275,40],[329,20],[402,42]];
 const bases=right?[[1128,47],[1191,22],[1247,19],[1291,23],[1351,45]]:[[169,20],[213,22],[276,44],[335,22],[389,22]];
 const offset=[224,469,729][variant],flip=variant===2;
 const colors=new T.Color();
 return grid(nx,rows.length-1,(u,vv,i,j)=>{
   const t=flip?1-u:u,[y,z,py,amplitude,brightness]=rows[j];
   const upper=y>=2.275&&y<3.407,lower=y>1.294&&y<=1.96;
   const face=upper||lower;
   let px=right?mix(1060,1396,t):mix(146,417,t);
   if(y<.359)px=offset+232*t;
   if(y>=.359&&y<.948)px=mix(1072,1395,t);
   if(y>=3.411&&y<3.742)px=mix(219,549,t);
   if(y>=3.742)px=mix(343,565,t);
   const tu=px/1400,tv=1-py/907,h=reference(tu,tv);
   // Fluted shafts, abaci, lotus pads and the niches between the projections.
   let relief=0,shade=brightness;
   if(face){
     const foot=upper?2.285:1.304,cap=upper?3.405:1.958;
     const lim=smooth(foot,foot+.048,y)*(1-smooth(cap-.061,cap,y));
     for(const [center,width] of upper?centers:bases){
       const d=(px-center)/width;
       if(Math.abs(d)>=1)continue;
       const round=Math.pow(1-d*d,.36);
       const shaft=width>35;
       let value=(shaft?.076:.031)*round;
       if(shaft){
         const shaftH=(y-foot)/(cap-foot);
         const ring=upper?.18:.44;
         const flutes=.0048*cos(Math.asin(d)*19);
         value+=flutes+.019*Math.exp(-((shaftH-ring)**2)*470)+.024*Math.exp(-((shaftH-.81)**2)*590);
         value+=.012*cos((shaftH-.035)*TAU*7)*smooth(.69,.82,shaftH)
       }
       relief+=lim*value;
       shade*=.73+.27*round;
     }
     shade*=.91+.17*h;
   }
   if(y>.676&&y<.951)relief+=.026*cos(t*TAU*(right?7:6))*sin(PI*(y-.676)/.275);
   if(y>=.119&&y<.297)relief+=.023*sin(PI*(y-.119)/.178);
   const solid=z+amplitude*(h-.29)+relief;
   const s=Math.min(t,1-t);
   const bevel=1-smooth(0,.019,s);
   const end=face?bevel*(solid-.024):bevel*amplitude*(h-.28);
   const d=solid-end-.003*bevel+.0017*sin(61*t+2*y)*sin(30*y-3*t);
   colors.setRGB(1,.97,.93).multiplyScalar(shade*(1-.143*bevel));
   return [u-.5,y,d,colors,tu,tv]
 });
}
// Recessed continuous elephant frieze at ankle height. The raised borders
// turn into the moulding underneath the rounded section of the plinth.
function elephants(m){
  const maps={procession:sculpt(m,'procession',.001),elephants:sculpt(m,'elephants',.001)};
  const stamps=[['procession',207,168,578,329,795,530],['elephants',26,49,242,125,530,795],['elephants',267,49,526,124,530,795]];
  return stamps.map(([key,x0,y0,x1,y1,W,H])=>{
    const sample=field(key);
    return [1,2].map(density=>{
      const geo=grid(49*density,17*density,(u,w)=>{
        const tu=mix(x0,x1,u)/W,tv=1-mix(y1,y0,w)/H;
        const h=sample(tu,tv),lip=1-smooth(0,.104,Math.min(w,1-w));
        const edge=smooth(0,.029,Math.min(u,1-u));
        const z=.418+edge*(.084*h+.031*lip+.003*cos(u*120));
        return [u-.5,.103+.2*w,z,col(0xfff9f0,.81+.18*edge),tu,tv]
      });
      return new T.Mesh(geo,maps[key])
    })
  })
}
export function frieze(parent,material,m){
 const figures=elephants(m);
 const runs=[[-33.5,-24.46,15.8],[-24.46,-11.54,22.795],[-11.54,8.22,15.8],[15.78,27,15.8]];
 const library=[0,1,2].map(variant=>[2,1,0].map(level=>bay(variant,level)));
 for(const side of [-1,1])for(const [a,b,z] of runs){
   const count=Math.round((b-a)/1.878),width=(b-a)/count;
   for(let j=0;j<count;j++){
     const lod=new T.LOD();
     lod.position.set(a+(j+.5)*width,0,side*z);
     lod.rotation.y=side<0?PI:0;
     const variant=j%3;
     for(let l=0;l<3;l++){
       const panel=new T.Mesh(library[variant][l],material);
       // Plinth frieze sits flush on the solid stone platform wall behind it
       // (platform casts the exact shadow and reflects in distant water).
       panel.castShadow=false;panel.receiveShadow=true;
       panel.userData.noMirror=true;
       panel.scale.x=width+.0008;
       const part=new T.Group();part.add(panel);
       if(l<2)for(let i=0;i<3;i++){
         const strip=figures[(j+i)%3][1-l].clone();
         strip.scale.x=width/3+.001;strip.position.x=(i-1)*width/3;
         strip.receiveShadow=true;strip.castShadow=false;
         strip.userData.noMirror=true;part.add(strip)
       }
       lod.addLevel(part,[0,8.5,24][l],.065)
     }
     lod.addLevel(new T.Group(),115,.065);
     parent.add(lod)
   }
 }
}

