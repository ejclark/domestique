/**
 * From sound to a lifting command, on the phone itself (explore, ADR 0119). Nothing here touches a page or a microphone.
 * The reader is NVIDIA's Conformer-CTC Small: sound goes in, and for every 40 ms the chance of each of its 1,024 pieces of words comes out.
 * features() is that model's own way of listening (NeMo's log mel, 80 bands, each band evened out over the line), number for number.
 * Then the line is held against the few phrases that make sense at that moment, never against all of English. Numbers: research/whose-voice.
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

/** What makes sense when, as src/strength/buddy-commands.js takes it. */
const ALWAYS = ['pause', 'stop', 'go back', 'help', 'end workout'];
export const MOMENTS = {
  set: ['done', "i'm done", "that's it", 'too heavy', 'skip this', ...ALWAYS],
  rest: ['ready', "i'm ready", 'go', "let's go", 'start', 'next', 'next set', 'skip', 'skip rest', 'more rest', 'wait', 'not yet', 'heavier', 'lighter', 'how many', ...ALWAYS],
  asked: ['yes', 'yeah', 'yep', 'no', 'nope', ...ALWAYS],
};
/** From here up a line counts as a command: 2 in 100 stray words got in, on recordings of other people in a quiet room. */
export const CUTS = { set: -5, rest: -3.8, asked: -2.8 };
/** Said another way, the same command. */
const SAME = { "i'm done": 'done', "that's it": 'done', "i'm ready": 'ready', "let's go": 'go', yeah: 'yes', yep: 'yes', nope: 'no' };

const plus = (a, b) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b === -Infinity ? a : b + Math.log1p(Math.exp(a - b)));

/** The reader's pieces, from its own list. @param {string} text one "piece number" a line @returns {Map<string, number>} */
export const pieces = (text) => new Map(text.split('\n').filter(Boolean).map((l) => { const i = l.lastIndexOf(' '); return [l.slice(0, i), Number(l.slice(i + 1))]; }));

/** The ways to spell a phrase with those pieces, longest pieces first, a dozen at most. @param {string} phrase @param {Map<string, number>} of */
export function spellings(phrase, of) {
  const s = phrase.split(' ').map((w) => `▁${w}`).join(''), out = [];
  const go = (i, got) => {
    if (out.length >= 12) return;
    if (i === s.length) return void out.push(got);
    for (let j = s.length; j > i; j--) if (of.has(s.slice(i, j))) go(j, [...got, of.get(s.slice(i, j))]);
  };
  go(0, []);
  return out;
}

/** The log chance that this sound is those pieces in that order, over every way they can lie in time (CTC's forward sum). @param {Float32Array} lp frames x size @param {number} size @param {number[]} said */
export function chance(lp, size, said) {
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

/**
 * Which command was that, if any? @param {Float32Array} lp what the reader said @param {number} size pieces, with the blank @param {'set'|'rest'|'asked'} moment @param {Map<string, number>} of
 * @returns {{command: string|null, best: string, sure: number}} sure: how much likelier than whatever the reader would write by itself, 0 at most in practice
 */
export function command(lp, size, moment, of) {
  let free = 0;
  for (let t = 0; t < lp.length; t += size) { let m = -Infinity; for (let i = t; i < t + size; i++) if (lp[i] > m) m = lp[i]; free += m; }
  let best = '', top = -Infinity;
  for (const phrase of MOMENTS[moment]) {
    const v = spellings(phrase, of).reduce((sum, said) => plus(sum, chance(lp, size, said)), -Infinity);
    if (v > top) { top = v; best = phrase; }
  }
  const sure = top - free;
  return { command: sure >= CUTS[moment] ? SAME[best] ?? best : null, best, sure };
}

/** Quieter than this and the song didn't come in at all: a quiet room is about there. dB under the loudest there is. */
const UNHEARD = -60;
/**
 * What the test showed, and no more than that. @param {{music: 'own'|'headset'|null, words: number, of: number, song: number|null, songLoud: number|null, ms: number}} r music: with which microphone it kept playing;
 * words: heard right; song: commands taken from it, null: it wasn't playing; songLoud: how loud it came into the microphone; ms: a line's median time
 */
export function verdict({ music, words, of, song, songLoud, ms }) {
  const rows = [
    { ok: music !== null, name: 'Music', text: music === 'own' ? 'kept playing, with the phone’s own microphone.' : music === 'headset' ? 'kept playing, with the headset’s microphone.' : 'didn’t keep playing right while the phone listened.' },
    { ok: words >= Math.ceil(of * 0.8), name: 'Your words', text: `${words} of ${of} heard right.` },
    { ok: song !== null && song <= 1, name: 'The song alone', text: song === null ? 'not tried, because the music stopped.' : song ? `taken for a command ${song === 1 ? 'once' : `${song} times`}.` : songLoud < UNHEARD ? 'didn’t reach the microphone. A song out loud in the room wasn’t tried.' : 'reached the microphone, and was never taken for you.' },
    { ok: ms <= 700, name: 'Speed', text: `${(ms / 1000).toFixed(1)} seconds to understand a line.` },
  ], ok = rows.every((r) => r.ok);
  return { ok, title: ok ? 'Yes, in this room, with this headset' : 'Not yet on this phone', rows };
}
