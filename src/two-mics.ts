/**
 * Two microphones side by side (explore, ADR 0140): what is said, what counts as understood, and what it comes to. No page and no sound here.
 * Understood means that the lifting page would have done the right thing (strength/heard.ts): "8 reps" and "eight reps" are one order.
 */
import { parseHeard } from './strength/heard.ts';

/** Short orders as he gives them between sets, others over the music than in quiet, so he doesn't have them by heart. No two alike in a row: a late answer is never the next line's. */
export const LINES = {
  quiet: ['done', 'eight reps', 'ready', 'twenty five pounds', 'yes', 'I got eight', 'go up five', 'no', 'pause', 'skip this one'],
  music: ['ready', 'ten reps', 'done', 'thirty pounds', 'no', 'I got twelve', 'skip this one', 'yes', 'fifteen pounds', 'pause'],
};
export const PARTS = ['quiet', 'music'];
/** Words the new one is told to expect: the lifting page's own, as it would be in the app, and none of the lines above as they stand. Chrome's takes no such hint. */
export const TERMS = ['done', 'ready', 'pause', 'skip', 'next', 'back', 'go', 'stop', 'yes', 'no', 'reps', 'pounds', 'sets', 'easy', 'hard', 'rest', 'up', 'down'];
/** An order that isn't understood this long after it showed wasn't heard, to him, ms. */
export const WAIT_MS = 5000;
/** Nobody speaks to the coach for this long at the end, and the playlist goes on, s. */
export const ALONE_SEC = 15;
/** From his press at the laptop to the first line: he walks back to where he lifts, s. */
export const WALK_SEC = 8;

const means = (text) => { const p: {type: string, reps?: number, weight?: number, n?: number, by?: number}|null = parseHeard(text ?? ''); return p && JSON.stringify([p.type, p.reps ?? p.weight ?? p.n ?? p.by ?? null]); };
/** @param text what a microphone made of it */
export const understood = (line: string, text: string) => means(text) !== null && means(text) === means(line);

const mid = (all) => { const x = [...all].sort((a, b) => a - b); return x.length ? x[Math.floor(x.length / 2)] : null; };
const secs = (ms) => (ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`);
/** Drawn this much less often than before is something he'd see (our own number). */
const CHOPPY = 0.85;
const NAMES = { own: 'the new one', chrome: 'Chrome' };

/**
 * Who heard one half better. Only lines that one of them got and the other didn't say anything about that: b against c of those. Two microphones that are just as good
 * differ by twice the root of b + c about once in twenty tries (McNemar's test, 1947, without its correction), so less than that is only a lean.
 * */
export function better(rows: Row[]): string {
  const only = (a, b) => rows.filter((r) => r[a].ms !== null && r[b].ms === null).length, own = only('own', 'chrome'), chrome = only('chrome', 'own'), by = Math.abs(own - chrome);
  if (by < 2) return 'about the same';
  const who = NAMES[own > chrome ? 'own' : 'chrome'];
  return by >= 2 * Math.sqrt(own + chrome) ? `${who}, clearly` : `${who}, by a little`;
}

export type Row = {part: string, line: string, chrome: {ms: number|null, got: string}, own: {ms: number|null, got: string}};

/**
 *
 * @param o rows: of every try so far;
 *   drawn: pictures a second; busy: share of the time the new one was at work; whole: share of the sound that reached it; lost: Chrome lost its connection to Google on the way
 * */
export function outcome({ rows, alone, drawn, busy, whole = null, lost = false }: {rows: Row[], alone: {chrome: string[], own: string[]}, drawn: {before: number|null, during: number|null}, busy: number|null, whole?: number|null, lost?: boolean}): {title: string[], table: string[][], notes: string[], text: string} {
  const of = (part) => rows.filter((r) => r.part === part), right = (who, part) => of(part).filter((r) => r[who].ms !== null).length;
  const words = (who) => alone[who].join(' ').split(/\s+/).filter(Boolean).length, both = rows.filter((r) => r.own.ms !== null && r.chrome.ms !== null);
  const title = PARTS.map((part) => `${part === 'quiet' ? 'In quiet' : 'Over music'}: ${better(of(part))}`);
  const table = [['', 'New', 'Chrome'],
    ...PARTS.map((part) => [part === 'quiet' ? 'Understood in quiet' : 'Understood over music', `${right('own', part)} of ${of(part).length}`, `${right('chrome', part)} of ${of(part).length}`]),
    ['From showing to understood', secs(mid(both.map((r) => r.own.ms))), secs(mid(both.map((r) => r.chrome.ms)))],
    ['Words taken from the music, fewer is better', `${words('own')}`, `${words('chrome')}`]];
  const choppy = drawn.before && drawn.during && drawn.during < drawn.before * CHOPPY;
  const notes = [
    lost ? 'Chrome lost its connection to Google on the way, so its side counts for less.' : null,
    (busy !== null && busy > 0.9) || (whole !== null && whole < 0.95) ? 'This laptop couldn’t keep up with the new one, so its side counts for less.' : null,
    !drawn.during ? null : choppy ? `The page got choppy: ${Math.round(drawn.during)} pictures a second, ${Math.round(drawn.before)} before.` : `The page stayed smooth: ${Math.round(drawn.during)} pictures a second.`,
    rows.length <= 20 ? 'Twenty lines can still be luck. Once more adds to these.' : null,
  ].filter(Boolean);
  const missed = (k) => rows.filter((r) => r[k].ms === null).map((r) => `${r.line} (${r.part}): ${r[k].got || 'nothing'}`).join('; ') || 'none';
  const text = ['Two microphones, side by side', ...title, ...table.slice(1).map(([a, b, c]) => `${a}: new ${b}, Chrome ${c}`), ...notes, busy === null ? null : `New one at work ${Math.round(busy * 100)}% of the time${whole === null ? '' : ` on ${Math.round(whole * 100)}% of the sound`}, told to expect ${TERMS.length} words of the app`, `New one missed: ${missed('own')}`, `Chrome missed: ${missed('chrome')}`].filter(Boolean).join('\n');
  return { title, table, notes, text };
}
