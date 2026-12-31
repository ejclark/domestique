/**
 * Where to look in a lift's still picture, for a place where it has to read from across a room (finish/recap.js): how much closer, and
 * the middle of what matters, as parts of the square picture. What does the work and what is in the hands are in view; feet that only
 * stand, or a head above a calf raise, may fall outside. Set by eye on the pictures of tools/lifter3d/stills.mjs, all 48 side by side.
 */
const AT = {
  'band-curl': [1.25, 0.5, 0.31], 'band-lateral-raise': [1.05, 0.51, 0.35], 'band-pull-apart': [1, 0.5, 0.35], 'band-row': [1, 0.5, 0.39],
  'bodyweight-squat': [1.04, 0.48, 0.655], 'calf-raise-bw': [1, 0.5, 0.64], 'calf-raise': [1, 0.5, 0.64], 'close-press': [1, 0.5, 0.52], 'cs-row': [1, 0.5, 0.35],
  curl: [1.25, 0.52, 0.3], 'db-bench': [1.05, 0.5, 0.5], 'db-hip-thrust': [1, 0.5, 0.42], 'db-squat': [1.05, 0.5, 0.65], 'dead-bug': [1, 0.5, 0.48],
  'ez-curl': [1.25, 0.53, 0.32], 'ez-floor-press': [1, 0.5, 0.58], 'ez-hip-thrust': [1, 0.5, 0.48], 'ez-ohp': [1, 0.5, 0.34], 'ez-rdl': [1.05, 0.5, 0.65],
  'ez-reverse-curl': [1.25, 0.5, 0.32], 'ez-row': [1, 0.5, 0.36], 'face-pull': [1.05, 0.48, 0.35], 'floor-press': [1, 0.5, 0.55], 'glute-bridge': [1, 0.5, 0.47],
  'goblet-squat': [1.05, 0.5, 0.65], 'hammer-curl': [1.25, 0.5, 0.3], 'incline-curl': [1, 0.5, 0.36], 'incline-press': [1.05, 0.5, 0.5], kickback: [1, 0.5, 0.43],
  'lateral-raise': [1.05, 0.49, 0.34], 'lean-lateral-raise': [1, 0.5, 0.36], 'leg-curl': [1, 0.5, 0.41], 'leg-extension': [1, 0.5, 0.4], ohp: [1, 0.5, 0.34],
  'preacher-curl': [1.15, 0.56, 0.33], 'pull-up': [1, 0.5, 0.36], 'chin-up': [1, 0.5, 0.36], 'push-up': [1, 0.5, 0.6], rdl: [1.05, 0.52, 0.65], 'rear-delt-fly': [1, 0.5, 0.36], 'reverse-crunch': [1, 0.5, 0.46],
  'reverse-lunge': [1, 0.5, 0.59], 'rfe-1half': [1, 0.5, 0.59], 'rfe-split-squat': [1, 0.5, 0.59], row: [1, 0.5, 0.37], 'seated-ohp': [1, 0.5, 0.35],
  'skull-crusher': [1, 0.5, 0.57], 'sl-rdl': [1.05, 0.5, 0.65], 'split-squat': [1, 0.5, 0.56], triceps: [1, 0.5, 0.48],
};
/** @param {string} id @returns {[number, number, number]} closer, across, down; the whole width and its middle for a lift nobody has looked at */
export const focusOf = (id) => AT[id] ?? [1, 0.5, 0.5];
export const focused = Object.keys(AT);
/** The same as a style for the picture (lift-recap.css reads it). */
export const focusStyle = (id) => { const [z, x, y] = focusOf(id); return `--close: ${z}; --across: ${x}; --down: ${y}`; };
