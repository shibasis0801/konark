// Registered source IDs and links are in credits.mjs. Only short selections
// from CC0 public previews are used. The waves crossfade across the loop point.
import {execFileSync as run} from 'node:child_process';
import {mkdirSync} from 'node:fs';
mkdirSync('src/sounds',{recursive:true});
for(const [name,id,start,span,boost,fade] of [['surf',352356,2,13,9,1],['beam',483355,1.8,5.8,7,.72],['bell',466652,.443,4.1,-2,.008],['chime',876447,3.067,2.6,-1,.008]]){
 const inFile=(process.argv[2]||'review/trade')+'/'+id+'.mp3';
 const af='volume='+boost+'dB,'+(name==='surf'?
 'asplit=2[a][b];[a]atrim=start=10,asetpts=PTS-STARTPTS[t];[b]atrim=end=10,asetpts=PTS-STARTPTS[h];[t][h]acrossfade=d=1:c1=qsin:c2=qsin':
 'afade=t=in:d='+fade+',afade=t=out:st='+(span-.94)+':d=0.93');
 run('ffmpeg',['-loglevel','error','-y','-ss',String(start),'-t',String(span),'-i',inFile,'-af',af,'-map_metadata','-1','-ac','1','-ar','32000','-c:a','libmp3lame','-q:a','5','-f','mp3','src/sounds/'+name+'.bin'],{stdio:'inherit'});
}
