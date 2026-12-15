import {clamp,sin} from './geometry.js';

// Local approaches to the same bay. Start poses, prevailing wind in radians,
// hull response, drifting parcels and the fisher's skiff adrift beside each
// course are game design, not port survey data.
// Cargo stories follow a trading circuit. Ports of exchange and places of
// manufacture need not coincide. Each row gives a hold and three recoveries.
export const trade=[
 ['Lotus','A roll of silk','A chest of spices','A bale of cotton'],
 ['Kingfisher','A glazed ewer','A bolt of silk','A jar of resin'],
 ['Swift','A bundle of tin','A chest of camphor','A basket of areca'],
 ['Jade','A crate of celadon','A bundle of iron','A jar of resin'],
 ['Cinnamon','A chest of camphor','A sack of pepper','A roll of cloth'],
 ['Pearl','A casket of beads','A bundle of cinnamon','A bale of cotton'],
 ['Tern','A basket of coconuts','A coil of coir','A jar of oil']
];
export const courses=[
 [72,389,.162,1,1,[[56,317],[67,247],[15,183]],[26,330,1.9]],
 [-101,413,-.263,.885,1.11,[[-83,348],[-24,283],[4,207]],[-122,330,-.8]],
 [167,404,-.54,1.19,.973,[[109,355],[126,281],[43,211]],[170,272,2.6]],
 [-155,463,.37,1.136,1.065,[[-98,397],[-145,302],[-51,236]],[-186,322,.7]],
 [131,487,.802,1.21,.96,[[76,425],[95,337],[-10,234]],[46,240,-2.2]],
 [-199,489,-1.09,.81,1.165,[[-128,449],[-150,334],[-43,272]],[-188,328,1.2]],
 [214,536,-.78,1.24,1.087,[[198,468],[79,375],[109,236]],[154,244,-1.5]]
].map(([x,z,wind,helm,pace,items,skiff],ship)=>{
 // Compress the long outer legs around the pier while leaving the recovery
 // arcs wide enough for a loaded hull to come about. Keep home in sight.
 const scale=[1,.925,.902,.823,.81,.777,.735][ship];
 const local=([a,b,...rest])=>[12+(a-12)*scale,126+(b-126)*scale,...rest];
 const [X,Z]=local([x,z]);
 return {x:X,z:Z,wind,helm,pace,skiff:local(skiff),name:trade[ship][0],
   parcels:items.map((pair,i)=>[...local(pair),trade[ship][1+i]])}
});

// Each ship is assigned one unoccupied approach. This also supplies the
// collision shapes for the helm tests without needing to render a frame.
const lanes=[[-51,148,147,30],[-19,126,155,23],[48,137,146,36],[-77,131,182,31],[-96,166,137,31],[74,157,180,16]];
export function companion(out,slot,run,clock){
 const [X,Z,distance,dx]=lanes[slot-1];
 const u=clamp(run/(36+slot*.72)),a=(1-u)**1.24;
 out.x=X+dx*a+sin(clock*.43+slot)*.68;
 out.z=Z+distance*a;
 out.yaw=Math.atan2(dx,distance)+.048*sin(clock*.242+slot*1.36)+.24*(1-a)**4;
 out.fade=clamp((1-u)*5);
 return out
}
