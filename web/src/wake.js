import * as T from 'three';
// Record the two quarters of each stern as it moves. The strips widen
// independently of the hull, preserving the bend after a change of heading.
// The resulting local field drives surface elevation, slopes and entrained air.
export function wakeHistory(r,water,boats,time){
 const limit=84,horizon=11.1;
 const tracks=boats.map(()=>[]);
 const target=new T.WebGLRenderTarget(768,768,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const positions=new T.BufferAttribute(new Float32Array(boats.length*limit*6),3);
 const life=new T.BufferAttribute(new Float32Array(boats.length*limit*6),3);
 const indices=[];
 for(let b=0;b<boats.length;b++)for(let k=0;k<limit-1;k++){
   const i=(b*limit+k)*2;
   indices.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',positions);geo.setAttribute('plume',life);geo.setIndex(indices);
 const mask=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const trailFocus=new T.Vector3(0,0,0);
 const mat=new T.ShaderMaterial({
    uniforms:{trailFocus:{value:trailFocus},seconds:time},transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    depthWrite:false,depthTest:false,
    vertexShader:`
      uniform vec3 trailFocus;
      attribute vec3 plume;
      varying vec3 vFoam;
      varying vec2 metres;
      void main(){
        vFoam=plume;metres=position.xy;
        gl_Position=vec4((metres-trailFocus.xy)/91.,0.,1.);
      }`,
    fragmentShader:`
      uniform float seconds;
      varying vec2 metres;
      varying vec3 vFoam;
      void main(){
        float age=vFoam.x;
        float x=abs(vFoam.y+.18*sin(metres.x*.6+metres.y*.31-seconds*.9));
        float a=vFoam.z*smoothstep(0.,.61,age)*(1.-smoothstep(.73,11.1,age));
        float arm=x-(1.89+age*1.82);
        float w=.68+age*.184;
        float bow=exp(-arm*arm/(w*w));
        float waves=cos(arm*2.67+age*2.22);
        float b=sin(metres.y*.72-metres.x*.276+age*.79);
        float edge=abs(x-(1.86+age*.462+.43*b));
        float wash=1.-smoothstep(.19,1.28+age*.347,edge);
        float cavitation=1.-smoothstep(.34,1.6+age*.52,x);
        float foam=a*(.522*wash+.228*cavitation+.41*bow)*(.72+.21*waves+.13*b);
        float wave=a*(.97*bow-.57*exp(-pow(abs(arm+1.26*w)/w,2.))+.217*wash*waves);
        gl_FragColor=vec4(foam,max(0.,wave),max(0.,-wave),1.);
      }`
 });
 mat.forceSinglePass=true;
 const strip=new T.Mesh(geo,mat);strip.frustumCulled=false;mask.add(strip);
 const uni=water.material.uniforms;
 uni.seaTrail={value:target.texture};uni.trailArea={value:trailFocus};
 const old=new T.Color();
 let last=-1,previous=-1;
 return (game,active)=>{
   const playing=active&&game.phase==='sail';
   if(!playing||previous!==game.ship||game.run<last){
     trailFocus.z=0;last=-1;previous=game.ship;
     for(const points of tracks)points.length=0;
     if(!playing)return
   }
   if(last===game.run)return;
   const advance=last<0||game.run-last>.138;
   if(advance)last=game.run;
   trailFocus.set(2*Math.floor(game.x*.5),2*Math.floor(game.z*.5),1);
   for(let b=0;b<boats.length;b++){
     const boat=boats[b],q=tracks[b],s=Math.sin(boat.z),c=Math.cos(boat.z);
     const x=boat.x+s*boat.w*9.6,z=boat.y+c*boat.w*9.6;
     const a=uni.motion.value[b];
     if(q.length&&Math.hypot(x-q[0].x,z-q[0].z)>10)q.length=0;
     if(advance){
       q.unshift({x,z,s,c,at:game.run,a,scale:boat.w});
       if(q.length>=limit)q.pop();
     }
     const count=q.length;
     for(let k=0;k<limit;k++){
       const point=k===0?{x,z,s,c,at:game.run,a,scale:boat.w}:q[Math.min(k-1,count-1)];
       if(!point)continue;
       const age=Math.min(horizon,game.run-point.at),half=7.84+age*2.4;
       for(let side=0;side<2;side++){
         const id=(b*limit+k)*2+side,d=side?half:-half;
         positions.setXYZ(id,point.x+point.c*d*point.scale,point.z-point.s*d*point.scale,0);
         life.setXYZ(id,age,d,point.a)
       }
     }
   }
   positions.needsUpdate=life.needsUpdate=true;
   const before=r.getRenderTarget(),alpha=r.getClearAlpha();
   r.getClearColor(old);r.setRenderTarget(target);r.setClearColor(0,0);r.render(mask,ortho);
   r.setRenderTarget(before);r.setClearColor(old,alpha)
 }
}
export const sternField=`
 uniform sampler2D seaTrail;
 uniform vec3 trailArea;
 vec3 trailAt(vec2 p){
    vec2 t=(p-trailArea.xy)/182.+.5;
    float side=max(abs(t.x-.5),abs(t.y-.5));
    if(trailArea.z<.5||side>=.5)return vec3(0.);
    return texture2D(seaTrail,t).rgb*(1.-smoothstep(.398,.496,side));
 }
 float disturbed(vec2 p){
    vec3 pulse=trailAt(p);
    return .229*(pulse.g-pulse.b);
 }
`;
