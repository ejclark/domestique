/**
 * Whose voice was that? What a voice model needs to hear, and what its answer means (ADR 0119, a trial on the laptop only). Nothing here touches a page or a microphone.
 * The model is NVIDIA's TitaNet small: a stretch of sound goes in, 192 numbers come out, and two stretches by one person point the same way.
 * features() is that model's own way of listening (NeMo's log mel, 80 bands, each band evened out over the line), number for number.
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

/** @param {Float32Array} sound at 16 kHz @returns {{data: Float32Array, frames: number}} band by band, as the model takes it */
export function features(sound) {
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

const FRAME = 400;
/** Without the quiet before and after: from the first to the last 25 ms within 35 dB of the loudest. @param {Float32Array} sound */
export function voiced(sound) {
  const n = Math.floor(sound.length / FRAME);
  if (n < 3) return sound;
  const loud = Array.from({ length: n }, (_, i) => 10 * Math.log10(sound.subarray(i * FRAME, (i + 1) * FRAME).reduce((a, x) => a + x * x, 0) / FRAME + 1e-10));
  const floor = Math.max(Math.max(...loud) - 35, -60), first = loud.findIndex((x) => x > floor);
  return first < 0 ? sound.subarray(0, 0) : sound.subarray(Math.max(0, first - 2) * FRAME, (loud.findLastIndex((x) => x > floor) + 3) * FRAME);
}

/** How alike two voices are, 1 the same. @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
export function alike(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return ab / (Math.sqrt(aa * bb) || 1);
}

/** The last seconds of sound, each with its time, so that a line of words can be found again in it. */
export class Lately {
  /** @param {number} [sec] */
  constructor(sec = 30) { this.kept = new Float32Array(sec * RATE); this.n = 0; this.end = 0; }
  /** @param {Float32Array} sound @param {number} t when its last sample was heard, ms */
  add(sound, t) {
    for (const x of sound) this.kept[this.n++ % this.kept.length] = x;
    this.end = t;
  }
  /** @param {number} from ms @param {number} to ms @returns {Float32Array} */
  between(from, to) {
    const i = (t) => Math.round(this.n - ((this.end - t) * RATE) / 1000);
    const a = Math.max(0, this.n - this.kept.length, i(from)), b = Math.min(this.n, i(to));
    return Float32Array.from({ length: Math.max(0, b - a) }, (_, k) => this.kept[(a + k) % this.kept.length]);
  }
}
