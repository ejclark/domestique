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

/** @param {number} seed */
export function dice(seed) {
  let n = seed * 7919;
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * What is said, piece by piece. A plan is a list of [what, seconds or words, longest breath s]:
 *   ["ramble", 90, 0.6]   talks for so long, with breaths up to that between the pieces
 *   ["say", "done", 2]    that, then so much quiet        ["quiet", 30]   nothing
 *   ["test", 3, 4]        three short lines to see whether anybody hears, each followed by so much quiet
 * @param {[string, number|string, number?][]} plan @param {number} [seed]
 * @returns {{text: string, gap: number, kind: string}[]} gap: quiet after it, s
 */
export function lines(plan, seed = 1) {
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

const plain = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
/** At this share of its words a line counts as heard: a word or two written wrong is still his remark. */
export const HEARD = 0.6;

/** Every word in the order it was written down, with the second it first stood there. A session's text only grows, so a word's place in it says when it came. @param {{k: string, t: number, id?: number, i?: number, got?: [number, number, string][], text?: string}[]} events @param {'result'|'heard'} from the browser's own words, or the lines our listener passed on */
export function written(events, from = 'result') {
  if (from === 'heard') return events.filter((e) => e.k === 'heard').flatMap((e) => plain(e.text).map((w) => ({ w, t: e.t })));
  const all = [];
  let id = null, parts = [], mine = [];
  for (const e of events) {
    if (e.k !== 'result') continue;
    if (e.id !== id) { all.push(...mine); id = e.id; parts = []; mine = []; }
    parts = [...parts.slice(0, e.i), ...e.got.map((g) => g[2])];
    const now = plain(parts.join(' '));
    mine = now.map((w, j) => ({ w, t: mine[j]?.t ?? e.t }));
  }
  return [...all, ...mine];
}

/**
 * How each line fared: how long after its last word it stood written down, or that it never did. Words are matched in order, and none before it was said.
 * @param {{text: string, from: number, to: number}[]} said seconds @param {{w: string, t: number}[]} got from written()
 * @param {number} [wait] a line that takes longer is not heard @returns {{from: number, to: number, words: number, right: number, lag: number|null}[]}
 */
export function fared(said, got, wait = Infinity) {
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

/** The whole of it in a few numbers. @param {ReturnType<typeof fared>} r */
export function sum(r) {
  const lag = r.map((x) => x.lag).filter((x) => x !== null).sort((a, b) => a - b), at = (q) => lag[Math.min(lag.length - 1, Math.floor(lag.length * q))] ?? null;
  return { lines: r.length, heard: lag.length, half: at(0.5), nine: at(0.9), worst: lag.at(-1) ?? null, missed: r.filter((x) => x.lag === null).map((x) => Math.round(x.from)) };
}
