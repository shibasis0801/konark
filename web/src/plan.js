// Shared dimensions for the model, the player's swept path and the eye height.
// A positive Z coordinate faces the sea. The sanctuary is west of the hall.
import {clamp,dice} from './geometry.js';
import {huts,inBoatyard} from './moorings.js';
const {abs,hypot,max,min,PI}=Math;
export const shrines=[[-56,19,.92],[-67,38,.53]],bays=[-7.65,-2.65,2.65,7.65];
const roll=dice(6537);
export const homes=Array.from({length:25},(_,i)=>[(127+i%6*13.4)*(i%2?1:-1),Math.floor(i/6)*16-7,3.52+roll()*.68,i%3]);
export const market=[[18.88,62.93],[26.08,66.33],[3.39,64.26],[-5.42,63.95]];
export const carving=[market[0][0]-1.52,market[0][1]+1.42],offering=[15.28,5.627];
export function offerPrompt(g){
 if(g.phase!=='lit'||g.offered!=null)return '';
 const [x,z]=g.carrying?offering:carving,dx=x-g.x,dz=z-g.z;
 if(Math.hypot(dx,dz)>1.96||dx*Math.sin(g.yaw)-dz*Math.cos(g.yaw)<-.08)return '';
 return g.carrying?'Offer the elephant':'Take carved elephant'
}
// The fishers' baskets beside the skiffs drawn up on the sand: [x, z, turn].
// An open one stands here with its lid on the sand, and a closed one beside
// it (coast.js). The walker steps around the three of them.
export const baskets=[[24.2,80.5,.4],[-3.1,79.2,2.1],[42.3,79.4,4.6]];
const stood=baskets.map(([x,z,t])=>[x+(.46*Math.cos(t)-.7*Math.sin(t))/3,z+(.46*Math.sin(t)+.7*Math.cos(t))/3]);
export const starts={
 tapoi:[12,105.16,.381,-.14],quay:[-13.57,92.96,-.075,.113],
 aruna:[96.434,1.07,-1.44,.423],kitchen:[69.64,39.44,1.268,-.06],
 hall:[12.93,8.73,-.279,.169],sanctum:[-13.04,.031,-PI/2-.006,.183],
 'dance-hall':[60,8.41,0,.179],mayadevi:[-44.16,19,-PI/2,.035],
 vaishnava:[-60.38,38,-PI/2,-.078],village:[-127,-4.26,-.029,-.162],
 'boat-shed':[-19.704,72.91,1.366,-.163],
 market:[carving[0]-.16,carving[1]+1.56,.08,-.29]
};
export function settlement(x,z){
 return abs(x)>111&&abs(x)<208&&z>-20&&z<67;
}
export function nearHome(x,z,pad=0){
 if(!settlement(x,z))return false;
 return homes.some(([a,b,r])=>hypot(x-a,z-b)<r+pad)
}
// Room above a standing head, for a jump. Thatch, awnings and the small
// shrine sit low. Elsewhere there is open sky or a tall stone ceiling.
export function headroom(x,z){
 if(nearHome(x,z,1.3))return .06;
 for(const [a,b,w,d] of huts)if(abs(x-a)<w+1&&abs(z-b)<d+1)return .1;
 for(const [a,b] of market)if(abs(x-a)<4.7&&abs(z-b)<3.6)return .12;
 for(const [a,b,s] of shrines)if(x>a-6*s&&x<a+19*s&&abs(z-b)<6*s)return s>.6?.3:.04;
 return .6
}
export function place(x,z){
 if(abs(x-12)<9.4&&abs(z)<9.4)return 'Jagamohana';
 if(abs(x+18)<5.1&&abs(z)<5.1)return 'Sanctum';
 if(x<-12.9&&x>-24&&abs(z)<5.5)return 'Sanctum';
 if(x<3&&x>=-13&&abs(z)<1.8)return 'Sanctum passage';
 if(abs(x-12)<1.8&&abs(z)<16.6)return z>0?'South doorway':'North doorway';
 if(x<28&&x>21&&abs(z)<1.8)return 'East doorway';
 if(abs(x-60)<10.5&&abs(z)<10.5)return 'Dance pavilion';
 for(const [a,b,s] of shrines)if(x>a-5*s&&x<a+14.25*s&&abs(z-b)<5*s)
   return (s>.6?'Mayadevi':'Vaishnava')+(x>a+5*s?' porch':' shrine');
 for(const [a,b,w,d] of huts)if(abs(x-a)<w&&abs(z-b)<d)return 'Boat shed';
 if(settlement(x,z)){
   for(const [a,b,r,k] of homes)if(hypot(x-a,z-b)<r)return ['Weaver’s home','Potter’s home','Fisher’s home'][k];
   return 'Coastal village'
 }
 if(z>82&&x< -10)return 'Khalkattapatna';
 if(hypot(x-68,z-34)<4.1)return 'Temple well';
 if(hypot(x-79,z-37)<6)return 'Temple kitchen';
 if(hypot(x-87,z)<9)return 'Aruna Stambha';
 if(z>84)return 'Jetty';
 if(z>60)return 'Shore market';
 return 'Temple court'
}
export function floorRise(x,z){
 const u=abs(x-12),w=abs(z),d=abs(x-60);
 if(u<2.63&&w<=25.31)return clamp((25.3-w)/8.9)*4.7;
 if(w<2.95&&x>20&&x<36.83)return clamp((36.82-x)/9.3)*4.7;
 if(w<9.6&&x>-23.5&&x<21.55)return 4.7;
 if(max(d,w)<16.57&&min(d,w)<10.5)return 3.5*clamp((16.55-max(d,w))/6.25);
 for(const [a,b,s] of shrines)if(x>a-5*s&&x<a+17.91*s&&abs(z-b)<5*s)
   return 1.8*s*clamp((17.9-(x-a)/s)/3.3);
 if(nearHome(x,z,.1))return .106;
 return 0
}
function village(x,z){
 for(const [a,b,r] of homes){
   const i=x-a,j=z-b,d=hypot(i,j);
   if(d>r+1.5)continue;
   if(d>r-.44&&d<r+.32&&(j<0||abs(i)>.687))return false;
   if(d<r-.44){
     if(j< -r+1.18||i< -r+1.51&&abs(j)<1.34||i>r-1.18&&abs(j)<1.24)return false;
     if(hypot(i-1.86,j+1.44)<.37||hypot(i-1.42,j+1.277)<.46)return false;
     if(hypot(i+1.481,j+r-1.453)<.52||hypot(i+1.132,j+r-1.791)<.366)return false
   }
   if(abs(i)<1.3&&j>r-.6&&abs(i)>.69&&j<r+.55)return false;
 }
 return true
}
export function allowed(x,z){
 const u=abs(x-12),w=abs(z),d=abs(x-60),p=abs(x+18);
 if(z<-53.7||z>110.45||x<-191||x>205)return false;
 // The quay and its piles extend the walkable shore to the west of the jetty.
 if(x< -11.95&&x> -17.05&&z>82&&z<95.9){
   if(z>84.16&&abs(x+14.5)>1.91)return false;
   if(abs(x+15.51)<.88&&abs(z-86.83)<1.21||x< -15.04&&z>89.5&&z<92.41)return false;
   return true
 }
 if(hypot(x-68,z-34)<1.49||abs(x-79)<4.73&&abs(z-37)<2.4)return false;
 if(abs(x-87)<1.73&&w<1.73||abs(x-79.98)<2.19&&abs(w-4.23)<1.48)return false;
 if(z>84.2){
   if(u>=1.65)return false;
   if(x>12.76&&(abs(z-87.96)<.608||abs(z-96.12)<1.09))return false;
   if(x<11.46&&(abs(z-89.42)<.927||abs(z-96.56)<.642))return false;
   if(x<11.34&&abs(z-97.74)<.62)return false;
   if(u>.836){
     const line=x>12?91.22:94.71;
     if(abs(z-line)<.73||abs(z-line-8.46)<.73)return false
   }
   return true
 }
 if(abs(u-3.28)<1.01&&abs(z-5.627)<.612)return false;
 if(x<-79||x>99){
   if(z<-16||z>65)return false;
   if(abs(x-(x>0?100:-80))<4.5&&w<6.3&&w>1.92)return false;
   if(abs(x-(x>0?100:-80))<1.02&&w>1.92)return false;
   return village(x,z)
 }
 if(z>60.12){
   if(abs(x+16.972)<.87&&abs(z-71.06)<.907)return false;
   if(inBoatyard(x,z,0,true)||u>42||hypot(x-13.51,z-60.42)<.594)return false;
   for(const [i,j] of stood)if(hypot(x-i,z-j)<.9)return false;
   for(let k=0;k<market.length;k++){
     const i=x-market[k][0],j=z-market[k][1];
     if(abs(i)<3.52&&abs(j)<2.32&&(j< -1.24||i*(k<2?1:-1)>3.08||
        (abs(i)<2.95&&j>-.14&&j<2.09)||abs(abs(i)-3.2)<.33&&abs(abs(j)-1.88)<.4))return false
   }
   return true
 }
 if(z>51.83&&u>1.886)return false;
 if(z< -51.67&&u>1.9)return false;
 if((x<-75.6||x>95.6)&&w<6.42&&w>1.92)return false;
 if(u<1.32&&w<16.75&&w>=8.65)return true;
 if(u<2.394&&w>=16.74&&w<26.12)return hypot(x-12,z-17.19)>.724;
 if(w<1.31&&x>-13.48&&x<27.78)return true;
 if(w<2.69&&x>=27.76&&x<37.1)return true;
 if(u<8.79&&w<8.79){
   if(abs(u-3.8)<1.38&&abs(w-3.8)<1.38)return false;
   return hypot(u-2.12,w-7.92)>.48&&hypot(u-2.13,w-3.8)>.464
 }
 if(p<4.68&&w<4.68){
   if(abs(x+19.63)<1.43&&w<2.21)return false;
   return hypot(x+17.8,w-1.78)>.554&&hypot(x+21.77,w-3.89)>.47
 }
 if(u<4.26&&w<25.97||w<17.44&&x>-34.64&&x<28.94)return false;
 if(w<24.29&&p<7.55||p<24&&x< -33&&w<7.55)return false;
 if(x>23&&x<46.91&&w<9.25&&!(x>=37&&x<=46.91&&w<(x<43.65?3.21:1.62)))return false;
 for(const [a,b,s] of shrines){
   const i=(x-a)/s,j=abs(z-b)/s;
   if(i< -8.25||i>18.16||j>8.26)continue;
   if(j<1.01&&i>3.53)return true;
   if(hypot(i-(i>5?11.27:.08),j-1.76)<.32+.17/s)return false;
   if(i>6.67&&i<13.38&&j<3.63)return true;
   if(abs(i)<3.95&&j<3.95)return !(abs(i+1.75)<1.52&&j<1.96);
   if(i<7.36||i<15.74&&j<6.31||j<3.18)return false
 }
 if(d<9.78&&w<9.78){
   if(bays.some(i=>abs(d-i)<1.44)&&bays.some(i=>abs(w-i)<1.44))return false;
   if(hypot(d-5.17,w-6.74)<.514)return false;
   return !(abs(x-55)<1.06&&abs(z-1)<.87)
 }
 if(min(d,w)<1.62&&max(d,w)<17.04)return true;
 if(d<11.15&&w<11.1||min(d,w)<3.46&&max(d,w)<17.04)return false;
 if(abs(z+47)<4.3&&abs(u-5.42)<2.37)return false;
 if(abs(w-39)<.71&&abs(x+2)<39&&abs((x+35)/11-Math.round((x+35)/11))<.062)return false;
 return true
}

export const instruments=[
 [9.88,7.92,'bell',2.36],[-11.14,1.14,'bell',2.23],[55,1,'drum',3.08],
 [-48.6,20.58,'bell',2.23],[-62.9,38.82,'bell',1.75]
];
export function nearby(g){
 return instruments.findIndex(([x,z,,range])=>{
   const dx=x-g.x,dz=z-g.z,d=hypot(dx,dz);
   return d<range&&(!Number.isFinite(g.yaw)||d<.8||dx*Math.sin(g.yaw)-dz*Math.cos(g.yaw)>-.19*d)
 })
}
