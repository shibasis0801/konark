// Add recorded movements to the villagers' loops.
//   node scan/clips.mjs <folder> <name> [<name> ...]
// The folder holds one <id>.bin a movement, in the pose format of
// src/motion.bin (four numbers a bone and three for the root, 16 bits each,
// thirty poses a second), and a clips.json that names them. A movement is
// only ever added: one whose name is already in src/motion.json is left as
// it is. `scan/motion.mjs` rebuilds the first six loops from the recordings,
// so run this again after it.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {resolve} from 'node:path';
const [folder,...names]=process.argv.slice(2);
if(!folder||!names.length)throw Error('Usage: node scan/clips.mjs <folder> <name> ...');
const rig=JSON.parse(read('src/rig.json')),motion=JSON.parse(read('src/motion.json'));
const SIZE=4*rig.bones.length+3;
const listed=JSON.parse(read(resolve(folder,'clips.json')));
let stored=read('src/motion.bin');
if(stored.length%(2*SIZE))throw Error('src/motion.bin does not hold whole poses');
// Ease the last poses into the first one, so the movement can repeat.
function close(frames,count,blend){
  const q=(i,j)=>{const o=i*SIZE+4*j;return [frames[o],frames[o+1],frames[o+2],frames[o+3]]};
  for(let k=0;k<blend;k++){
    const i=count-blend+k,u=(k+1)/blend,t=u*u*(3-2*u);
    for(let j=0;j<rig.bones.length;j++){
      const a=q(i,j),b=q(0,j),same=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1;
      const mixed=a.map((x,n)=>x*(1-t)+same*b[n]*t),length=Math.hypot(...mixed)||1;
      for(let n=0;n<4;n++)frames[i*SIZE+4*j+n]=Math.round(mixed[n]/length*32767)
    }
    for(let n=0;n<3;n++){
      const o=i*SIZE+4*rig.bones.length+n;
      frames[o]=Math.round(frames[o]*(1-t)+frames[4*rig.bones.length+n]*t)
    }
  }
}
for(const name of names){
  if(motion.clips.some(c=>c.name===name)){console.log(name,'is already there');continue}
  const entry=listed.find(c=>c.name===name);
  if(!entry)throw Error('No movement named '+name+' in '+folder);
  const bytes=read(resolve(folder,entry.id+'.bin'));
  if(bytes.length!==entry.frames*2*SIZE)throw Error(name+' is not in the pose format of this rig');
  const frames=new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  close(frames,entry.frames,Math.min(18,entry.frames>>2));
  const first=stored.length/(2*SIZE);
  stored=Buffer.concat([stored,Buffer.from(frames.buffer)]);
  motion.clips.push({name,first,count:entry.frames,seconds:+(entry.frames/motion.rate).toFixed(4),stride:0});
  console.log('added',name,entry.id,entry.frames,'poses from',first)
}
write('src/motion.bin',stored);write('src/motion.json',JSON.stringify(motion));
