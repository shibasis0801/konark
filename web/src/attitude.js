// Which way up a device is, and how it has turned, from the three angles a
// browser reports for it. Nothing here touches the page, so it can be checked
// on its own (see mobile.mjs).
const {sin,cos}=Math,RAD=Math.PI/180;
// The device's axes written in the world's: east, north, up. Rows are the
// world's axes, so the last row is "up" as the device sees it.
export function attitude(alpha,beta,gamma){
 const a=alpha*RAD,b=beta*RAD,c=gamma*RAD;
 const cA=cos(a),sA=sin(a),cB=cos(b),sB=sin(b),cG=cos(c),sG=sin(c);
 return [cA*cG-sA*sB*sG,-cB*sA,cG*sA*sB+cA*sG,
         cG*sA+cA*sB*sG,cA*cB,sA*sG-cA*cG*sB,
         -cB*sG,sB,cB*cG]
}
// The small turn that takes one attitude to the next, about the device's own axes.
export function turnBetween(p,n){
 const d=(i,j)=>p[i]*n[j]+p[3+i]*n[3+j]+p[6+i]*n[6+j];
 return [(d(2,1)-d(1,2))/2,(d(0,2)-d(2,0))/2,(d(1,0)-d(0,1))/2]
}
// Across and up the picture, in the device's axes, for a picture turned by `angle`.
export const across=angle=>[cos(angle*RAD),-sin(angle*RAD)];
export const upward=angle=>[sin(angle*RAD),cos(angle*RAD)];
// How far the picture's right edge is below its left, from -1 to 1.
export const lean=(up,angle)=>{const [x,y]=across(angle);return -(up[0]*x+up[1]*y)};
// Which quarter turn stands the picture upright, for a device held on its
// side while the system still reports it upright. Null when it lies flat.
export function upright(up,os,was){
 let best=null,most=.5;
 for(const quarter of [90,270]){
   const [x,y]=upward(os+quarter),d=up[0]*x+up[1]*y+(quarter===was?.25:0);
   if(d>most){most=d;best=quarter}
 }
 return best
}
