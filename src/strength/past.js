/**
 * One finished workout read back like a meeting: its notes, counted from what was done, and what was said, by lift and set (ADR 0109).
 * Pure: a saved row in, words out. The notes are never saved, so there is nothing of them to lose, and workouts from before have them too.
 */
import { EXERCISES } from './library.js';
import { weightText, clock } from './words.js';
import { dayLabel } from '../format.js';

const named = (ex) => EXERCISES[ex]?.name ?? null;
/** What a command asked for, on a device that doesn't have the words (src/home/said.js SAFE_ACTS). */
const ASKED = { ready: 'You said you were ready', done: 'You said the set was done', number: 'You gave a number', log: 'You gave your reps', more: 'You asked for more rest', skip: 'You skipped the rest', weight: 'You changed the weight', used: 'You said which weight you used', heavier: 'You asked for heavier', lighter: 'You asked for lighter', same: 'You kept the weight', repeat: 'You asked to hear it again', show: 'You asked to see the lift' };
export const HELD = { here: 'Something was said. Its words weren’t kept.', away: 'Something was said. Its words are on the device you lifted with.' };
const KIND = { idea: 'An idea for the app', problem: 'A problem in the app', liked: 'Something you liked' };

/** "10, 10 and 9 reps" */
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : String(list[0]));

/** What was done, a line a lift, in the order they were done. Working sets only. @returns {{name: string, text: string}[]} */
function doneLines(row) {
  const by = new Map();
  for (const s of row.log ?? []) if (s.kind === 'work' && named(s.ex)) by.set(s.ex, [...(by.get(s.ex) ?? []), s]);
  return [...by].map(([ex, sets]) => {
    const load = EXERCISES[ex].load;
    const parts = []; // a new weight in the middle starts a new part
    for (const s of sets) {
      if (parts.at(-1)?.weight === s.weight) parts.at(-1).reps.push(s.reps);
      else parts.push({ weight: s.weight, reps: [s.reps] });
    }
    return { name: named(ex), text: parts.map((p) => `${weightText({ load, weight: p.weight })}, ${and(p.reps)} reps`).join('; then ') };
  });
}

/** Lifts that start heavier next time. */
function upLines(row) {
  return Object.entries(row.weights ?? {}).flatMap(([ex, v]) => {
    const did = (row.log ?? []).filter((s) => s.ex === ex && s.kind === 'work');
    return named(ex) && did.length && ['band', 'body'].indexOf(EXERCISES[ex].load) < 0 && v?.weight > Math.max(...did.map((s) => s.weight)) ? [{ name: named(ex), text: weightText({ load: EXERCISES[ex].load, weight: v.weight }) }] : [];
  });
}

/** "3:05" into the workout; before the first set there is no time to give. */
const when = (ms) => (ms < 0 ? '' : clock(Math.round(ms / 1000)));

/** One line as it is shown, or null. */
function shown([ms, who, what, , , act], whole) {
  const at = when(ms);
  if (who === 'coach') return { at, who: 'Coach', text: what, tone: 'coach' };
  if (who === 'me' && whole) return { at, who: 'You', text: what, tone: 'me' };
  if (who === 'me') return ASKED[act] ? { at, who: '', text: ASKED[act], tone: 'act' } : null;
  return who === 'held' ? { at, who: '', text: whole ? HELD.here : HELD.away, tone: 'held' } : null;
}

const headOf = (lift, set, ms) => (named(lift) ? `${named(lift)}${set ? `, set ${set}` : ', resting'}` : ms < 0 ? 'Before the first set' : 'After the last set');

/**
 * What was said, under the lift and set it was said at. An idea that became an issue stands there as its link, in place of its words; the words
 * are one tap further, on the device that has them.
 */
function talk(said) {
  const groups = [];
  const marks = (said.marks ?? []).toSorted((a, b) => a.at - b.at);
  let m = 0, open = null;
  const put = (lift, set, ms, item) => {
    const head = headOf(lift, set, ms);
    if (groups.at(-1)?.head !== head) groups.push({ head, items: [] });
    groups.at(-1).items.push(item);
  };
  const mark = (x) => put(x.lift, x.set, x.at, (open = { at: when(x.at), who: '', text: KIND[x.kind] ?? KIND.idea, tone: 'mark', issue: x.issue ?? null, words: [] }));
  for (const l of said.lines ?? []) {
    const [ms, who, what, lift, set, act] = l;
    while (m < marks.length && marks[m].at <= ms) mark(marks[m++]);
    if (who === 'me' && act === 'feedback' && open) { open.words.push(what); continue; }
    if (who === 'set') continue;
    const item = shown(l, said.whole);
    if (item) put(lift, set, ms, item);
  }
  while (m < marks.length) mark(marks[m++]);
  return groups;
}

/** @param {object} row a saved lift */
export function pastView(row) {
  const { said } = row;
  const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const lines = said?.lines ?? [];
  const marks = said?.marks ?? [];
  const ideas = marks.length;
  const of = (kind, say) => { const n = marks.filter((m) => m.kind === kind).length; return n ? [say(n)] : []; };
  return {
    id: row.id, title: row.name ?? 'Workout', day: dayLabel(row.at, undefined, { weekday: true }),
    sub: [row.setsDone ? `${row.setsPlanned && row.setsPlanned !== row.setsDone ? `${row.setsDone} of ${row.setsPlanned}` : row.setsDone} sets` : '', row.minutes ? `${row.minutes} min` : ''].filter(Boolean).join(', '),
    did: doneLines(row), up: upLines(row), ideas: [...of('idea', (n) => count(n, 'idea')), ...of('problem', (n) => count(n, 'problem')), ...of('liked', (n) => `${n} liked`)].join(', '),
    said: said?.off ? 'You deleted what was said.' : !lines.length && !ideas ? 'Nothing was kept of what was said.' : said.whole ? 'Every word, on this device only.' : 'The words are on the device you lifted with. Here is when, and what you asked for.',
    talk: said && !said.off ? talk(said) : [], canDelete: Boolean(said && !said.off && (lines.length || ideas)),
  };
}

/** The finished workouts, newest first. @param {object[]} rows */
export const pastList = (rows) => rows.filter((r) => !r.discarded && r.at).toSorted((a, b) => b.at - a.at);
