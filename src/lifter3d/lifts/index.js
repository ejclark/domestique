/**
 * Every lift's motion for the 3D lifter, one file a lift, data only. The bench press is the scene's own (../poses.js).
 *
 * One lift:
 *   id        as in src/strength/library.js
 *   starts    'top' or 'bottom': where the rep starts; k is 0 there and 1 at the far end
 *   beat      seconds { down, turn, up, top, half? } (kit.js liftClock); half: a second, shorter dip before the way up
 *   pose(k, { push, breath, body })   the rig's pose at k of the way; push 0..1 is how much he is lifting just now, breath 0..1 how full his chest is
 *   rest      optional: what holds him up besides his feet: [{ bones, keep, from, up, inside, slide, sunk }] (settleOn, move.js)
 *   bench     { incline, seat } or null when there is no bench in the lift
 *   gear      what moves with him, see gear.js
 *   kg        the weight in all, for balance; a made-up, light one
 *   muscles   what lights up (gear.js MORE_MUSCLES); work(solved, k) 0..1: how hard, for the green
 *   lights    'L' or 'R' when only that side works and lights up
 *   still     what must not move: 'feet', 'hips', 'trunk', 'elbows'
 *   stands    true when only his feet hold him up (his balance is checked)
 *   lights    'L' or 'R' when only that side's muscle lights up
 *   turned    { by, at: [x, z] } when he works across the bench: write the pose facing -x, the whole of him is turned last (spin)
 *   camera    { side?, three?, front? } where a camera looks from, when the usual one hides something
 *   sourced, ours   what a source says and what is our own judgment, in short lines
 */
export const LIFTS = {};
const FILES = ['curl'];
/** Load every lift's file. */
export async function loadLifts(ids = FILES) { for (const id of ids) LIFTS[id] ??= (await import(`./${id}.js`)).default; return LIFTS; }
export { FILES };
