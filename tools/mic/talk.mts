/**
 * What the made-up lifter says to the microphone, and when (ADR 0133): long rambling remarks in short pieces with short breaths between, a wait, one
 * word, and so on, in the rhythm of a real workout. Every word is invented here. Plain functions: the same seed says the same things.
 */

const OPEN = ['so I think', 'you know', 'the thing is', 'what I noticed is', 'I mean', 'honestly', 'and then', 'also', 'another thing', 'maybe', 'I guess', 'like'];
const WHO = ['the bench', 'my left arm', 'the picture of the rack', 'this blue towel', 'the garage fan', 'the green button', 'my water bottle', 'the second handle', 'that long arrow', 'the kitchen clock', 'my old shoes', 'the wooden box'];
const DOES = ['feels heavier than it did last week', 'is a little too far to the left', 'could be twice as large', 'should move before the count begins', 'looks better from the other side', 'gets in the way when I sit down', 'reminds me of the one at the station', 'is easy to miss when I am tired', 'would be nicer in the morning', 'makes a small noise at the top', 'needs more room under the window', 'takes a moment to settle'];
const MORE = ['which surprised me', 'at least from over here', 'and I would keep it that way', 'but only near the end', 'when the light is low', 'if that makes sense', 'because the floor is not level', 'so I had to look twice', 'and nobody told me why', 'the way it was on Sunday', 'before I pick up the weights', 'and that is fine for now'];
/** Short lines he tries when nobody seems to listen. */
const TESTS = ['hello can you hear me', 'testing one two three', 'what is the next lift'];

export function dice(seed: number) {
  let n = seed * 7919;
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * What is said, piece by piece. A plan is a list of [what, seconds or words, longest breath s]:
 *   ["ramble", 90, 0.6]   talks for so long, with breaths up to that between the pieces
 *   ["say", "done", 2]    that, then so much quiet        ["quiet", 30]   nothing
 *   ["test", 3, 4]        three short lines to see whether anybody hears, each followed by so much quiet
 * @returns gap: quiet after it, s
 */
export function lines(plan: [string, number|string, number?][], seed: number = 1): {text: string, gap: number, kind: string, human?: boolean, pitch?: number, room?: string}[] {
  const rnd = dice(seed), pick = (a) => a[Math.floor(rnd() * a.length)], out = [];
  for (const [what, much, breath = 0.6] of plan) {
    if (what === 'quiet') out.push({ text: '', gap: Number(much), kind: what });
    else if (what === 'say') out.push({ text: String(much), gap: breath, kind: what });
    else if (what === 'test') for (let i = 0; i < Number(much); i += 1) out.push({ text: TESTS[i % TESTS.length], gap: breath, kind: what });
    else if (what === 'ramble') for (let s = 0; s < Number(much);) {
      const text = [[pick(OPEN), pick(WHO), pick(DOES)], [pick(MORE)]][rnd() < 0.7 ? 0 : 1].join(' ');
      const gap = Math.round((0.1 + rnd() * (breath - 0.1)) * 100) / 100;
      out.push({ text, gap, kind: what });
      s += text.split(' ').length / 2.9 + gap; // about how fast the voice talks
    } else throw new Error(`no such thing to say: ${what}`);
  }
  return out;
}

/** Chrome writes "one two three" as 1 2 3, now and then. */
const DIGIT = { one: '1', two: '2', three: '3' };
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean).map((w) => DIGIT[w] ?? w);
/** At this share of its words a line counts as heard: a word or two written wrong is still his remark. */
export const HEARD = 0.6;

/** Chrome goes on with a line within this long, s; what it writes in its place later is another one. */
const ANOTHER = 2;
/** One thing that the page wrote down. k: what it was; the rest goes by the kind: a session's own number and words, a line that we passed on, what the microphone was said to do. */
export type Wrote = { k: string, t: number, id?: number, i?: number, got?: [number, number, string][], text?: string; late?: boolean; state?: string };
/** Every word in the order it was written down, with the second it first stood there. A session's text only grows, so a word's place in it says when it came. @param from the browser's own words, or the lines our listener passed on */
export function written(events: Wrote[], from: 'result'|'heard' = 'result') {
  if (from === 'heard') { // a late line comes from the session before: he said it before the one that listens now began
    let began = 0;
    return events.map((e) => { if (e.k === 'start') began = e.t; return { ...e, at: e.late ? began : e.t }; }).filter((e) => e.k === 'heard').sort((x, y) => x.at - y.at).flatMap((e) => plain(e.text).map((w) => ({ w, t: e.t })));
  }
  const by = new Map(); // a session asked to stop goes on writing beside the next one
  for (const e of events) {
    if (e.k !== 'result') continue;
    const s = by.get(e.id) ?? { parts: [], words: [], stood: [], at: e.t };
    const first = (x) => plain(x ?? '')[0];
    if (s.parts.length > e.i && e.t - s.at > ANOTHER && first(s.parts[e.i]) !== first(e.got[0]?.[2])) { // a short line it never called final makes way for the next one: it stood on the screen all the same
      s.stood.push(...s.words);
      s.words = [];
      s.parts = new Array(e.i).fill('');
    }
    s.at = e.t;
    s.parts = [...s.parts.slice(0, e.i), ...e.got.map((g) => g[2])];
    s.words = plain(s.parts.join(' ')).map((w, j) => ({ w, t: s.words[j]?.t ?? e.t }));
    by.set(e.id, s);
  }
  return [...by.entries()].sort((x, y) => x[0] - y[0]).flatMap(([, s]) => [...s.stood, ...s.words]);
}

/**
 * How each line fared: how long after its last word it stood written down, or that it never did. Words are matched in order, and none before it was said.
 * @param said seconds @param got from written()
 * @param wait a line that takes longer is not heard */
export function fared(said: {text: string, from: number, to: number}[], got: {w: string, t: number}[], wait: number = Infinity): {from: number, to: number, words: number, right: number, lag: number|null}[] {
  const want = said.filter((l) => l.text).flatMap((l, k) => plain(l.text).map((w, j, all) => ({ w, k, at: l.from + ((l.to - l.from) * j) / all.length })));
  const n = want.length, m = got.length, best = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  const same = (i, j) => want[i].w === got[j].w && got[j].t >= want[i].at - 0.5;
  for (let i = n - 1; i >= 0; i -= 1) for (let j = m - 1; j >= 0; j -= 1) best[i][j] = same(i, j) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const when = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m;) if (same(i, j)) { when[i] = got[j].t; i += 1; j += 1; } else if (best[i + 1][j] >= best[i][j + 1]) i += 1; else j += 1;
  return said.filter((l) => l.text).map((l, k) => {
    const mine = when.filter((_, i) => want[i].k === k), in_ = mine.filter((t) => t !== null && t <= l.to + wait).sort((x, y) => x - y);
    const lag = in_.length >= mine.length * HEARD ? Math.max(0, in_[Math.ceil(mine.length * HEARD) - 1] - l.to) : null;
    return { from: l.from, to: l.to, words: mine.length, right: in_.length / mine.length, lag: lag === null ? null : Math.round(lag * 100) / 100 };
  });
}

/** The whole of it in a few numbers. */
export function sum(r: ReturnType<typeof fared>) {
  const lag = r.map((x) => x.lag).filter((x) => x !== null).sort((a, b) => a - b), at = (q) => lag[Math.min(lag.length - 1, Math.floor(lag.length * q))] ?? null;
  return { lines: r.length, heard: lag.length, half: at(0.5), nine: at(0.9), worst: lag.at(-1) ?? null, missed: r.filter((x) => x.lag === null).map((x) => Math.round(x.from)) };
}

/** A workout of about 35 minutes as he talks through one: a word to begin and to end each set, remarks between, long ones early, and three short tries when nobody seems to listen. */
export const WORKOUT = [
  ...[[12, 36], [160, 5], [47, 14], [13, 40], [30, 25], [6, 8]].flatMap(([a, b]) => set(a, b)),
  ['ramble', 32, 0.6], ['quiet', 20], ['test', 3, 4], ['quiet', 8],
  ...[[16, 10], [5, 20], [30, 40], [40, 18], [20, 32], [10, 22]].flatMap(([a, b]) => set(a, b)),
];
/** One set: "ready", the lift, "done", a remark, a breath, another. */
function set(a, b) { return [['say', 'ready', 1], ['quiet', 38], ['say', 'done', 6], ['ramble', a, 0.6], ['quiet', 20], ['ramble', b, 1], ['quiet', 18]]; }

/** What a lifter would notice, and where it stops being good enough. PROPOSED (Dec 31), from what healthy and slow connections did in real Chrome (ADR 0133). */
export const MARKS = { heard: 0.8, soon: 3, deaf: 15 };
/** A line that isn't on the screen this long after its last word: to him, nobody heard it, s. */
const NOTICED = 5;

/**
 * The three things he would notice. @param events of run.mts or chrome.mts
 * @returns heard: share of his lines that our listener passed on; soon: nine lines
 *   in ten stood on the screen within so many seconds; deaf: the longest stretch of his talk with nothing of it on the screen in time, while the page said it was listening, s
 */
export function fitness(said: {text: string, from: number, to: number}[], events: Wrote[]): {heard: number, soon: number, deaf: number, deafAt: number|null} {
  const shown = fared(said, written(events)), taken = fared(said, written(events, 'heard'));
  const states = events.filter((e) => e.k === 'state'), told = (t) => (states.findLast((e) => e.t <= t)?.state ?? 'listening') !== 'listening';
  let deaf = 0, deafAt = null, from = null;
  for (const l of shown) {
    if ((l.lag !== null && l.lag <= NOTICED) || told(l.to)) { from = null; continue; } // the page says it hears nothing: he knows
    from ??= l.from;
    if (l.to - from > deaf) { deaf = l.to - from; deafAt = from; }
  }
  const lag = shown.map((l) => l.lag ?? Infinity).filter((x) => x < Infinity).sort((a, b) => a - b), one = (x) => Math.round(x * 10) / 10;
  return { heard: Math.round((taken.filter((l) => l.lag !== null).length / taken.length) * 100) / 100, soon: one(lag[Math.floor(lag.length * 0.9)] ?? Infinity), deaf: one(deaf), deafAt: deafAt && one(deafAt) };
}
/** What isn't good enough, in words; none is a pass. */
export const unfit = (f: ReturnType<typeof fitness>, m = MARKS) => [
  f.heard < m.heard && `heard ${Math.round(f.heard * 100)} of 100 lines, not ${m.heard * 100}`,
  f.soon > m.soon && `one line in ten took over ${f.soon} s to show, not ${m.soon}`,
  f.deaf > m.deaf && `deaf for ${f.deaf} s from ${f.deafAt} s in, and the page said it was listening`,
].filter(Boolean);
