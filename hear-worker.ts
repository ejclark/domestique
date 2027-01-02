/**
 * The ear of hear.html (ADR 0158) in a worker, so that the lifter goes on moving while it works: NVIDIA's reader and Silero's finder of speech, on one thread, which every page may have.
 * A short line is held against the orders a lifter gives; where none fits, and in every long one, what the reader wrote by itself stands.
 * It gets its files from the page, and the sound straight from the microphone's own thread. Beside sw.ts and not in the bundle, as two-mics-worker.ts is; build-site.sh puts src/hear.js beside it.
 */
import { LOOK, RATE, features, pieces } from './src/hear.ts';

const plus = (a, b) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b === -Infinity ? a : b + Math.log1p(Math.exp(a - b)));

/** The ways to spell a phrase with those pieces, longest pieces first, a dozen at most. */
export function spellings(phrase: string, of: Map<string, number>) {
  const s = phrase.split(' ').map((w) => `▁${w}`).join(''), out = [];
  const go = (i, got) => {
    if (out.length >= 12) return;
    if (i === s.length) return void out.push(got);
    for (let j = s.length; j > i; j--) if (of.has(s.slice(i, j))) go(j, [...got, of.get(s.slice(i, j))]);
  };
  go(0, []);
  return out;
}

/** The log chance that this sound is those pieces in that order, over every way they can lie in time (CTC's forward sum). @param lp frames x size */
export function chance(lp: Float32Array, size: number, said: number[]) {
  const blank = size - 1, n = 2 * said.length + 1, at = (i) => (i % 2 ? said[(i - 1) / 2] : blank);
  let a = new Float64Array(n).fill(-Infinity);
  a[0] = lp[blank];
  a[1] = lp[said[0]];
  for (let t = size; t < lp.length; t += size) {
    const b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let v = a[i];
      if (i) v = plus(v, a[i - 1]);
      if (i > 2 && i % 2 && at(i) !== at(i - 2)) v = plus(v, a[i - 2]);
      b[i] = v + lp[t + at(i)];
    }
    a = b;
  }
  return plus(a[n - 1], a[n - 2]);
}

const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const LOADS = ['five', 'eight', 'ten', 'twelve', 'fifteen', ...['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty'].flatMap((t) => [t, `${t} five`])];
/** The orders a lifter gives (src/strength/heard.ts takes each of them), in words. */
export const ORDERS: string[] = [...new Set([
  ...ONES.flatMap((n) => [n, `${n} reps`, `got ${n}`, `i got ${n}`, `i did ${n}`, `${n} left`]), ...LOADS.flatMap((n) => [n, `${n} pounds`, `make it ${n}`, `make it ${n} pounds`]),
  ...'go up five|go down five|five pounds lighter|five pounds heavier|done|i\'m done|that\'s it|ready|i\'m ready|go|let\'s go|start|next|skip|skip this|skip this one|skip this lift|skip rest|more rest|more time|another minute|wait|hold on|not yet|pause|stop|carry on|go back|undo|help|end workout|too heavy|too easy|heavier|lighter|how many|what\'s next|how much weight|say that again|yes|yeah|yep|no|nope|none|one short'.split('|')])];
/** So much less likely than the reader's own writing, and a line still counts as the order; and a line longer than LONG_SEC is talk. Chosen on one made-up workout, held on two others (ADR 0158). */
const SURE = -4;
const LONG_SEC = 3.5;
/** Two words or more on both sides: a noise is hardly ever that. */
const SURE_LONG = -11;
/** So many ways to spell each order: three, longest pieces first, heard as many as twelve did, in a third of the time. */
const WAYS = 3;
export type Table = { name: string[], orders: [string, number[][]][] };
/** @param text the reader's own list of pieces */
export function table(text: string, orders: string[] = ORDERS): Table {
  const of = pieces(text), name: string[] = [];
  of.forEach((i, k) => { name[i] = k; });
  return { name, orders: orders.map((o) => [o, spellings(o, of).slice(0, WAYS)]) };
}

/** What was said in this line? @param lp what the reader made of it @param sec how long it is @returns order: it is one of ORDERS; wrote: what the reader wrote by itself */
export function said(lp: Float32Array, size: number, sec: number, { name, orders }: Table): {text: string, order: boolean, wrote: string} {
  let free = 0, wrote = '', last = -1;
  for (let t = 0; t < lp.length; t += size) {
    let m = -Infinity, k = 0;
    for (let i = 0; i < size; i++) if (lp[t + i] > m) { m = lp[t + i]; k = i; }
    free += m;
    if (k !== last && k !== size - 1) wrote += name[k] ?? '';
    last = k;
  }
  wrote = wrote.replace(/▁/g, ' ').trim();
  let best = '', top = -Infinity;
  if (sec < LONG_SEC) for (const [order, ways] of orders) {
    const v = ways.reduce((sum, w) => plus(sum, chance(lp, size, w)), -Infinity);
    if (v > top) { top = v; best = order; }
  }
  return top - free >= (best.includes(' ') && wrote.includes(' ') ? SURE_LONG : SURE) ? { text: best, order: true, wrote } : { text: wrote, order: false, wrote };
}

/**
 * Where a line begins and ends. Two witnesses: the speech finder (Silero), and how loud it is against the middle of the last two seconds. Over a song with words the finder alone
 * hears speech without an end; a lifter beside his own microphone is louder than the song, so a line begins where it gets louder and ends where that is over. Our own numbers, tried on made-up workouts.
 */
export class Cutter {
  declare open: number|null; declare over: boolean; declare peak: number; declare low: number; declare spoken: number; declare loudAt: number; declare last: number[]; declare n: number;
  constructor() { this.n = 0; this.last = []; this.open = null; }
  /** @param loud this look's loudness (rms) @param sure how sure the finder is that it is speech, 0 to 1 @returns a line that is over, in samples from the start; loud: its last loud moment */
  look(loud: number, sure: number): {from: number, to: number, loud: number}|null {
    const at = this.n;
    this.n += LOOK;
    this.last.push(loud);
    if (this.last.length > 60) this.last.shift();
    const rise = loud > 0.01 && loud > 2 * [...this.last].sort((a, b) => a - b)[this.last.length >> 1];
    const begin = (from, over) => Object.assign(this, { open: from, over, peak: loud, low: 0, spoken: 1, loudAt: this.n });
    if (this.open === null) { if (sure > 0.4 || (rise && sure > 0.15)) begin(at, false); return null; }
    if (sure > 0.4) this.spoken += 1;
    if (rise && !this.over && at - this.open > 0.8 * RATE && loud > this.peak * 1.3) begin(at - LOOK, true); // somebody speaks up over what was going on
    this.peak = Math.max(this.peak * 0.995, loud);
    if (sure < 0.24 || loud < this.peak * 0.3) this.low += 1; else { this.low = 0; this.loudAt = this.n; }
    if (this.low < 8 && at - this.open < 12 * RATE) return null;
    const line = { from: Math.max(0, this.open - 0.2 * RATE), to: this.n, loud: this.loudAt };
    this.open = null;
    return this.spoken > 1 ? line : null;
  }
}

const LOOK_MS = (1000 * LOOK) / RATE;
/**
 * When was this look said? By the count of looks, from the earliest any of them came in: one that waited while a line was read still has its own moment, so a phone that falls behind shows it.
 * The start gives way by a hair a look, or sound that the phone dropped would count as lateness for good. Our own number.
 */
export class Clock {
  declare from: number;
  constructor() { this.from = Infinity; }
  /** @param n which look @param now when it came in, ms @returns when it was over, ms */
  at(n: number, now: number): number { this.from = Math.min(this.from + 0.2, now - n * LOOK_MS); return this.when(n); }
  when(n: number): number { return this.from + n * LOOK_MS; }
}

/** So much sound is kept to cut a line from: the longest line and a bit. */
const KEEP = 15 * RATE;
let ort = null, reader = null, finder = null, words = null, cutter = null, state = null, queue: Float32Array[] = [], going = false, clock = new Clock(), peak = 0, late = 0, came = 0;
const ring = new Float32Array(KEEP);

async function load(files: Record<string, ArrayBuffer>) {
  const urls = [], url = (name) => { urls.push(URL.createObjectURL(new Blob([files[name]], { type: 'text/javascript' }))); return urls.at(-1); };
  ort = await import(url('ort.wasm.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = files['ort-wasm-simd-threaded.wasm'];
  const open = (name) => ort.InferenceSession.create(files[name], { executionProviders: ['wasm'] });
  reader = await open('reader.onnx');
  finder = await open('silero_vad.onnx');
  words = table(new TextDecoder().decode(files['tokens.txt']));
  await read(new Float32Array(RATE).map(() => Math.random() * 1e-3)); // the first one is always slow
  urls.forEach((u) => URL.revokeObjectURL(u));
  fresh();
}
const fresh = () => { const zero = () => new ort.Tensor('float32', new Float32Array(128), [2, 1, 64]); cutter = new Cutter(); state = { h: zero(), c: zero() }; clock = new Clock(); queue = []; peak = late = came = 0; };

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
      const at = cutter.n, n = at / LOOK, loud = Math.hypot(...q) / Math.sqrt(LOOK);
      for (let i = 0; i < LOOK; i++) ring[(at + i) % KEEP] = q[i];
      peak = Math.max(peak, loud);
      if (n % 32 === 31) { postMessage({ k: 'level', peak, late }); peak = late = 0; } // once a second: does the microphone give sound at all, and does the work keep up?
      const r = await finder.run({ x: new ort.Tensor('float32', q, [1, LOOK]), ...state });
      state = { h: r.new_h, c: r.new_c };
      const line = cutter.look(loud, r.prob.data[0]);
      if (!line) continue;
      const x = new Float32Array(line.to - line.from);
      for (let i = 0; i < x.length; i++) x[i] = ring[(line.from + i) % KEEP];
      const t = performance.now(), got = await read(x), now = performance.now();
      postMessage({ k: 'line', ...got, after: now - clock.when(line.loud / LOOK - 1), took: now - t, sec: x.length / RATE });
    }
  } finally { going = false; }
}

globalThis.onmessage = async ({ data: d }) => {
  const fail = (e) => postMessage({ k: 'fail', why: String(e?.message ?? e).slice(0, 200) });
  try {
    if (d.k === 'load') { await load(d.files); postMessage({ k: 'ready' }); }
    else if (d.k === 'sound') { fresh(); d.port.onmessage = ({ data: x }) => { const now = performance.now(); late = Math.max(late, now - clock.at(came++, now)); queue.push(x); go().catch(fail); }; }
  } catch (e) { fail(e); }
};
