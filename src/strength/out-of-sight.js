/**
 * The lifts whose count is spoken, because the screen is out of sight: on the back the eyes are on the ceiling, face down they
 * are on the floor (critics, Dec 24). Everywhere else the count stays silent.
 *
 * Every rep, not only the last three: the count can't see anyone. Heard from the first rep, it is a pace to keep and a gap shows
 * by rep two. "Three more" after half a minute of quiet sounds sure and is off by as many reps as they have drifted.
 */
const BACK = ['db-bench', 'incline-press', 'floor-press', 'ez-floor-press', 'close-press', 'skull-crusher', 'glute-bridge', 'db-hip-thrust', 'ez-hip-thrust', 'dead-bug', 'reverse-crunch'];
const DOWN = ['push-up', 'cs-row', 'rear-delt-fly', 'row', 'ez-row', 'kickback'];
export const OUT_OF_SIGHT = new Set([...BACK, ...DOWN]);

/** Said once a workout, before the first of them. */
export const FOLLOW_LINE = 'Follow my count.';
/** The set is counted through and nobody has said done for this long: asked once (six seconds put the weight down). */
export const DONE_SEC = 12;

/**
 * What the count says out loud as it moves on, '' for nothing. The 3, 2, 1 before it are ticks.
 * @param {ReturnType<import('./count.js').RepCount['view']>} v @param {ReturnType<import('./count.js').RepCount['view']>|null} was the view before it
 * @param {string} ex @returns {string}
 */
export function countSay(v, was, ex) {
  if (!was || !OUT_OF_SIGHT.has(ex)) return '';
  if (v.state === 'switch' && was.state !== 'switch') return 'Other side.';
  if (v.state === 'follow' && was.state === 'lead') return 'Go.';
  return ['follow', 'finished'].includes(v.state) && v.n > was.n ? `${v.n}.` : '';
}
