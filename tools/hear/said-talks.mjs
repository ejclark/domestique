/**
 * Talk with known answers, for the marks of src/how-said.js (ADR 0144): every line is made up here, and it is known where a silence, a word leaned on, a fast or a
 * slow stretch, a quiet end, a word said twice or an "um" was put in, and where nothing was. Computer voices say whole lines; real people only single words
 * (Google's Speech Commands, CC BY 4.0), strung together and changed one word at a time.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const LINES = [
  'I think the picture on the left works better than the one we had before', 'when I walk into the garage the screen should already know what I came for',
  'we could start with the small version and see whether anybody notices', 'the numbers look right to me but the order of them feels strange',
  'my question is how we know that it got better and not just different', 'if the first page is clear then the second one almost explains itself',
  'I would rather have three things that work than ten that nearly do', 'the sound comes a little late and that makes me doubt the button',
  'let us keep the old one around until the new one has had a full week', 'what bothers me is that it asks the same thing every single morning',
  'there is a shelf in the back where all the finished work should go', 'you could show me both of them next to each other and let me point',
];
const dice = (seed) => { let n = seed * 7919; return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** What is put in, one a line, and lines left as they are. */
const PUT = ['none', 'silence', 'lean', 'faster', 'slower', 'quiet', 'again', 'um', 'none', 'silence', 'lean', 'none'];
const LONG = /^[a-z]{4,}$/;

/** One line, as a list of words with what was done to them. */
function plan(line, put, rnd) {
  const w = line.split(' ').map((word) => ({ word })), at = 3 + Math.floor(rnd() * (w.length - 6));
  if (put === 'silence') w[at].after = [0.9, 1.3, 2][Math.floor(rnd() * 3)];
  if (put === 'lean') { const k = w.findIndex((x, i) => i >= at && i < w.length - 1 && LONG.test(x.word)); w[k < 0 ? at : k].lean = true; }
  if (put === 'faster' || put === 'slower') w[0].pace = put;
  if (put === 'quiet') w.slice(-4).forEach((x) => { x.low = true; }), w.at(-1).quiet = true;
  if (put === 'again') { w.splice(at, 0, { word: w[at].word, again: true }); }
  if (put === 'um') w.splice(at, 0, { word: 'um', fill: true });
  return w;
}
/** The line in the voice's own markup. */
function marked(w, voice) {
  const pico = voice === 'pico', pace = w[0].pace;
  const s = w.map((x) => {
    let t = x.word;
    if (x.lean) t = pico ? `<volume level="170"><pitch level="125"><speed level="70">${t}</speed></pitch></volume>` : `<prosody volume="x-loud" pitch="+35%" rate="70%">${t}</prosody>`;
    if (x.low) t = pico ? `<volume level="28">${t}</volume>` : `<prosody volume="x-soft">${t}</prosody>`;
    return t + (x.after ? `<break time="${x.after * 1000}ms"/>` : '');
  }).join(' ');
  const rate = { faster: pico ? '175' : '180%', slower: pico ? '50' : '50%' }[pace];
  return !rate ? s : pico ? `<speed level="${rate}">${s}</speed>` : `<prosody rate="${rate}">${s}</prosody>`;
}
const read16 = (f) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const trim = (x) => { const a = x.findIndex((v) => Math.abs(v) > 0.006), b = x.findLastIndex((v) => Math.abs(v) > 0.006); return a < 0 ? x : x.slice(a, b + 1); };
const join32 = (parts) => { const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
const hush = (sec) => new Float32Array(Math.round(sec * 16000));

/** @returns {{voice: string, truth: object[], sound: Float32Array}} a talk of a computer voice */
function talk(voice, seed, dir) {
  const rnd = dice(seed), parts = [hush(0.5)], truth = [], f = join(dir, 'line.wav'), puts = [...PUT].map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  LINES.forEach((line, i) => {
    const w = plan(LINES[(i + seed) % LINES.length], puts[i], rnd), text = marked(w, voice);
    execFileSync(...(voice === 'pico' ? ['pico2wave', ['-l', 'en-US', '-w', f, text]] : ['espeak-ng', ['-m', '-v', voice, '-s', '160', '-w', f, `<speak>${text}</speak>`]]));
    parts.push(trim(read16(f)), hush(0.45));
    truth.push(...w);
  });
  return { voice, truth, sound: join32(parts) };
}
/** Real people's single words in a row, some changed: louder by 8 dB, higher and longer; or a silence after one. */
function people(dir, seed) {
  const box = join(dir, 'people'), by = {};
  if (!existsSync(box)) { mkdirSync(box); execFileSync('curl', ['-sSf', '-o', join(dir, 'p.tgz'), 'https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_test_set_v0.02.tar.gz']); execFileSync('tar', ['xzf', join(dir, 'p.tgz'), '-C', box]); }
  for (const d of readdirSync(box).filter((x) => /^(down|go|left|no|off|on|right|stop|up|yes|_unknown_)$/.test(x))) for (const n of readdirSync(join(box, d))) { const [, word, who] = /^(?:([a-z]+)_)?([0-9a-f]{8})_nohash/.exec(n) ?? []; if (who) (by[who] ??= {})[word ?? d] = join(box, d, n); }
  const rnd = dice(seed), many = Object.entries(by).filter(([, w]) => Object.keys(w).length >= 9).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, 14);
  return many.map(([who, all]) => {
    const parts = [hush(0.3)], truth = [], list = Object.keys(all).sort().slice(0, 14), lean = 2 + Math.floor(rnd() * (list.length - 5)), stop = (lean + 3) % (list.length - 1);
    const mean = []; for (const w of list) { const x = trim(read16(all[w])); mean.push([w, x, Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length)]); }
    const even = [...mean].sort((a, b) => a[2] - b[2])[mean.length >> 1][2];
    mean.forEach(([word, x, r], i) => {
      let y = x.map((v) => Math.max(-1, Math.min(1, (v * even) / r)));
      const t = { word };
      if (i === lean) { const by2 = 1.19, n = Math.floor(y.length / by2), z = new Float32Array(n); for (let k = 0; k < n; k += 1) { const p = k * by2, q = Math.floor(p); z[k] = (y[q] + ((y[q + 1] ?? y[q]) - y[q]) * (p - q)) * 2.5; } const half = stretch(z, 1.6); y = half.map((v) => Math.max(-1, Math.min(1, v))); t.lean = true; }
      parts.push(y, hush(0.12 + rnd() * 0.12));
      if (i === stop) { parts.push(hush(1.3)); t.after = 1.4; }
      truth.push(t);
    });
    return { voice: `person ${who}`, truth, sound: join32(parts) };
  });
}
/** Longer, as high as before: pieces of 40 ms laid over each other. */
function stretch(x, by) { const W = 640, H = 320, n = Math.floor(x.length * by), out = new Float32Array(n + W); for (let o = 0; o < n; o += H) { const a = Math.floor(o / by); let best = 0, top = -1e9; for (let d = -160; d <= 160; d += 4) { let s = 0; for (let i = 0; i < H; i += 4) s += out[o + i] * (x[a + d + i] ?? 0); if (s > top) { top = s; best = d; } } for (let i = 0; i < W; i += 1) out[o + i] += (x[a + best + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); } return out.slice(0, n); }

/**
 * Real people reading aloud, whole sentences (LibriSpeech, CC BY 4.0), each with a few things put in afterwards, at the word times the engine gave for the untouched reading.
 * @param {{who: string, sound: Float32Array, words: [string, number, number][]}[]} all @returns {{voice: string, truth: object[], sound: Float32Array}[]}
 */
export function planted(all, seed) {
  const rnd = dice(seed);
  return all.map(({ who, sound, words }) => {
    const n = words.length, truth = words.map(([w]) => ({ word: w.toLowerCase().replace(/[^a-z']/g, '') })), cuts = [], at = (s) => Math.round(s * 16000);
    const spots = [0.12, 0.38, 0.62, 0.84].map((q) => Math.min(n - 6, Math.floor((q + rnd() * 0.08) * n))), kinds = ['silence', 'lean', 'silence', 'lean'];
    spots.forEach((i, k) => {
      if (kinds[k] === 'silence') { const s = at((words[i][2] + words[i + 1][1]) / 2), hole = [0.9, 1.3, 2][k % 3]; truth[i].after = hole; cuts.push([s, s, roomTone(sound, hole)]); return; }
      let j = i; while (j < n - 3 && !LONG.test(truth[j].word)) j += 1;
      const a = at(words[j][1]), b = at(words[j][2]), x = sound.slice(a, b), by = 1.19, m = Math.floor(x.length / by), z = Float32Array.from({ length: m }, (_, q) => { const p = q * by, f = Math.floor(p); return (x[f] + ((x[f + 1] ?? x[f]) - x[f]) * (p - f)) * 2.2; });
      truth[j].lean = true;
      cuts.push([a, b, stretch(z, 1.7).map((v) => Math.max(-1, Math.min(1, v)))]);
    });
    const parts = [];
    let from = 0;
    for (const [a, b, x] of cuts.sort((p, q) => p[0] - q[0])) { if (a < from) continue; parts.push(sound.subarray(from, a), x); from = b; }
    parts.push(sound.subarray(from));
    return { voice: `reader ${who}`, truth, sound: join32(parts) };
  });
}
/** Silence as this room has it: the quietest quarter second, over and over. */
function roomTone(x, sec) { const W = 4000; let best = 0, low = Infinity; for (let i = 0; i + W < x.length; i += 800) { let e = 0; for (let k = i; k < i + W; k += 8) e += x[k] * x[k]; if (e < low) { low = e; best = i; } } return Float32Array.from({ length: Math.round(sec * 16000) }, (_, i) => x[best + (Math.floor(i / W) % 2 ? W - 1 - (i % W) : i % W)]); }

export const talks = (dir, seed = 1) => [...['pico', 'en-us', 'en-gb+m3', 'en-us+f3'].map((v, i) => talk(v, seed + i, dir)), ...people(dir, seed)];
export { join32, read16 };
