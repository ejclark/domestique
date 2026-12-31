/**
 * The rest between two sets, on one clock, from the last rep to the first (ADR 0136). Which moment has the screen, in order: the next weight, dials and breath,
 * a gentle move (its place is kept here, nothing is drawn for it yet), getting in, the count.
 */

/**
 * After a change of weight, or before a lift that has to be set up: 'hold' stands the clock at the end of the rest until they say or tap "ready"; 'count' counts them in
 * like any other rest. The report has what each cost them (restSums), so a real workout decides. This is the one place it is set.
 * @type {'hold'|'count'}
 */
export const AFTER_GEAR = 'hold';
/** "More time" gives this much, seconds, unless they say how much. */
export const MORE_SEC = 15;
/** Between two paired lifts another muscle works, so this rest is only as long as it takes: put one down, walk over, seconds. The getting in follows on the same clock. Our own number. */
export const OVER_SEC = 12;
/** While they talk the last beeps wait, and this long after the last word they may begin: seconds on the clock, three of them the beeps. */
export const TALK_SEC = 5;
/** Longer than this it isn't a talk but a television, ms. */
export const TALK_MAX_MS = 60000;

/** How much more, in what they said: "another minute", "30 more seconds", "more time". @param {string} [text] */
export const moreSec = (text = '') => (/\b(minute|min)\b/i.test(text) ? 60 : /\b(30|thirty)\b/i.test(text) ? 30 : MORE_SEC);

const middle = (list) => { const l = [...list].sort((a, b) => a - b); return l.length ? l[Math.floor((l.length - 1) / 2)] : null; };
/**
 * What the rests of a workout cost, for the report: how long past the planned rest the first rep came, where the clock stood for them and where they were counted in.
 * @param {{past: number, held: boolean, why?: string}[]} rests
 */
export function restSums(rests) {
  const of = (list) => ({ n: list.length, middle: middle(list.map((r) => r.past)), longest: list.length ? Math.max(...list.map((r) => r.past)) : null });
  return { afterGear: AFTER_GEAR, held: of(rests.filter((r) => r.held)), countedIn: of(rests.filter((r) => !r.held)), waits: rests.filter((r) => r.why === 'wait').length };
}
