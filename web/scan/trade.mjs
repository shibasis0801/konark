// Offline rebuild from the Konark research atlas. No remote requests.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
sharp.concurrency(1);
sharp.cache(false);
const root=process.argv[2]||'../asset-research/atlas',source=root+'/kit/polyhaven',dir='review/trade';
mkdirSync(dir,{recursive:true});
const kinds=[
 ['elephant','carved_wooden_elephant',2752],['ewer','brass_vase_01',4900],['skillet','brass_pan_01',2900],
 ['cup','wooden_bowl_01',2400],['spoon','wooden_spoon',950],['jar','ceramic_pot',3592],
 ['shaft','wooden_broom',1450,'wooden_broom_handle'],['posts','modular_wooden_pier',1650,'modular_wooden_pier_poles'],['boards','modular_wooden_pier',1800,'modular_wooden_pier_planks']
];
const cells={},tile=704,pad=12,side=tile*3;
for(const pass of ['diff','nor_gl','arm']){
 const images=[];
 for(const [j,[kind,id,,part]] of kinds.entries()){
   const brass=kind==='ewer',prefix=kind==='posts'||kind==='boards'?part:id;
   const path=(brass?root+'/masters/'+id+'/8k':source+'/'+id)+'/textures/'+prefix+'_';
   const read=k=>sharp(path+k+(brass?'_8k.jpg':'_1k.jpg')).resize(tile-2*pad,tile-2*pad);
   let image=read(pass);
   if(pass==='arm'&&kind==='elephant'){
     const r=await read('rough').greyscale().raw().toBuffer(),rgb=Buffer.alloc(r.length*3);
     for(let j=0;j<r.length;j++){rgb[3*j]=255;rgb[3*j+1]=r[j]}
     image=sharp(rgb,{raw:{width:tile-2*pad,height:tile-2*pad,channels:3}});
   }
   const left=j%3*tile,top=Math.floor(j/3)*tile;
   cells[kind]=[(left+pad)/side,1-(top+tile-pad)/side,(left+tile-pad)/side,1-(top+pad)/side];
   images.push({input:await image.extend({top:pad,bottom:pad,left:pad,right:pad,extendWith:'copy'}).png().toBuffer(),left,top});
 }
 await sharp({create:{width:side,height:side,channels:3,background:'black'}}).composite(images).jpeg({quality:pass==='diff'?91:88,chromaSubsampling:'4:4:4'}).toFile('assets/'+({diff:'trade',nor_gl:'tradeform',arm:'tradearm'})[pass]+'.jpg');
}
writeFileSync(dir+'/atlas.json',JSON.stringify({source,kinds,cells}));
execFileSync(process.execPath,['scan/props.mjs',dir],{stdio:'inherit'});
const data=JSON.parse(readFileSync(root+'/data/polyhaven.json'));
for(const [id,key,size] of [['planks_brown_10','teak',3072],['hessian_230','sack',768],['hessian_380','coir',768],['bamboo_wall_03','bamboo',1024],['weathered_planks','saltwood',1024],['granite_tile_04','granite',1024],['red_laterite_soil_stones','laterite',1024],['red_sandstone_pavement','redstone',1024],['seaworn_sandstone_brick','seawall',1024]]){
 if(key==='granite'||key==='redstone')continue; // scan/floors.mjs selects individual slab faces at 4K.
 const files=data.find(a=>a.id===id).files;
 const make=(name)=>sharp(root+'/'+(key==='teak'?'masters/'+id+'/8k/'+id+'_'+name+'_8k.jpg':files.find(i=>i.section===({diff:'Diffuse',nor_gl:'nor_gl',rough:'Rough',ao:'AO'})[name]).file)).resize(size,size);
 // Pack roughness into B of a two-component tangent normal. Recover Z in the material.
 const normal=await make('nor_gl').removeAlpha().raw().toBuffer();
 const rough=await make('rough').greyscale().raw().toBuffer();
 for(let i=0;i<rough.length;i++)normal[i*3+2]=rough[i];
 await sharp(normal,{raw:{width:size,height:size,channels:3}}).jpeg({quality:85,chromaSubsampling:'4:4:4'}).toFile('assets/'+key+'form.jpg');
 await make('diff').jpeg({quality:87}).toFile('assets/'+key+'.jpg');
}
