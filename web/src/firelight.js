// The two rows of lamps are regular enough to evaluate the nearest wick and
// its neighbours directly, without pushing dozens of lights through every draw.
export const lightLevel={value:0};
export const lamps={value:-2};
export const spill=`
 uniform float lightingWave;
 vec3 warmth(vec3 p){
   float dx=abs(p.x-12.);
   float fall=0.;
   if(lightingWave>-.1&&dx<11.){
      float t=clamp(floor((p.z-28.13)/1.198+.5),0.,20.);
      vec3 q=vec3(dx-2.94,p.y-5.314,p.z-28.13-t*1.198);
      float dist=dot(q,q);
      float a=smoothstep(.99+t*.084,1.26+t*.084,lightingWave);
      fall+=a*(.163/(.129+dist)+.20/(1.41+dist));
      float j=clamp(floor((p.z-16.468)/.727+.5),0.,12.);
      q=vec3(dx-3.349,p.y-(10.665-.3917*j),p.z-16.468-.727*j);
      dist=dot(q,q);
      a=smoothstep(.235+j*.071,.51+j*.071,lightingWave);
      fall+=a*(.123/(.104+dist)+.47/(1.86+dist));
      for(int i=0;i<3;i++){
         float z=i==0?26.76:(i==1?41.29:51.13);
         q=vec3(dx-3.36,p.y-6.394,p.z-z);dist=dot(q,q);
         float lag=1.03+.052*(z-26.);
         fall+=smoothstep(lag,lag+.24,lightingWave)*1.03/(.37+dist);
      }
   }
   vec3 q=vec3(dx-2.62,p.y-6.47,p.z-60.66);
   fall+=.84/(.23+dot(q,q));
   return vec3(1.,.348,.062)*fall;
 }
`

