/**
 * Short orders, as a lifter gives them between sets, in four rooms: quiet, breath and iron, music, a song with words. Judged by what the app makes of
 * them (src/strength/heard.js), not by the letters: "8 reps" and "eight reps" are one order. Half are a computer voice at three pitches, half are single
 * words said by real people (Google's Speech Commands, CC BY 4.0). Each room ends with a while when nobody says anything to the coach.
 */
import { parseHeard } from '../../src/strength/heard.js';
import { dice } from './talk.mjs';

const SPOKEN = ['done', 'ready', 'I got eight', 'twenty five pounds', 'eight reps', 'thirty pounds', 'skip this one', 'done', 'ready', 'ten reps', 'go up five', 'I got twelve', 'fifteen pounds', 'pause'];
const PEOPLE = ['eight', 'yes', 'no', 'go', 'five', 'nine', 'six', 'three', 'eight', 'yes', 'no', 'go', 'two', 'nine'];
export const ROOMS = ['quiet', 'gym', 'music', 'song'];
/** Nobody speaks to the coach for this long at the end of each room, s. */
const ALONE = 60;

/** @param {number} seed @param {string[]} [rooms] @returns {{text: string, gap: number, kind: string, room: string, human?: boolean, pitch?: number}[]} */
export function orders(seed, rooms = ROOMS) {
  const rnd = dice(seed);
  return rooms.flatMap((room) => {
    const all = [...SPOKEN.map((text) => ({ text, pitch: [0.88, 1, 1.1][Math.floor(rnd() * 3)] })), ...PEOPLE.map((text) => ({ text, human: true }))].map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]);
    return [{ text: '', gap: 3, kind: 'quiet', room }, ...all.map(([, x]) => ({ ...x, kind: 'order', room, gap: 3 + rnd() * 2 })), { text: '', gap: ALONE, kind: 'quiet', room }];
  });
}

const means = (t) => { const p = parseHeard(t); return p && JSON.stringify([p.type, p.reps ?? p.weight ?? p.n ?? p.by ?? null]); };
/** An order that takes longer than this was not heard, to him, s. */
const LATE = 5;

/** What became of each order, room by room; and what was written when nobody spoke. @param {object[]} said @param {object[]} events */
export function obeyed(said, events) {
  const heard = events.filter((e) => e.k === 'heard' || e.k === 'words'), out = {};
  for (const room of ROOMS) {
    const mine = said.filter((l) => l.room === room);
    if (!mine.length) continue;
    const near = (t) => said.some((l) => t >= l.from - 0.3 && t <= l.to + 3);
    const rows = mine.map((l, i) => {
      const end = Math.min(l.to + LATE, mine[i + 1]?.from ?? Infinity), then = heard.filter((e) => e.t >= l.from && e.t <= end), hit = then.find((e) => means(e.text) === means(l.text)), taken = then.find((e) => e.k === 'heard' && means(e.text) === means(l.text));
      return { text: l.text, human: Boolean(l.human), shown: hit ? Math.round((hit.t - l.to) * 100) / 100 : null, taken: taken ? Math.round((taken.t - l.to) * 100) / 100 : null, got: [...new Set(then.filter((e) => e.k === 'heard').map((e) => e.text))].join(' | ') };
    });
    const from = mine[0].from, to = mine.at(-1).to + ALONE, stray = events.filter((e) => e.k === 'heard' && e.t >= from && e.t <= to && !near(e.t));
    const mid = (k, who) => { const x = rows.filter((r) => r.human === who && r[k] !== null).map((r) => r[k]).sort((a, b) => a - b); return { n: rows.filter((r) => r.human === who).length, ok: x.length, half: x[x.length >> 1] ?? null, worst: x.at(-1) ?? null }; };
    out[room] = { voice: mid('taken', false), people: mid('taken', true), wrong: rows.filter((r) => r.taken === null && r.got && r.got.split(' | ').some((g) => means(g))).length, strayLines: stray.length, strayWords: stray.reduce((n, e) => n + e.text.split(/\s+/).length, 0), strayOrders: stray.filter((e) => means(e.text)).map((e) => e.text), missed: rows.filter((r) => r.taken === null).map((r) => `${r.human ? '*' : ''}${r.text} -> ${r.got || '-'}`) };
  }
  return out;
}
