/**
 * From sound to a lifting order, on the device itself (explore, ADR 0119 and 0158). Nothing here touches a page or a microphone.
 * The reader is NVIDIA's Conformer-CTC Small: sound goes in, and for every 40 ms the chance of each of its 1,024 pieces of words comes out.
 * features() is that model's own way of listening (NeMo's log mel, 80 bands, each band evened out over the line), number for number.
 * A short line is held against the orders a lifter gives; where none fits, and in every long one, what the reader wrote by itself stands.
 */
export const RATE = 16000;
const SIZE = 512, STEP = 160, WIDE = 400, BANDS = 80, BINS = SIZE / 2 + 1;

/** The window, in the middle of the 512 samples. */
const WINDOW = Float64Array.from({ length: SIZE }, (_, i) => (i < 56 || i >= 456 ? 0 : 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - 56)) / (WIDE - 1))));

/** Slaney's scale: even up to 1,000 Hz, then by ratio. */
const toMel = (f) => (f < 1000 ? (f * 3) / 200 : 15 + (Math.log(f / 1000) * 27) / Math.log(6.4));
const toHz = (m) => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp(((m - 15) * Math.log(6.4)) / 27));
/** For each band the first bin it hears, and how much of each from there. */
const MEL = (() => {
  const top = toMel(RATE / 2);
  const at = Array.from({ length: BANDS + 2 }, (_, i) => toHz((top * i) / (BANDS + 1)));
  return Array.from({ length: BANDS }, (_, b) => {
    const [lo, mid, hi] = at.slice(b, b + 3);
    const share = Array.from({ length: BINS }, (_, k) => Math.max(0, Math.min(((k * RATE) / SIZE - lo) / (mid - lo), (hi - (k * RATE) / SIZE) / (hi - mid))) * (2 / (hi - lo)));
    const from = share.findIndex((x) => x > 0);
    return { from, share: share.slice(from, share.findLastIndex((x) => x > 0) + 1) };
  });
})();

const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));
/** A Fourier transform in place, 512 long. */
function fft(re, im) {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= SIZE; len <<= 1) {
    const half = len >> 1, skip = SIZE / len;
    for (let i = 0; i < SIZE; i += len) {
      for (let k = 0; k < half; k++) {
        const c = COS[k * skip], s = -SIN[k * skip], a = i + k, b = a + half;
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
}

/** @param sound at 16 kHz @returns band by band, as the model takes it */
export function features(sound: Float32Array): {data: Float32Array, frames: number} {
  const n = sound.length, frames = 1 + Math.floor(n / STEP);
  const data = new Float32Array(BANDS * frames), re = new Float64Array(SIZE), im = new Float64Array(SIZE), power = new Float64Array(BINS);
  const at = (i) => (i < 0 || i >= n ? 0 : i ? sound[i] - 0.97 * sound[i - 1] : sound[0]);
  for (let t = 0; t < frames; t++) {
    for (let i = 0; i < SIZE; i++) { re[i] = at(t * STEP - SIZE / 2 + i) * WINDOW[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < BINS; k++) power[k] = re[k] * re[k] + im[k] * im[k];
    MEL.forEach(({ from, share }, b) => { data[b * frames + t] = Math.log(share.reduce((sum, w, k) => sum + w * power[from + k], 2 ** -24)); });
  }
  for (let b = 0; b < BANDS; b++) {
    const row = data.subarray(b * frames, (b + 1) * frames), mean = row.reduce((a, x) => a + x, 0) / frames;
    const spread = Math.sqrt(row.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, frames - 1)) + 1e-5;
    for (let t = 0; t < frames; t++) row[t] = (row[t] - mean) / spread;
  }
  return { data, frames };
}

const plus = (a, b) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b === -Infinity ? a : b + Math.log1p(Math.exp(a - b)));

/** The reader's pieces, from its own list. @param text one "piece number" a line */
export const pieces = (text: string): Map<string, number> => new Map(text.split('\n').filter(Boolean).map((l) => { const i = l.lastIndexOf(' '); return [l.slice(0, i), Number(l.slice(i + 1))]; }));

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

/** One look of the speech finder, samples: 32 ms. */
export const LOOK = 512;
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

/** What the test on the phone showed. fps: pictures of the lifter a second, before and while it listened; worst: the longest the page stood still while it listened, ms */
export function verdict({ heard, of, secs, before, during, worst, coach, why = null }: {why?: string|null, heard: number, of: number, secs: number[], before: number, during: number, worst: number, coach: number}) {
  const t = [...secs].sort((a, b) => a - b), half = t[t.length >> 1] ?? null, most = t.at(-1) ?? null;
  const rows = [
    { ok: heard >= Math.ceil(of * 0.8), name: 'Heard', text: `${heard} of ${of} orders. ${of - heard ? `Missed ${of - heard}.` : 'None missed.'}` },
    { ok: half !== null && half <= 0.8, name: 'Speed', text: half === null ? 'no order came through.' : `${half.toFixed(1)} seconds after you stop talking. The slowest took ${most.toFixed(1)}.` },
    { ok: during >= 24 && during >= before * 0.8 && worst <= 250, name: 'Lifter', text: why ? `he didn’t start here (${why}).` : `${Math.round(during)} pictures a second while it listened, ${Math.round(before)} before. ${worst <= 250 ? 'The page never stuck.' : `The page stuck once for ${(worst / 1000).toFixed(1)} seconds.`}` },
    { ok: true, name: 'Memory', text: 'the phone kept the page open to the end.' },
    { ok: coach === 0, name: 'The coach’s voice', text: coach ? `taken for your order ${coach === 1 ? 'once' : `${coach} times`}.` : 'never taken for your order.' },
  ], ok = rows.every((r) => r.ok);
  return { ok, title: ok ? 'Yes, this phone can do it' : 'Not good enough yet', rows };
}
