/**
 * How much a lift is taught, and with what (ADR 0077). Two to four stills at the points that decide the lift, a guideline of
 * three to five words on each: shown side by side while the lift is set up, said by the coach in the same words, and marked on
 * the moving figure when it passes the same points. All of it leaves as the lift is learnt:
 *
 *   1 new       the stills, and the coach says them once
 *   2 learning  the figure, and one guideline: the next in turn
 *   3 known     weight, reps and pace; "How to do it" brings the stills back
 *
 * The level comes from the lifts already saved: up after a few sessions on different days, back one after a long gap, and at
 * once either way when they say so ("I know this one", "show me"). Everything else a lift's file says stays in its sheet.
 */
import { kneeInset } from './figure-legs.js';
import { farCard, repPhase } from './card.js';
import { figureAt } from './count.js';
import { teachingFor } from './teaching/index.js';

const DAY_MS = 86400000;

/** Different days with this lift before it is learning, then known. Our own numbers. */
export const LEARNING = 3;
export const KNOWN = 6;
/** Away from it for longer than this, a level back. */
export const LONG_GAP_DAYS = 28;

/**
 * What a still of a lift needs beside its words (the words are teaching/'s alone): the body part it is about, ringed (on), and
 * something only it shows (more; knees are seen from the front). By the picture it goes with; none is fine.
 */
const knees = () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: '' });
const PRESS = { 'setup-2': [['knee']], start: [['shoulder']], bottom: [['hands']], up: [['hands']] };
const MARKS = {
  'bodyweight-squat': { start: [['foot']], 0.5: [[], knees], up: [['heel']] },
  'db-bench': PRESS,
  'incline-press': PRESS,
  row: { setup: [['knee']], start: [['back'], 'extra'], top: [['elbow']], down: [['chest']] },
  curl: { start: [['hands']], top: [['hands']], down: [['elbow']] },
};
/**
 * A lift's stills, or null while it has none (its sheet of cards still stands). at: the picture drawn (card.js); say: the
 * guideline on it; aloud: the coach says it too (at most three of them).
 */
export function stillsOf(ex) {
  const stills = teachingFor(ex)?.stills;
  return stills?.map(({ picture, say, role }) => {
    const [on = [], more = null] = MARKS[ex]?.[picture] ?? [];
    return { at: picture, say, on, more, aloud: role !== null };
  }) ?? null;
}
/** The ones the coach also says. @returns {string[]|null} */
export const spokenOf = (ex) => stillsOf(ex)?.filter((s) => s.aloud).map((s) => s.say) ?? null;

/** Its days: when each session that did at least one set of it was, one a day, newest first. */
function daysOf(ex, sessions) {
  const days = new Map();
  for (const s of sessions) if (s.lifts?.some((l) => l.ex === ex && l.done > 0)) days.set(new Date(s.at).toDateString(), s.at);
  return [...days.values()].sort((a, b) => b - a);
}

/**
 * @param {string} ex @param {object[]} sessions as saved (store.js) @param {number} now
 * @param {{said?: 'known'|'help'|null}} [o] what they said about it today
 * @returns {{level: 1|2|3, turn: number}} turn: which guideline is next, at level 2
 */
export function teachLevel(ex, sessions, now, { said = null } = {}) {
  const days = daysOf(ex, sessions);
  let level = days.length < LEARNING ? 1 : days.length < KNOWN ? 2 : 3;
  if (days.length && now - days[0] > LONG_GAP_DAYS * DAY_MS) level = Math.max(1, level - 1);
  if (said === 'known') level = 3;
  if (said === 'help') level = 1;
  return { level, turn: days.length };
}

/** The guidelines to show and say while a lift is set up. @returns {string[]} */
export function guidelines(ex, { level, turn }) {
  const all = spokenOf(ex) ?? [];
  if (!all.length || level === 3) return [];
  return level === 1 ? all : [all[turn % all.length]];
}

/** Slow enough to look at: the way there and back this much longer, and this long a stop at each end, seconds. */
const SLOW = 1.6;
const STOP = 1.2;
/** At the ends of the rep the figure stands still, near enough. */
const END = 0.02;

/**
 * What the figure does for a count's view (count.js): slow and stopping at the ends while they watch, then in step with the
 * count; at each end, a ring round what that still is about. Nothing is ringed on a lift they know.
 * @param {object} move @param {ReturnType<import('./count.js').RepCount['view']>} v @param {{level: number}} o
 */
export function figureNow(move, v, { level }) {
  const watching = ['watch', 'switch'].includes(v.state) && level < 3;
  const tempo = watching ? { down: move.tempo.down * SLOW, up: move.tempo.up * SLOW } : move.tempo;
  const at = watching ? repPhase(tempo, v.at, move.starts, STOP) : figureAt(move, v);
  const card = at > 1 - END ? farCard(move) : at < END ? 'start' : null;
  const ring = level < 3 && v.moving && card ? stillsOf(move.id)?.find((s) => s.at === card)?.on ?? [] : [];
  return { at, ring, ...(!watching && v.moving && { sec: v.at }) }; // sec: in step with the plain loop, so a frame drawn once is played back (card.js)
}
