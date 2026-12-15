// x, z, heading, scale, on sand. Only the hauled boats enter foot collision.
export const skiffs=[
 [-1.23,99.87,-.711,1,false],[-23.17,101.69,1.23,1.07,false],
 [20.16,102.63,.412,.877,false],[34.2,98.28,-.69,1.17,false],
 [-33.1,100.3,-1.086,.99,false],[52.81,102.8,.712,.923,false],
 [-2.183,81.66,1.282,.946,true],[25.128,83,-1.38,1.032,true],
 [-21.14,80.177,-1.52,.95,true],[43.38,81.84,-1.38,1.11,true]
];
export const huts=[[-18.33,71.86,4.136,2.12],[35.58,72.35,3.885,2.21],[-27.81,67.171,3.361,2.28],[47.56,68.73,3.243,2.15]];
export function inBoatyard(x,z,clearance=0,walking=false){
 if(z<64)return false;
 for(const [a,b,w,d] of huts){
   const i=Math.abs(x-a),j=z-b;
   if(i>=w+.3+clearance||Math.abs(j)>=d+.46+clearance)continue;
   if(!walking||j< -d+.31||j>d-.29&&i<w-.22||i>w-.32&&j>d-.29)return true;
   if(i>w-1.77&&Math.abs(j+.3)<.9)return true
 }
 for(const [a,b,r,k,dry] of skiffs)if(dry){
   const u=((x-a)*Math.cos(r)-(z-b)*Math.sin(r))/k;
   const v=((x-a)*Math.sin(r)+(z-b)*Math.cos(r))/k;
   if(Math.abs(v)<4.27+clearance&&Math.abs(u)<1.19+clearance-.822*(v/(4.27+clearance))**2)return true
 }
 return false
}
