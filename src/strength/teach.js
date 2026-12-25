/**
 * How much a lift is taught, and with what (ADR 0076). Two to four stills at the points that decide the lift, a guideline of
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

const DAY_MS = 86400000;

/** Different days with this lift before it is learning, then known. Our own numbers. */
export const LEARNING = 3;
export const KNOWN = 6;
/** Away from it for longer than this, a level back. */
export const LONG_GAP_DAYS = 28;

/**
 * at: the card drawn (card.js); say: the guideline, on the still and out loud; on: the body part it is about, ringed.
 * more: something only this still needs (knees are seen from the front). One about safety comes before one about a better rep.
 */
const S = (at, say, on, more = null) => ({ at, say, on, more });
export const TEACH = {
  'bodyweight-squat': [S('start', 'Feet wide, arms out', ['foot']), S('bottom', 'Thighs level, heels down', ['heel']), S('up', 'Knees out over toes', [], () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: '' }))],
  'db-bench': [S('setup-2', 'Knees kick them up', ['knee']), S('start', 'Over shoulders, not your face', ['hands']), S('bottom', 'Down beside your chest', ['hands'])],
  row: [S('setup', 'Left knee, hand on bench', ['handsFar']), S('start', 'Arm long, back flat', ['hands'], 'extra'), S('top', 'Pull to your hip pocket', ['elbow'])],
  'incline-press': [S('setup-2', 'Knees kick them up', ['knee']), S('start', 'Over shoulders, not your face', ['hands']), S('bottom', 'Down beside upper chest', ['hands'])],
  curl: [S('setup', 'Bend knees to lift them', ['knee']), S('start', 'Palms forward, arms straight', ['hands']), S('top', 'Elbows stay at your sides', ['elbow'])],
};
/** A lift's stills, or null while it has none (its sheet of cards still stands). */
export const stillsOf = (ex) => TEACH[ex] ?? null;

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
  const all = stillsOf(ex)?.map((s) => s.say) ?? [];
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
  return { at, ring };
}
