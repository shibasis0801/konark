import * as T from 'three';
import {surface} from './surface.js';
import {craft} from './props.js';
import {v,mesh,dice} from './geometry.js';
import {bellMetal} from './metal.js';
import {offering} from './plan.js';

// Shared by the row of flames and the hall's reflected light.
export const votive={value:-1};

// The nearest reflected lamp and the portal of each room can be evaluated
// locally. No shadow cube or scene-wide point light for each individual wick.
const bounce=`
 uniform vec4 chamber;
 uniform float sheen;
 uniform float votiveTime;
 uniform vec2 giftStand;
 vec3 lampBounce(vec3 ray,vec3 n,vec3 eye,vec3 base,float scale,float phase){
   float r=dot(ray,ray);
   vec3 l=ray*inversesqrt(r+.00001);
   float f=.16+.84*max(0.,dot(n,l));
   float isMetal=step(1.1,sheen);
   float spec=pow(max(0.,dot(normalize(eye+l),n)),mix(29.+sheen*63.,92.,isMetal));
   float heat=.98+.053*sin(cloudTime*10.4+phase)+.027*cos(cloudTime*18.92-phase*7.);
   // Metals reflect dark body + crisp golden firelight specular instead of chalky diffuse bounce
   vec3 diffPart=f*base*mix(1.,.18,isMetal);
   vec3 specPart=spec*(vec3(.063)+base*mix(1.72,3.4,isMetal))*sheen;
   return vec3(1.,.436,.126)*(diffPart+specPart)*scale*heat/(.26+r);
 }
 vec3 innerLight(vec3 p,vec3 n,vec3 eye,vec3 base,vec3 exterior){
   vec3 local=p-chamber.xyz;
   float mode=chamber.w, h=local.y;
   vec2 q=local.xz,a=abs(q);
   float edge=0.,ao=1.,outer=0.,light=0.;
   vec3 c=vec3(0.),sunward=vec3(0.);
   vec3 dir=sign(local);
   float sky=clamp(1.26-.45*skyPhase,.33,1.2);
   if(mode<1.5){
      // Main hall and western passage.
      vec2 delta=abs(a-vec2(3.8));
      float pillar=max(delta.x,delta.y);
      edge=min(abs(max(a.x,a.y)-9.14),abs(pillar-1.07));
      float nearGate=max(a.y,q.x);
      float lateral=nearGate==a.y?a.x:a.y;
      float gap=1.-smoothstep(.62,2.4+.19*abs(nearGate-13.),lateral);
      float spill=gap*(.28+.72*smoothstep(4.,16.,nearGate));
      light=.76*spill+.27*smoothstep(0.,10.,nearGate);
      sunward=nearGate==a.y?vec3(0.,.68,dir.z):vec3(1.,.68,0.);
      c+=lampBounce(vec3(2.12*dir.x,1.21,7.92*dir.z)-local,n,eye,base,2.86,q.x+q.y*.04);
      c+=lampBounce(vec3(2.13*dir.x,1.08,3.8*dir.z)-local,n,eye,base,2.79,q.y*.29);
      if(votiveTime>0.){
         vec3 wick=vec3(giftStand.x,.736,giftStand.y+.21);
         c+=lampBounce(wick-local,n,eye,base,1.24*smoothstep(0.,.65,votiveTime),.3);
      }
      if(q.x< -8.8){
         light=.04+.34*smoothstep(-15.,-8.8,q.x);
         edge=1.65-a.y;
         c+=lampBounce(vec3(q.x< -17.6?-21.47:-13.53,1.69,dir.z*1.34)-local,n,eye,base,1.04,dir.z*13.);
      }
      outer=.49*smoothstep(13.,16.4,nearGate);
   }else if(mode<2.5){
      // The main image receives reflected light from the flanking stands and
      // lower, scattered offerings. A cool sliver marks the eastern passage.
      light=.14+.27*smoothstep(0.,5.,q.x)*(1.-smoothstep(1.,2.89,a.y));
      sunward=vec3(1.,.47,0.);
      edge=5.-max(a.x,a.y);
      float plinth=max(abs(q.x+1.63)-1.1,a.y-1.9);
      edge=min(edge,abs(plinth));
      c+=lampBounce(vec3(.64,4.61,.71)-local,n,eye,base,.892,2.98);
      c+=lampBounce(vec3(.2,1.42,1.78*dir.z)-local,n,eye,base,3.33,1.8*dir.z);
      c+=lampBounce(vec3(-.41,1.49,.66*dir.z)-local,n,eye,base,1.13,2.4);
      c+=lampBounce(vec3(1.66,3.36,1.93*dir.z)-local,n,eye,base,2.32,3.4);
      c+=lampBounce(vec3(-3.77,1.16,3.89*dir.z)-local,n,eye,base,1.96,1.64);
   }else if(mode<3.5){
      float s=mode<2.8?.92:.53;
      float porch=step(5.*s,q.x);
      sunward=vec3(1.,.65,0.);
      light=.21+.69*smoothstep(2.,14.,q.x/s);
      edge=(4.31-abs(q.y/s))*s;
      c+=lampBounce(vec3((.08+porch*11.19)*s,1.14*s,dir.z*1.76*s)-local,n,eye,base,3.52*s*s,dir.z);
      outer=smoothstep(4.08,4.6,a.y/s)+smoothstep(13.,14.,q.x/s);
   }else if(mode<4.5){
      light=.82;
      sunward=vec3(dir.x*.61,.61,dir.z*.61);
      outer=.47;
      edge=2.;
   }else{
      light=.26+.58*smoothstep(.35,3.5,q.y);
      sunward=vec3(.38,.6,1.);
      edge=3.-length(q);
      vec3 source=p.z>63.?vec3(dir.x*2.68,1.8,-.43):vec3(1.86,1.08,-1.44);
      c+=lampBounce(source-local,n,eye,base,3.2,dir.x);
      outer=.137;
   }
   ao=.53+.47*smoothstep(.01,.87,max(0.,edge)+max(0.,h)*.82);
   if(mode<1.5 && h<.604){
      vec2 d=vec2(a.x,q.y)-giftStand;
      if(h<.06)ao*=.37+.63*smoothstep(-.03,.33,length(max(abs(d)-vec2(.673,.321),0.)));
      if(h>.59){
         float foot=min(length(d-vec2(.462,0.))-.069,min(length(d-vec2(-.395,.092))-.051,length(d-vec2(-.412,-.15))-.065));
         if(q.x<0.||votiveTime>=0.)foot=min(foot,length(d*vec2(.86,1.3))-.035);
         if(q.x>0.)foot=min(foot,length(vec2(max(0.,abs(d.x)-.27),d.y-.203))-.028);
         ao*=.43+.57*smoothstep(-.02,.108,foot);
      }
   }
   float direct=max(0.,dot(n,normalize(sunward)));
   float up=n.y*.5+.5;
   float fade=1.-.73*smoothstep(3.,15.,h);
   vec3 air=vec3(.124,.097,.081)+vec3(.109,.136,.175)*up;
   // Historical Konark lime-plaster (chunam) patina: warm trowel mottling,
   // rising oil-lamp soot toward the corbelled ceiling and damp stone plinth stain.
   if(sheen<.04){
      float trowel=.88+.12*sin(local.x*2.9+local.z*2.3)*cos(h*3.7+local.x*1.4)+.07*sin(local.x*9.4-local.z*8.2+h*6.1);
      float soot=1.-.28*smoothstep(2.4,9.5,h);
      float damp=1.-.22*(1.-smoothstep(0.,1.35,h));
      base*=trowel*soot*damp*vec3(.96,.92,.87);
   }
   if(mode>1.5&&mode<2.5&&sheen<.04)c*=.19;
   c+=fade*base*(air+vec3(.65,.795,1.)*(.29+direct*1.5)*sky*light);
   c+=base*vec3(.116,.068,.024)*(.44+.56*up);
   vec3 reflected=reflect(-eye,n);
   float gloss=pow(max(dot(reflected,normalize(sunward)),0.),19.);
   c+=vec3(.815,.918,1.)*gloss*light*sheen*.57;
   if(mode>1.5&&mode<2.5&&sheen<.04)c*=.664;
   if(mode>1.5&&mode<2.5&&h<.075){
      float d=length(vec2(q.x-.2,a.y-1.78));
      ao*=.36+.64*smoothstep(.12,.8,d);
   }
   if(sheen>1.1){
      // Authentic hammered Kalinga bell-metal: deep burnished espresso-bronze body,
      // sharp molten gold firelight bands, and cool doorway reflection catchlight.
      float ndv=max(dot(eye,n),0.);
      float fres=pow(1.-ndv,3.4);
      float horiz=exp(-pow((reflected.y+.04)/.17,2.));
      float glint2=exp(-pow((reflected.y-.18)/.08,2.));
      float azGlint=.45+.55*sin(atan(reflected.z,reflected.x)*4.+cloudTime*1.4);
      vec3 bronzeBody=base*vec3(.42,.34,.24);
      vec3 env=mix(vec3(.022,.011,.005),vec3(1.25,.72,.22)*azGlint,horiz)+vec3(.65,.38,.12)*glint2;
      env+=vec3(.30,.42,.58)*pow(max(0.,dot(reflected,normalize(sunward))),16.)*light*sky;
      c=c*.78+bronzeBody*env*(.32+1.25*fres);
   }
   return mix(c*ao+exterior*.058,exterior,clamp(outer,0.,.97));
 }
`;
export function palette(m,x,y,z,kind){
 const origin={value:new T.Vector4(x,y,z,kind)};
 function lit(mat,shine){
    const icon=mat.map===m.tex.surya,prev=mat.onBeforeCompile,k=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>k+'-room'+(icon?'surya':'');
    mat.onBeforeCompile=function(shader,r){
      prev.call(this,shader,r);
      if(icon)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float luma=dot(diffuseColor.rgb,vec3(.27,.61,.12));
         float value=pow(max(luma,0.),.73)*.48;
         diffuseColor.rgb=mix(vec3(.9,.952,1.)*value,diffuseColor.rgb,.115);
         diffuseColor.rgb*=1.+1.41*smoothstep(.68,.84,vMapUv.y);
      `);
      shader.uniforms.chamber=origin;shader.uniforms.sheen={value:shine};
      shader.uniforms.votiveTime=votive;
      shader.uniforms.giftStand={value:new T.Vector2(offering[0]-12,offering[1])};
      shader.fragmentShader=shader.fragmentShader.replace('void main() {',bounce+'\nvoid main() {').replace('#include <opaque_fragment>',`
        outgoingLight=innerLight(bakedPoint-coastOrigin,inverseTransformDirection(normal,viewMatrix),
          normalize(cameraPosition-bakedPoint),diffuseColor.rgb,outgoingLight);
        #include <opaque_fragment>
      `)
    };
    return mat
 }
 function stone(map,normalMap,strength,scale,shine){
   return lit(new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(strength,strength),
      vertexColors:true,color:new T.Color(...scale),roughness:.81,side:T.DoubleSide}),shine)
 }
 return {
    stone:stone(m.tex.stone,m.tex.relief,.51,[1.26,1.69,2.4],.085),
    terracotta:lit(new T.MeshStandardMaterial({map:m.tex.stone,normalMap:m.tex.relief,normalScale:new T.Vector2(.38,.38),
      vertexColors:true,color:new T.Color(1.34,1.52,1.92),roughness:.44,metalness:.03,side:T.DoubleSide}),.42),
    plaster:stone(m.tex.grain,m.tex.patina,.58,[2.48,2.24,2.14],.029),
    floor:lit(kind>2?surface(m,'redstone',2.12,.46):surface(m,'granite',1.95,.33,.89),.63),
    goods:()=>lit(craft(m).clone(),.52),
    surface:(key,light,depth)=>lit(surface(m,key,light,depth),.15),
    bronze:lit(bellMetal(m),1.32),
    tint:lit(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}),.07),
    carving:key=>lit(new T.MeshStandardMaterial({map:m.tex[key],bumpMap:m.tex[key],bumpScale:.003,vertexColors:true,side:T.DoubleSide,roughness:.65}),.175)
 }
}

// Slowly falling particles become visible only in the light from an opening.
export function dust(parent,x,y,z,w,h,d,clock){
 const g=new T.BufferGeometry(),r=dice(76231),points=[];
 for(let j=0;j<385;j++)points.push((r()-.5)*w,r()*h,(r()-.5)*d);
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{clock,height:{value:h}},vertexShader:`
   uniform float clock,height;
   varying float strength;
   void main(){
     vec3 p=position;
     p.y=mod(p.y-clock*.053,height);
     p.x+=.13*sin(clock*.784+p.z*11.+p.y);
     p.z+=.26*cos(clock*.43+p.x*7.);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(9./max(.1,-eye.z),1.5,4.);
     strength=(.089+.083*sin(1.54*clock+5.*p.z))*(1.-smoothstep(6.,18.,-eye.z))*smoothstep(.08,1.2,-eye.z);
   }`,fragmentShader:`
    varying float strength;
    void main(){float a=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.814,.53,a*strength);}
   `});
 const pts=new T.Points(g,mat);pts.position.set(x,y,z);parent.add(pts)
}
