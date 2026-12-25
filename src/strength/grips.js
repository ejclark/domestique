/**
 * How the hands hold the weight on each lift, from the lift's own words
 * (its move file: "palms forward", "palms in", ...). The ink look draws the
 * hand from it (ink-hands.js) and the close-up before the set
 * (ink-closeups.js). The hands are named by where the palm is with the arm
 * hanging:
 *   up    palms forward (a curl: palms up as the arm bends)
 *   down  palms back (presses, hinges and rows with the knuckles in front)
 *   in    palms facing each other or your legs
 *   cup   both palms flat under the top end of one dumbbell
 *   flat  the hand flat on the floor, the pad or the hips
 *   open  nothing to hold
 * bar: the hand is on a bar, not a dumbbell; band: on a band's handle.
 */
const of = (grip, ids, more = {}) => Object.fromEntries(ids.map((id) => [id, { grip, ...more }]));

export const GRIPS = {
  ...of('up', ['curl', 'incline-curl']),
  ...of('up', ['ez-curl', 'preacher-curl'], { bar: true }),
  ...of('up', ['band-curl'], { band: true }),
  ...of('down', ['db-bench', 'floor-press', 'incline-press', 'ohp', 'seated-ohp', 'rdl']),
  ...of('down', ['ez-floor-press', 'ez-ohp', 'ez-rdl', 'ez-row', 'ez-reverse-curl', 'skull-crusher', 'ez-hip-thrust'], { bar: true }),
  ...of('down', ['band-pull-apart'], { band: true }),
  ...of('in', ['hammer-curl', 'row', 'cs-row', 'close-press', 'kickback', 'reverse-lunge', 'split-squat', 'rfe-split-squat', 'rfe-1half', 'sl-rdl', 'calf-raise', 'lateral-raise', 'lean-lateral-raise', 'rear-delt-fly']),
  ...of('in', ['band-row', 'band-lateral-raise', 'face-pull'], { band: true }),
  ...of('cup', ['goblet-squat', 'triceps']),
  ...of('flat', ['push-up', 'glute-bridge', 'leg-extension', 'leg-curl', 'calf-raise-bw', 'db-hip-thrust']),
  ...of('open', ['bodyweight-squat']),
};

/** A lift's grip: { grip, bar?, band? } (nothing known: an open hand). */
export const gripOf = (id) => GRIPS[id] ?? { grip: 'open' };
