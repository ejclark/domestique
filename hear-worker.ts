/**
 * The ear of hear.html (ADR 0158) in a worker, so that the lifter goes on moving while it works: NVIDIA's reader and Silero's finder of speech, on one thread, which every page may have.
 * It gets its files from the page, and the sound straight from the microphone's own thread. Beside sw.ts and not in the bundle, as two-mics-worker.ts is; build-site.sh puts src/hear.js beside it.
 */
import { Cutter, LOOK, RATE, features, said, table } from './src/hear.ts';

/** So much sound is kept to cut a line from: the longest line and a bit. */
const KEEP = 15 * RATE;
let ort = null, reader = null, finder = null, words = null, cutter = null, state = null, queue: {x: Float32Array, at: number}[] = [], going = false;
const ring = new Float32Array(KEEP), came: number[] = []; // when each look came in, so that an answer can say how long it took

async function load(files: Record<string, ArrayBuffer>) {
  const url = (name) => URL.createObjectURL(new Blob([files[name]], { type: 'text/javascript' }));
  ort = await import(url('ort.wasm.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = files['ort-wasm-simd-threaded.wasm'];
  const open = (name) => ort.InferenceSession.create(files[name], { executionProviders: ['wasm'] });
  reader = await open('reader.onnx');
  finder = await open('silero_vad.onnx');
  words = table(new TextDecoder().decode(files['tokens.txt']));
  await read(new Float32Array(RATE).map(() => Math.random() * 1e-3)); // the first one is always slow
  fresh();
}
const fresh = () => { const zero = () => new ort.Tensor('float32', new Float32Array(128), [2, 1, 64]); cutter = new Cutter(); state = { h: zero(), c: zero() }; came.length = 0; queue = []; };

async function read(x: Float32Array) {
  const { data, frames } = features(x);
  const { logprobs: l } = await reader.run({ audio_signal: new ort.Tensor('float32', data, [1, 80, frames]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1]) });
  return said(l.data, l.dims[2], x.length / RATE, words);
}

/** One look after the other; while a line is read, what comes in waits its turn. */
async function go() {
  if (going) return;
  going = true;
  try {
    for (let q; (q = queue.shift());) {
      const at = cutter.n;
      for (let i = 0; i < LOOK; i++) ring[(at + i) % KEEP] = q.x[i];
      came.push(q.at);
      const r = await finder.run({ x: new ort.Tensor('float32', q.x, [1, LOOK]), ...state });
      state = { h: r.new_h, c: r.new_c };
      const line = cutter.look(Math.hypot(...q.x) / Math.sqrt(LOOK), r.prob.data[0]);
      if (!line) continue;
      const x = new Float32Array(line.to - line.from);
      for (let i = 0; i < x.length; i++) x[i] = ring[(line.from + i) % KEEP];
      const t = performance.now(), got = await read(x), now = performance.now();
      postMessage({ k: 'line', ...got, began: came[Math.floor(line.from / LOOK)], after: now - came[line.loud / LOOK - 1], took: now - t, sec: x.length / RATE });
    }
  } finally { going = false; }
}

onmessage = async ({ data: d }) => {
  const fail = (e) => postMessage({ k: 'fail', why: String(e?.message ?? e).slice(0, 200) });
  try {
    if (d.k === 'load') { await load(d.files); postMessage({ k: 'ready' }); }
    else if (d.k === 'sound') { fresh(); d.port.onmessage = ({ data: x }) => { queue.push({ x, at: performance.now() }); go().catch(fail); }; }
  } catch (e) { fail(e); }
};
