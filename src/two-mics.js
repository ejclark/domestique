/**
 * Two microphones side by side (explore, ADR 0135): what is said, what counts as understood, and what it comes to. No page and no sound here.
 * Understood means that the lifting page would have done the right thing (strength/heard.js): "8 reps" and "eight reps" are one order.
 */
import { parseHeard } from './strength/heard.js';

/** Short orders as he gives them between sets. No line twice in a row, so a late answer is never taken for the next line's. */
export const LINES = ['done', 'eight reps', 'ready', 'twenty five pounds', 'yes', 'I got eight', 'go up five', 'no', 'pause', 'skip this one'];
/** Words the new one is told to expect, as it would be in the app. */
export const TERMS = [...new Set([...LINES, 'reps', 'pounds', 'go', 'stop'])];
export const PARTS = ['quiet', 'music'];
/** An order that isn't understood this long after it showed wasn't heard, to him, ms. */
export const WAIT_MS = 5000;
/** Nobody speaks to the coach for this long at the end, and the playlist goes on, s. */
export const ALONE_SEC = 15;

const means = (text) => { const p = parseHeard(text ?? ''); return p && JSON.stringify([p.type, p.reps ?? p.weight ?? p.n ?? p.by ?? null]); };
/** @param {string} line @param {string} text what a microphone made of it */
export const understood = (line, text) => means(text) !== null && means(text) === means(line);

const mid = (all) => { const x = all.filter((v) => v !== null).sort((a, b) => a - b); return x.length ? x[Math.floor(x.length / 2)] : null; };
const secs = (ms) => (ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`);
/** Fewer lines apart than this, of twenty, is no difference: about what the same microphone does from one time to the next (our own number). */
const APART = 3;
/** Drawn this much less often than before is something he'd see (our own number). */
const CHOPPY = 0.85;

/**
 * @typedef {{part: string, line: string, chrome: {ms: number|null, got: string}, own: {ms: number|null, got: string}}} Row
 * @param {{rows: Row[], alone: {chrome: string[], own: string[]}, drawn: {before: number, during: number}, busy: number|null, lost?: boolean}} o
 *   drawn: pictures a second; busy: share of the time the new one was at work; lost: Chrome lost its line to Google on the way
 * @returns {{title: string, table: string[][], notes: string[], text: string}}
 */
export function outcome({ rows, alone, drawn, busy, lost = false }) {
  const right = (who, part) => rows.filter((r) => (!part || r.part === part) && r[who].ms !== null).length, of = (part) => rows.filter((r) => r.part === part).length;
  const own = right('own'), chrome = right('chrome'), words = (who) => alone[who].join(' ').split(/\s+/).filter(Boolean).length;
  const slow = busy !== null && busy > 0.9, choppy = drawn.during < drawn.before * CHOPPY;
  const who = own - chrome >= APART ? 'The new one heard you better' : chrome - own >= APART ? 'Chrome heard you better' : 'They heard you about the same';
  const table = [['', 'New', 'Chrome'],
    ...PARTS.map((part) => [part === 'quiet' ? 'Understood in quiet' : 'Understood over music', `${right('own', part)} of ${of(part)}`, `${right('chrome', part)} of ${of(part)}`]),
    ['Time to understand', ...['own', 'chrome'].map((k) => secs(mid(rows.map((r) => r[k].ms))))],
    ['Words it took from the music', `${words('own')}`, `${words('chrome')}`]];
  const notes = [
    slow ? 'This laptop couldn’t keep up with the new one.' : null,
    choppy ? `The page got choppy: ${Math.round(drawn.during)} pictures a second, ${Math.round(drawn.before)} before.` : `The page stayed smooth: ${Math.round(drawn.during)} pictures a second.`,
    lost ? 'Chrome lost its line to Google on the way.' : null,
  ].filter(Boolean);
  const missed = (k) => rows.filter((r) => r[k].ms === null).map((r) => `${r.line} (${r.part}): ${r[k].got || 'nothing'}`).join('; ') || 'none';
  const text = ['Two microphones, side by side', who, ...table.slice(1).map(([a, b, c]) => `${a}: new ${b}, Chrome ${c}`), ...notes, busy === null ? null : `New one at work ${Math.round(busy * 100)}% of the time`, `New one missed: ${missed('own')}`, `Chrome missed: ${missed('chrome')}`].filter(Boolean).join('\n');
  return { title: who, table, notes, text };
}
