import {clamp,sin} from './geometry.js';

// Local approaches to the same bay. Start poses, prevailing wind in radians,
// hull response, drifting parcels and the fisher's skiff adrift beside each
// course are game design, not port survey data.
export const courses=[
 [72,389,.162,1,1,[[56,317],[67,247],[15,183]],[26,330,1.9]],
 [-101,413,-.263,.885,1.11,[[-83,348],[-24,283],[-33,201]],[-122,330,-.8]],
 [167,404,-.54,1.19,.973,[[109,355],[126,281],[43,211]],[170,272,2.6]],
 [-155,463,.37,1.136,1.065,[[-98,397],[-145,302],[-51,236]],[-186,322,.7]],
 [131,487,.802,1.21,.96,[[76,425],[95,337],[-10,234]],[46,240,-2.2]],
 [-199,489,-1.09,.81,1.165,[[-128,449],[-150,334],[-43,272]],[-188,328,1.2]],
 [214,536,-.78,1.24,1.087,[[198,468],[79,375],[109,236]],[154,244,-1.5]]
].map(([x,z,wind,helm,pace,items,skiff])=>({
 x,z,wind,helm,pace,skiff,parcels:items.map(([a,b],i)=>[a,b,['A roll of silk','A chest of spices','A bale of cotton'][i]])
}));

// Each ship is assigned one unoccupied approach. This also supplies the
// collision shapes for the helm tests without needing to render a frame.
const lanes=[[-41,151,162,54],[-8,130,179,38],[54,139,157,36],[-87,148,212,77],[-129,193,153,76],[101,166,205,18]];
export function companion(out,slot,run,clock){
 const [X,Z,distance,dx]=lanes[slot-1];
 const u=clamp(run/(36+slot*.72)),a=(1-u)**1.24;
 out.x=X+dx*a+sin(clock*.43+slot)*.68;
 out.z=Z+distance*a;
 out.yaw=Math.atan2(dx,distance)+.048*sin(clock*.242+slot*1.36)+.24*(1-a)**4;
 out.fade=clamp((1-u)*5);
 return out
}
