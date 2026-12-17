// Isolate visibleBatches in V8. No GPU, streaming, sky or game clock.
// Synthetic camera pan over repeated static groups. Run after visibility-test.mjs.
import * as T from 'three';
import fs from 'node:fs';
import { shoal } from './src/shoal.js';
import { clipBatch, visibleBatches } from './src/visibility.js';
const seed = T.MathUtils.seededRandom;
const src = fs.readFileSync('src/shoal.wasm');
const shapes = new T.BoxGeometry(1, 1, 1),
  mat = new T.MeshBasicMaterial();
const pose = new T.Matrix4();
const results = [];
for (const n of [4, 12, 24, 48, 80, 200, 512, 1024, 4096]) {
  const perf = [];
  const groups = Math.min(Math.floor(8200 / n), 60);
  for (const asm of [false, true]) {
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(60, 16 / 9, 0.01, 900);
    seed(8301);
    for (let j = 0; j < groups; j++) {
      const m = clipBatch(new T.InstancedMesh(shapes, mat, n));
      for (let i = 0; i < n; i++)
        m.setMatrixAt(i, pose.makeTranslation(seed() * 180 - 90, seed() * 10, seed() * 180 - 90));
      scene.add(m);
    }
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const run = visibleBatches(scene, camera, asm ? await shoal(src) : null);
    const jobs = [];
    for (let j = 0; j < 6; j++) {
      const frames = 360;
      let t = performance.now();
      for (let i = 0; i < frames; i++) {
        camera.rotation.y = (i + j * frames) * 0.003;
        camera.updateMatrixWorld();
        run();
      }
      jobs.push(((performance.now() - t) * 1e6) / frames / groups);
    }
    jobs.shift(); // discard JIT warmup
    jobs.sort((a, b) => a - b);
    perf.push(Math.round(jobs[2]));
  }
  results.push([n, perf[0], perf[1], (perf[0] / perf[1]).toFixed(2) + 'x']);
}
console.log('batch size, JS ns, WASM ns, ratio', results);
