/**
 * How something was said, beside what was said (explore, ADR 0144). Sound and the words with their times go in; how loud, how high and how long each was, and
 * from those a few marks, come out. A mark says only what was heard: silence, a word leaned on, faster, slower, getting quiet, a word said twice. Never a
 * feeling. Everything is held against the same person's own usual in the same talk. Nothing here touches a page or a microphone.
 */
import { RATE } from './hear.js';

/** Loudness and pitch are measured every 10 ms. */
const HOP = 160, HOP_SEC = HOP / RATE;

/** The cuts, set on made-up talk with known answers (research/hearing-tone/marks-check), where a mark that is there but not true costs more than one that is missing. */
export const CUT = {
  pause: 0.7, // s of silence between two words; about 1 s is where people in talk start to fill the gap (Jefferson 1989)
  lean: 2.6, // how far a word stands out in loud, high and long together, in its own usual spread
  leanOne: 1.2, // and in two of the three at least this far
  fast: 1.35, slow: 0.7, // pace of a stretch against his usual
  quiet: 9, // dB under the same sentence, at its end
};

/** dB every 10 ms, over 25 ms. @param {Float32Array} x @returns {Float32Array} */
export function loudness(x) {
  const out = new Float32Array(Math.max(0, Math.floor(x.length / HOP)));
  for (let i = 0; i < out.length; i += 1) {
    let e = 0, n = 0;
    for (let k = Math.max(0, i * HOP - 120); k < Math.min(x.length, i * HOP + 280); k += 1) { e += x[k] * x[k]; n += 1; }
    out[i] = 10 * Math.log10(e / n + 1e-10);
  }
  return out;
}

/** The pitch of a voice at one moment in semitones over 50 Hz, or null where there is none: the lag at which the sound is most like itself, 70 to 400 Hz. */
export function pitch(x, at) {
  const n = 480, from = Math.max(0, Math.round(at * RATE) - n), lo = Math.floor(RATE / 400), hi = Math.ceil(RATE / 70);
  if (from + n + hi > x.length) return null;
  let e0 = 0;
  for (let i = 0; i < n; i += 1) e0 += x[from + i] ** 2;
  const all = new Float64Array(hi + 1);
  let e = 0, top = 0;
  for (let i = 0; i < n; i += 1) e += x[from + lo + i] ** 2;
  for (let lag = lo; lag <= hi; lag += 1) {
    let s = 0;
    for (let i = 0; i < n; i += 1) s += x[from + i] * x[from + lag + i];
    all[lag] = s / Math.sqrt(e0 * e + 1e-12);
    top = Math.max(top, all[lag]);
    e += x[from + lag + n] ** 2 - x[from + lag] ** 2;
  }
  if (top < 0.6 || e0 / n < 1e-7) return null;
  let lag = lo;
  while (lag < hi && !(all[lag] > top * 0.9 && all[lag] >= all[lag - 1] && all[lag] >= all[lag + 1])) lag += 1; // the first good one, or a low voice reads an octave too low
  return 12 * Math.log2(RATE / lag / 50);
}

const mid = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const spread = (a, least) => { const m = mid(a); return Math.max(least, 1.48 * mid(a.map((v) => Math.abs(v - m)))); };
const top = (a, share) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * share))] : null; };
/** About how many beats a word has, from its letters. */
export const beats = (w) => Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) ?? []).length);

/** A stop inside a word's time isn't part of the word: a listener gives the times from one word to the next, and the quiet between goes to either. Each word is cut to its own sound. */
function settle(db, still, list) {
  const LEAST = 20, holes = [];
  for (let k = 0, a = 0; k <= db.length; k += 1) if (k === db.length || db[k] >= still) { if (k - a >= LEAST) holes.push([a, k]); a = k + 1; }
  const out = list.map((w) => ({ ...w })), sec = (k) => k * HOP_SEC;
  for (const w of out) for (const [a, b] of holes) {
    const from = sec(a), to = sec(b);
    if (to <= w.from || from >= w.to || (from <= w.from && to >= w.to)) continue;
    if (from - w.from >= w.to - to) w.to = Math.min(w.to, from + 0.02); else w.from = Math.max(w.from, to - 0.02); // the bigger part is the word
  }
  return out;
}

/** Words with where they really begin and end, and how each was said. @param {Float32Array} x the sound @param {{word: string, from: number, to: number}[]} given */
export function measure(x, given) {
  const db = loudness(x), at = (s) => Math.max(0, Math.min(db.length - 1, Math.round(s / HOP_SEC))), floor = top(db, 0.05);
  const list = settle(db, Math.max(floor + 6, mid(given.map((w) => Math.max(...db.subarray(at(w.from), at(w.to) + 1)))) - 26), given);
  const loud = list.map((w, i) => Math.max(...db.subarray(at(Math.max(w.from - 0.05, list[i - 1]?.to ?? 0)), at(Math.min(w.to + 0.1, list[i + 1]?.from ?? Infinity)) + 1))); // never the neighbour's loudness
  const voice = mid(loud), still = Math.max(floor + 6, voice - 26); // quieter than this is silence, for this voice in this room
  return list.map((w, i) => {
    const next = list[i + 1]?.from ?? x.length / RATE, a = at(w.to), b = at(next);
    let run = 0, best = 0, end = 0, sounds = 0, hole = 0;
    for (let k = a; k <= b; k += 1) { // the longest silence before the next word; a click of 50 ms doesn't end it
      if (db[k] < still) { run += 1 + hole; hole = 0; } else { hole += 1; if (hole > 5) { run = 0; hole = 0; } }
      if (run > best) { best = run; end = k - run; }
    }
    for (let k = at(w.from); k < (best > 8 ? end : b); k += 1) sounds += 1;
    const p = [];
    for (let s = w.from - 0.04; s <= Math.min(w.to + 0.16, next); s += 0.02) { const v = pitch(x, s); if (v !== null) p.push(v); }
    return { ...w, db: loud[i], high: top(p, 0.8), long: (sounds * HOP_SEC) / beats(w.word), after: best * HOP_SEC };
  });
}

/** Words that carry no meaning of their own: nobody leans on them by chance of their being short. */
const SMALL = new Set('a an the of to and or is are was be been am i it its in on at as for with that this he she we you they my your our but so if by from do'.split(' '));
const FILL = /^(u+h*m+|u+h+|e+r+m*|h+m+|m+h*m+)$/;

/**
 * The marks. @param {ReturnType<typeof measure>} given @param {typeof CUT} [cut]
 * @returns {{words: {word: string, lean?: string, fill?: boolean, again?: boolean, after?: number, pace?: 'faster'|'slower', quiet?: boolean}[]}} lean: what stood out; pace and quiet: on the first and the last word of the stretch
 */
export function marks(given, cut = CUT) {
  const out = given.map(({ word }) => ({ word })), w = given.map((x) => ({ ...x, word: x.word.toLowerCase().replace(/[^a-z'’0-9]/g, '') }));
  if (!w.length) return { words: out };
  const plain = w.filter((x) => !SMALL.has(x.word) && !FILL.test(x.word)), near = (i, k) => mid(w.slice(Math.max(0, i - 6), i + 7).map((x) => x[k]).filter((v) => v !== null));
  const sd = { db: spread(plain.map((x) => x.db), 2.5), high: spread(plain.map((x) => x.high).filter((v) => v !== null), 1.5), long: spread(plain.map((x) => Math.log2(x.long + 0.02)), 0.35) };
  const usual = mid(plain.map((x) => Math.log2(x.long + 0.02)));
  w.forEach((x, i) => {
    if (x.after >= cut.pause && i < w.length - 1) out[i].after = Math.round(x.after * 10) / 10;
    if (FILL.test(x.word)) { out[i].fill = true; return; }
    if (x.lost) return;
    if (i && x.word === w[i - 1].word && !/^(very|really|no|yeah|yes|so|that|had|bye)$/.test(x.word)) out[i - 1].again = true;
    if (i > 1 && x.word === w[i - 2].word && w[i - 1].word === w[i + 1]?.word && !out[i - 2].again) { out[i - 2].again = true; out[i - 1].again = true; }
    const last = x.after > 0.25 || i === w.length - 1, z = [(x.db - near(i, 'db')) / sd.db, x.high === null ? 0 : (x.high - near(i, 'high')) / sd.high, (Math.log2(x.long + 0.02) - usual) / sd.long - (last ? 1 : 0)]; // the last word before a stop is long for everybody
    const s = [...z].sort((a, b) => b - a);
    if (s[0] + s[1] >= 2 * cut.lean * 0.77 && s[1] >= cut.leanOne && z[0] > -0.5) out[i].lean = ['louder', 'higher', 'longer'].filter((_, k) => z[k] >= cut.leanOne).join(', ');
  });
  // stretches between stops
  const runs = [];
  for (let i = 0, a = 0; i < w.length; i += 1) if (w[i].after >= 0.3 || i === w.length - 1) { runs.push([a, i]); a = i + 1; }
  const pace = ([a, b]) => { const sec = w.slice(a, b + 1).reduce((s, x) => s + x.long * beats(x.word), 0); return w.slice(a, b + 1).reduce((s, x) => s + beats(x.word), 0) / (sec + 1e-3); };
  const big = runs.filter(([a, b]) => b - a >= 3), his = mid(big.map(pace));
  if (big.length >= 3) for (const r of big) { const v = pace(r) / his; if (v >= cut.fast) out[r[0]].pace = 'faster'; if (v <= cut.slow) out[r[0]].pace = 'slower'; }
  for (const [a, b] of runs) if (b - a >= 3) {
    const before = mid(w.slice(a, b - 1).map((x) => x.db)), end = Math.max(w[b].db, w[b - 1].db);
    if (before - end >= cut.quiet) out[b].quiet = true;
  }
  return { words: out };
}

const secs = (s) => `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;
/** As an AI gets it: one line of text, nothing to look up. */
export const asText = ({ words: list }) => list.map((w) => [w.pace && `[${w.pace}]`, w.lean ? w.word.toUpperCase() : w.word, w.again && '[again]', w.quiet && '[gets quiet]', w.after && `[${secs(w.after)} silence]`].filter(Boolean).join(' ')).join(' ');
export const asPlain = ({ words: list }) => list.map((w) => w.word).join(' ');
