import assert from 'node:assert/strict';
import {fixedRaster} from './src/output.js';
for(const [w,h,x,y] of [[1920,1080,7680,4320],[1440,1080,5760,4320],[1080,1920,4320,7680],[900,450,7680,3840]]){
  const calls=[];
  assert.deepEqual(fixedRaster(w,h,8192,(a,b)=>calls.push([a,b])),{x,y});
  assert.deepEqual(calls,[[x,y]]);
}
assert.deepEqual(fixedRaster(1920,1080,4096,()=>true),{x:4096,y:2304});
assert.deepEqual(fixedRaster(1920,1080,8192,x=>x<=3840),{x:3840,y:2160});
assert.throws(()=>fixedRaster(1920,1080,8192,()=>false));
console.log('Fixed 8K, aspect changes and allocation fallback passed');
