/**
 * From sound to a lifting order, on the device itself (explore, ADR 0119 and 0158). Nothing here touches a page or a microphone.
 * The reader is NVIDIA's Conformer-CTC Small: sound goes in, and for every 40 ms the chance of each of its 1,024 pieces of words comes out.
 * features() is that model's own way of listening (NeMo's log mel, 80 bands, each band evened out over the line), number for number.
 * What becomes of that is hear-worker.ts's.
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

/** The reader's pieces, from its own list. @param text one "piece number" a line */
export const pieces = (text: string): Map<string, number> => new Map(text.split('\n').filter(Boolean).map((l) => { const i = l.lastIndexOf(' '); return [l.slice(0, i), Number(l.slice(i + 1))]; }));

/** One look of the speech finder, samples: 32 ms. */
export const LOOK = 512;

/** What the test on the phone showed. fps: pictures of the lifter a second, before and while it listened; worst: the longest the page stood still while it listened, ms */
export function verdict({ heard, of, secs, before, during, worst, coach, why = null }: {why?: string|null, heard: number, of: number, secs: number[], before: number, during: number, worst: number, coach: number}) {
  const t = [...secs].sort((a, b) => a - b), half = t[t.length >> 1] ?? null, most = t.at(-1) ?? null;
  const rows = [
    { ok: heard >= Math.ceil(of * 0.8), name: 'Heard', text: `${heard} of ${of} lines. ${of - heard ? `Missed ${of - heard}.` : 'None missed.'}` },
    { ok: half !== null && half <= 0.8, name: 'Speed', text: half === null ? 'no line came through.' : `${half.toFixed(1)} seconds after you stop talking. The slowest took ${most.toFixed(1)}.` },
    { ok: during >= 24 && during >= before * 0.8 && worst <= 250, name: 'Lifter', text: why ? `he didn’t start here (${why}).` : `${Math.round(during)} pictures a second while it listened, ${Math.round(before)} before. ${worst <= 250 ? 'The page never stuck.' : `The page stuck once for ${(worst / 1000).toFixed(1)} seconds.`}${before < 24 ? ' He was slow before it listened too, so that isn’t the listener.' : ''}` },
    { ok: true, name: 'Memory', text: 'the phone kept the page open to the end.' },
    { ok: coach === 0, name: 'The coach’s voice', text: coach ? `taken for your order ${coach === 1 ? 'once' : `${coach} times`}.` : 'never taken for your order.' },
  ], ok = rows.every((r) => r.ok), ears = rows[0].ok && rows[1].ok;
  return { ok, title: ok ? 'Yes, your phone can do it' : !ears ? 'Your phone can’t hear you well enough yet' : rows[2].ok ? 'It heard you, and the coach too' : 'It heard you, but the lifter wasn’t smooth', rows };
}
