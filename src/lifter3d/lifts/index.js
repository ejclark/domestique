/**
 * Every lift's motion for the 3D lifter, one file a lift, data only. The bench press borrows the scene's own (../poses.ts).
 *
 * One lift:
 *   id        as in src/strength/library.ts
 *   starts    'top' or 'bottom': where the rep starts; k is 0 there and 1 at the far end
 *   beat      seconds { down, turn, up, top, half? } (kit.ts liftClock); half: a second, shorter dip before the way up
 *   pose(k, { push, breath, body })   the rig's pose at k of the way; push 0..1 is how much he is lifting just now, breath 0..1 how full his chest is
 *   rest      optional: what holds him up besides his feet: [{ bones, keep, from, up, inside, slide, sunk }] (settleOn, move.ts)
 *   bench     { incline, seat } or null when there is no bench in the lift
 *   gear      what moves with him, see gear.ts
 *   kg        the weight in all, for balance; a made-up, light one
 *   muscles   what lights up (../muscles.ts); work(solved, k) 0..1: how hard, for the green
 *   lights    'L' or 'R' when only that side works and lights up
 *   still     what must not move: 'feet', 'hips', 'trunk', 'elbows'
 *   sideways  true when he leans to his near side (near: 'L' or 'R'), so the sheet's lean is read that way
 *   stands    true when only his feet hold him up (his balance is checked)
 *   turned    { by, at: [x, z] } when he works across the bench: write the pose facing -x, the whole of him is turned last (spin)
 *   wrong     optional: the common mistake in words; pose() then also gets wrong 0..1, how far into it he is
 *   camera    { side?, three?, front? } where a camera looks from, when the usual one hides something
 *   sourced, ours   what a source says and what is our own judgment, in short lines
 */
export const LIFTS        = {};
const FILES = [
  'band-curl', 'band-lateral-raise', 'band-pull-apart', 'band-row', 'bodyweight-squat', 'calf-raise', 'calf-raise-bw', 'chin-up', 'close-press', 'cs-row', 'curl', 'db-bench', 'db-hip-thrust', 'db-squat', 'dead-bug', 'ez-curl', 'ez-floor-press', 'ez-hip-thrust', 'ez-ohp', 'ez-rdl', 'ez-reverse-curl', 'ez-row', 'face-pull', 'floor-press', 'glute-bridge', 'goblet-squat', 'hammer-curl', 'incline-curl', 'incline-press', 'kickback', 'lateral-raise', 'lean-lateral-raise', 'leg-curl', 'leg-extension', 'ohp', 'preacher-curl', 'pull-up', 'push-up', 'rdl', 'rear-delt-fly', 'reverse-crunch', 'reverse-lunge', 'rfe-1half', 'rfe-split-squat', 'row', 'seated-ohp', 'skull-crusher', 'sl-rdl', 'split-squat', 'triceps',
];
/** Load every lift's file. */
export async function loadLifts(ids = FILES) { for (const id of ids) LIFTS[id] ??= (await import(`./${id}.js`)).default; return LIFTS; }
export { FILES };
