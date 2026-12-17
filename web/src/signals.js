// A call crosses the water twice. The answering pennant moves when the crew
// blows its shell, a little before the returning sound reaches the deck.
export function signalFleet(g,ships,rightX,rightZ){
 const close=[];
 ships.forEach(({position},ship)=>{
   if(ship===g.ship)return;
   const dx=position.x-g.x,dz=position.z-g.z,d=Math.hypot(dx,dz);
   if(d>0&&d<550)close.push({ship,d,pan:Math.max(-.94,Math.min(.94,(dx*rightX+dz*rightZ)/d))})
 });
 return close.sort((a,b)=>a.d-b.d).slice(0,3).map(({ship,d,pan},i)=>{
   const flight=d/343,delay=1.33+i*.76+flight*2;
   return {ship,pan,delay,dip:g.run+delay-flight,rate:[.84,1.09,.96][i]+ship*.008,level:.72/(1+d/113)}
 })
}
export function salute(g,ship){
 for(const reply of g.replies){
   if(reply.ship!==ship)continue;
   const t=(g.run-reply.dip)*reply.rate;
   if(t>0&&t<2.2){
     const a=Math.sin(Math.PI*t/2.2);
     return a*a*(.79-.21*Math.cos(t*4*Math.PI/2.2))
   }
 }
 return 0
}
