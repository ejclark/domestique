/**
 * The end-to-end run shared out over several machines (ADR 0105). Every part works out the same shares from the same list, so nothing
 * has to be handed from one to another: the longest scenario goes first, each to the part with the least to do.
 */
import { readFileSync } from 'node:fs';

const { seconds } = JSON.parse(readFileSync(new URL('./times.json', import.meta.url), 'utf8'));
/** One nobody has timed yet, seconds. */
const UNTIMED = 20;
/** So many run beside each other on one machine. One that runs by itself holds all of it, after the others (Dec 30: three of them on one part made it 100 s longer than the next; Dec 31: the longest of all and a
 * lone one of a minute stood on one part, and it ran out of its time with nothing wrong). */
const BESIDE = 4;

/** @param {string} text "2/3" @returns {{n: number, of: number}} */
export function partOf(text) {
  const m = /^([1-9])\/([1-9])$/.exec(text ?? '');
  if (!m || Number(m[1]) > Number(m[2])) throw new Error(`--part ${text}: say which of how many, like 2/3`);
  return { n: Number(m[1]), of: Number(m[2]) };
}

/** Every scenario in exactly one share, and two with the same word under `apart` never in one while another has neither: each alone would fill a machine. @template {{name: string, alone?: boolean, apart?: string}} S @param {S[]} list @param {number} of @returns {S[][]} each in the list's own order */
export function shares(list, of, times = seconds) {
  const cost = (s) => times[s.name] ?? UNTIMED;
  const parts = Array.from({ length: of }, () => ({ sum: 0, longest: 0, alone: 0, has: new Set() }));
  /** When a part is done with this one too: the ones side by side take their sum over the four, but never less than the longest of them, and only then come those that run by themselves. */
  const end = (p, s) => (s.alone ? Math.max(p.longest, p.sum / BESIDE) + p.alone + cost(s) : Math.max(p.longest, cost(s), (p.sum + cost(s)) / BESIDE) + p.alone);
  for (const s of list.toSorted((a, b) => Number(Boolean(b.alone)) - Number(Boolean(a.alone)) || cost(b) - cost(a) || (a.name < b.name ? -1 : 1))) {
    const free = parts.filter((p) => !s.apart || ![...p.has].some((o) => o.apart === s.apart));
    const least = (free.length ? free : parts).reduce((a, b) => (end(b, s) < end(a, s) || (end(b, s) === end(a, s) && b.sum < a.sum) ? b : a));
    if (s.alone) least.alone += cost(s); else { least.sum += cost(s); least.longest = Math.max(least.longest, cost(s)); }
    least.has.add(s);
  }
  return parts.map((p) => list.filter((s) => p.has.has(s)));
}
