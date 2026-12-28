/**
 * What was said in a workout, made from the coach's log (buddy-log.js) into the workout's own row: every line heard and spoken, whole, with the lift
 * and set it was about, and a mark for each idea or problem. It is for the lifter to read back (past-ui.js) and stays on this device; what of it
 * goes online is src/home/said.js, which also says what a line looks like.
 */
import { redact } from '../shape.js';
import { OWN } from './buddy-log.js';
import { newer } from '../home/said.js';

/** Not said by anybody to anybody: the coach's own voice coming back, noise, the name alone, and the lines that only repeat another one. */
const NOT_TALK = new Set(['echo', 'noise', 'name']);
/** The log's line comes after what it set off, in the same moment: whoever spoke first stands first. */
const TURN = { heard: 0, set: 1, spoke: 2 };

/** One line of the log as one of the transcript's, or null. */
function lineOf([ms, type, d, lift = null, set = null], from) {
  const at = ms - from;
  if (type === 'set') return [at, 'set', null, lift, set];
  if (type === 'spoke') return d.kind === 'count' ? null : d.text === OWN ? [at, 'held', null, lift, set] : [at, 'coach', redact(d.text), lift, set];
  if (type !== 'heard' || NOT_TALK.has(d.act)) return null;
  const text = d.mine ?? d.text;
  return !text || text === OWN ? [at, 'held', null, lift, set] : [at, 'me', redact(text), lift, set, d.act];
}

/**
 * @param {object} w one of BuddyLog's workouts @param {number} at when its first set began: the row's own time
 * @param {object} [had] the row's `said` so far: its marks keep what became of them
 */
export function saidOf(w, at, had) {
  const from = at - w.at;
  const lines = w.lines.map((l, i) => ({ l, i })).filter(({ l }) => TURN[l[1]] !== undefined)
    .sort((a, b) => a.l[0] - b.l[0] || TURN[a.l[1]] - TURN[b.l[1]] || a.i - b.i).map(({ l }) => lineOf(l, from)).filter(Boolean);
  const known = new Map((had?.marks ?? []).map((m) => [m.id, m]));
  for (const f of w.feedback) {
    const id = `m${f.id}`;
    known.set(id, { id, at: f.ms - from, lift: f.lift ?? null, set: f.set ?? null, build: w.build, kind: f.kind ?? 'idea', ...known.get(id) });
  }
  const goes = new Map((had?.sorted ? had.lines : []).filter((l) => l[6]).map((l) => [String(l.slice(0, 3)), l[6]]));
  const pain = newer(had?.pain, w.pain);
  const looked = had?.sorted && had.lines.length === lines.length; // the coach may have gone on listening since: then it is read again
  return { v: 1, build: w.build, whole: 1, ...(w.words && { words: 1 }), lines: looked ? lines.map((l) => (goes.has(String(l.slice(0, 3))) ? [...l.slice(0, 5), l[5] ?? null, goes.get(String(l.slice(0, 3)))] : l)) : lines, marks: [...known.values()].sort((a, b) => a.at - b.at), ...(looked && { sorted: 1 }), ...(pain && { pain }) };
}

/** The longest anybody talks to the coach before the first set, or after the last one. */
const LATE = 60 * 60_000;
/** Is this the log of that workout? It begins at the tap on Start, before the first set. @param {object} w @param {{at: number, end?: number, name?: string}} row */
export const isOf = (w, row) => (w.row ? w.row === row.at : w.name === row.name && w.at <= row.at && row.at - w.at < LATE && row.at <= w.at + (w.lines.at(-1)?.[0] ?? 0));

const plain = (said) => JSON.stringify(said && Object.entries(said).sort(([a], [b]) => (a < b ? -1 : 1)));
/** What each workout's row should hold now, where that differs from what it does. @param {object[]} workouts BuddyLog's @param {object[]} rows @returns {{id: number, said: object}[]} */
export function toFile(workouts, rows) {
  return rows.flatMap((row) => {
    const w = !row.discarded && !row.said?.off && workouts.find((x) => isOf(x, row));
    const said = w && saidOf(w, row.at, row.said);
    return !said || !said.lines.length || plain(said) === plain(row.said) ? [] : [{ id: row.id, said }];
  });
}
