/**
 * From sound to a lifting order, on the device itself (explore, ADR 0119 and 0159). Nothing here touches a page or a microphone.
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

/** What the test on the phone showed, as the page saw it. */
export interface Seen {
  /** Orders said with nobody else talking, and over the coach: how many came, of how many. */
  alone: number, ofAlone: number, over: number, ofOver: number;
  /** From the last loud moment of a line to its words, s. */
  secs: number[];
  /** Pictures of the lifter a second, before and while it listened; worst: the longest the page stood still while it listened, ms. */
  before: number, during: number, worst: number;
  /** Was he there before it listened, and is he the same one at the end? why: what the 3D itself says. */
  first: {ready: boolean, man: string|null}, last: {ready: boolean, man: string|null}, why: string|null;
  /** What the phone closed the page over on an earlier try, with the page in front. */
  fell: string|null;
  /** Did the coach's voice start, did the microphone pick any of it up, has he a headset, and how often an order was made of it? */
  spoke: boolean, picked: boolean, headset: boolean, wrong: number;
}
export type Row = { ok: boolean|null, name: string, text: string };
const PLAINER = 'he went over to his plainer self once it listened.';
function lifter({ before, during, worst, first, last, why }: Seen): Row {
  const row = (ok: boolean|null, text: string) => ({ ok, name: 'Lifter', text });
  if (!first.ready) return row(null, `he ${last.ready ? 'came too late to compare' : `didn’t start here${why ? ` (${why})` : ''}`}, so this wasn’t tested.`);
  if (!last.ready) return row(false, `he stopped while it listened${why ? ` (${why})` : ''}.`);
  const slow = before < 24 ? ' He was slow before it listened too, so that isn’t the listener.' : '', stuck = worst <= 250 ? 'The page never stuck.' : `The page stuck once for ${(worst / 1000).toFixed(1)} seconds.`;
  const same = first.man === last.man;
  return row(same && during >= 24 && during >= before * 0.8 && worst <= 250, `${Math.round(during)} pictures a second while it listened, ${Math.round(before)} before. ${stuck}${slow}${same ? '' : ` And ${PLAINER}`}`);
}
function coach({ spoke, picked, headset, wrong }: Seen): Row {
  const row = (ok: boolean|null, text: string) => ({ ok, name: 'The coach’s voice', text });
  if (wrong) return row(false, `something was taken for an order while the coach talked, ${wrong === 1 ? 'once' : `${wrong} times`}.`);
  if (!spoke) return row(null, 'it never started on this phone, so this wasn’t tested.');
  if (picked) return row(true, 'the microphone heard it, and took nothing for your order.');
  return headset ? row(true, 'it stayed in your headset, so it can’t be taken for your order.') : row(null, 'it didn’t reach the microphone, so this wasn’t tested. Is the sound on?');
}
/** One row for each thing that decides it. ok null: not tested, and it says why; that is neither a yes nor a no. */
export function verdict(seen: Seen): {ok: boolean, title: string, rows: Row[]} {
  const { alone, ofAlone, over, ofOver, secs, fell, headset } = seen, t = [...secs].sort((a, b) => a - b), half = t[t.length >> 1] ?? null;
  const rows: Row[] = [
    { ok: alone >= ofAlone * 0.8, name: 'Heard', text: `${alone} of ${ofAlone} lines.` },
    { ok: half !== null && half <= 0.8, name: 'Speed', text: half === null ? 'no line came through.' : `${half.toFixed(1)} seconds after you stop talking. The slowest took ${t.at(-1).toFixed(1)}.` },
    lifter(seen),
    { ok: !seen.spoke ? null : over >= ofOver * 0.75, name: 'Over the coach', text: !seen.spoke ? 'the coach never talked, so this wasn’t tested.' : `${over} of ${ofOver} lines${headset ? ', with your headset on.' : ', with the coach coming out of the phone.'}` },
    coach(seen),
    { ok: !fell, name: 'Memory', text: fell ? `the phone kept the page open this time, but closed it on an earlier try, at “${fell}”.` : 'the phone kept the page open to the end.' },
  ];
  const NO = ['Your phone can’t hear you well enough yet', 'Your phone hears you, but too slowly', 'It heard you, but the lifter wasn’t smooth', 'It heard you, but not while the coach talks', 'It heard you, and the coach too', 'It works, but the phone closed the page once'];
  const no = rows.findIndex((r) => r.ok === false), ok = rows.every((r) => r.ok);
  return { ok, title: ok ? 'Yes, your phone can do it' : no >= 0 ? NO[no] : 'It heard you, but not everything was tested', rows };
}
