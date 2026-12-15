import * as T from 'three';
import bytes from './expression.bin';

// Each outfit starts with the same full body in its local bind pose.
// One set of buffers is shared across all the near outfits. Vertices of
// garments, eyeballs, hair and jewellery follow the skeleton as before.
const byCount=new Map();
export function expressions(g){
 const n=g.attributes.position.count;
 let attrs=byCount.get(n);
 if(!attrs){
    const arrays=Array.from({length:3},()=>new Int8Array(n*3));
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    for(let j=0;j<bytes.length;j+=11){
       const i=data.getUint16(j,true);
       for(let k=0;k<3;k++)for(let d=0;d<3;d++)arrays[k][3*i+d]=data.getInt8(j+2+3*k+d)
    }
    attrs=arrays.map(a=>new T.BufferAttribute(a,3));byCount.set(n,attrs)
 }
 for(const [i,key] of ['lids','cheeks','lips'].entries())g.setAttribute(key,attrs[i]);
 return g
}

// The listening pause is longer than the speaking beat. The face units
// gently lift the corners of the mouth when the family recognises the skiff.
export function expressive(motion){
 return {...motion,
   declare:motion.declare+`
    attribute vec3 lids,cheeks,lips;
    uniform float reunion;
    vec3 expressionAt(float t,float seed){
       if(position.y<1.428 || position.z>.016) return vec3(0.);
       float id=fract(seed*4.7612);
       float u=mod(t+seed*1.937,3.45+id*2.14);
       float blink=smoothstep(.0,.071,u)*(1.-smoothstep(.089,.229,u));
       float a=t*(.87+.29*id)+seed*2.51;
       float beat=mod(a,5.73);
       float conversation=step(2.5,mod(floor(seed*3.7),8.));
       float talk=conversation*smoothstep(.18,.47,beat)*(1.-smoothstep(2.58,2.81,beat));
       float syllable=.48+.36*sin(17.3*a)+.16*sin(28.9*a+.4);
       float smile=.085+.12*sin(a*1.47)+.22*talk+.74*reunion;
       return (lids*blink+cheeks*clamp(smile,0.,.94)+lips*(talk*syllable))*.0002;
    }
   `,
   before:`transformed+=expressionAt(chronos,rigPhi);\n`+motion.before,
   previous:`rigStill+=expressionAt(chronosOld,rigPhi)-expressionAt(chronos,rigPhi);`
 }
}

// Rotate the painted iris in the local plane of each eyeball. Only eye
// vertices evaluate the view direction. The lids stay attached to the skin.
export function eyeContact(shader){
 shader.vertexShader='varying vec2 glance;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    glance=vec2(0.);
    if(uv.x>127. && uv.x<131.){
       mat4 headFrame=modelMatrix*instanceMatrix*rigNow;
       vec3 atEye=(headFrame*vec4(0.,1.60,-.101,1.)).xyz;
       vec3 ray=cameraPosition-atEye;
       vec3 viewLocal=normalize(ray*mat3(headFrame));
       float closeEnough=(1.-smoothstep(1.12,3.1,length(ray)))*smoothstep(.69,.91,-viewLocal.z);
       float moment=chronos*(.61+.09*fract(rigPhi))+rigPhi;
       float fixation=floor(moment)+smoothstep(.928,1.,fract(moment));
       vec2 rest=.074*vec2(sin(3.91*fixation),.66*cos(2.21*fixation));
       float look=closeEnough*(.66+.25*sin(moment*3.87));
       glance=mix(rest,clamp(viewLocal.xy*.64,vec2(-.229,-.142),vec2(.229,.158)),look);
    }`);
 shader.fragmentShader='varying vec2 glance;\n'+shader.fragmentShader.replace('vec2 e=(st-.5)/.49*vec2(1.,.876);','vec2 e=(st-.5)/.49*vec2(1.,.876)-glance;');
}
