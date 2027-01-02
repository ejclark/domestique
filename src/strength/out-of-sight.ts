/**
 * The lifts whose count is spoken, because the screen is out of sight: on the back the eyes are on the ceiling, face down they
 * are on the floor (critics, Dec 24). Everywhere else the count stays silent.
 *
 * Every rep, not only the last three: the count can't see anyone. Heard from the first rep, it is a pace to keep and a gap shows
 * by rep two. "Three more" after half a minute of quiet sounds sure and is off by as many reps as they have drifted.
 */
import { moveFor } from './technique.ts';
import { putsDown, DOWN_STEPS } from './put-down.ts';

const BACK = ['db-bench', 'incline-press', 'floor-press', 'ez-floor-press', 'close-press', 'skull-crusher', 'glute-bridge', 'db-hip-thrust', 'ez-hip-thrust', 'dead-bug', 'reverse-crunch'];
const DOWN = ['push-up', 'cs-row', 'rear-delt-fly', 'row', 'ez-row', 'kickback'];
/**
 * On the back with a weight to bring over them: with a voice they get under it and then say ready (Dec 30); by tap they press ready first, on their feet, and get down in the seconds it leaves. What says so, as those seconds
 * begin, with the knee kick it was taught with (kick-up.ts): told to stay standing, nobody lies down by themselves (critics, Dec 27 and 28). Never "back": that word takes the last thing back.
 */
export const GET_DOWN = {
  'db-bench': 'Sit, kick, lie down, weights up.', 'incline-press': 'Sit, kick, lie down, weights up.', 'close-press': 'Sit, kick, lie down, weights up.', 'skull-crusher': 'Sit, lie down, bar up.',
  'floor-press': 'Lie down, weights up.', 'ez-floor-press': 'Lie down, bar up.', 'db-hip-thrust': 'Sit down, weight on your hips.', 'ez-hip-thrust': 'Sit down, bar on your hips.',
};
export const GOES_UNDER = new Set(Object.keys(GET_DOWN));
export const UP_LINE = 'Stay standing.';
/** Where it hears them: "ready" is said from under the weights, and the count begins (session.ts READY_SEC). */
export const UNDER_LINE = 'Get in place, weights up.';
export const OUT_OF_SIGHT = new Set([...BACK, ...DOWN]);

/** Said once a workout, before the first of them. */
export const FOLLOW_LINE = 'Follow my count.';
/** Said before each later set of them: up to sixteen seconds go by while they lie down and get the weights up, and the screen that shows it is behind them. */
export const COUNT_IN_LINE = "I'll count you in.";
/** While the lift is still taught: the time to get under the weights is ours, not theirs, and one word gives ten seconds more (count.ts WAIT_SEC). */
export const LONGER_LINE = 'Say wait if you need longer.';
/** The set is counted through and nobody has said done for this long: asked once (six seconds put the weight down). */
export const DONE_SEC = 20;

/**
 * What the count says out loud as it moves on, '' for nothing. The 3, 2, 1 before it are ticks.
 * @param was the view before it
 * */
export function countSay(v: ReturnType<import('./count.ts').RepCount['view']>, was: ReturnType<import('./count.ts').RepCount['view']>|null, ex: string): string {
  if (!was || !OUT_OF_SIGHT.has(ex)) return '';
  if (v.state === 'follow' && was.state === 'lead') return 'Go.';
  return ['follow', 'finished'].includes(v.state) && v.n > was.n ? `${v.n}.` : '';
}

/**
 * What the coach says when a side or a set is counted through, after the last number and never lost under it (buddy.ts after):
 * how the weights come down, a line a step, or which arm is next. [] for nothing.
 * @param was the view before it */
export function sayAfter(v: {state: string; n?: number}, was: {state: string; n?: number}|null, { ex }: {ex: string}): string[] {
  if (!was || v.state === was.state) return [];
  if (v.state === 'finished' && putsDown(ex)) return DOWN_STEPS.map((x) => `${x}.`);
  if (v.state !== 'switch') return []; // said for every lift with two sides: with five seconds to change, nobody should have to look for it
  const side = moveFor(ex)?.sides?.[1]; // two words: the 3, 2, 1 is right behind them (count.ts switchSec)
  return [side ? `${side[0].toUpperCase()}${side.slice(1)}.` : 'Other side.'];
}
