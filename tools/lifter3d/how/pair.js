/**
 * Right beside wrong on a lift's how-to page (picked Dec 29): the same rep filmed twice,
 * and the one line that shows what differs, white on both while they are the same, red and dashed on the wrong one once he folds into the mistake. The line is worked out from his own body in every picture, never drawn by eye:
 * when a clip is made again, so is its line. Which line, and how far is still good, come from the lift's technique sheet (`measure`); a lift gets its pair by one entry in pair-lines.js.
 *
 *   await pairOf(id, body) -> { sec, start, box, fold: [0..100, ..], right: [[line, ..], ..], wrong, slices: { right: [[slice, ..], ..], wrong } }      line: [x, y, x, y, ..] in thousandths of the whole picture, SAMPLES times a rep
 *     start the second of the rep the film begins at: the far end, where the two differ most. Every time here counts from there
 *     box   where he is through both reps, [left, top, right, bottom], close on the part that differs: two of them stand next to each other on a phone held upright
 *     slices where good form is a range (elbows on a press): the range itself, [tip, edge, middle, edge, 0..100: is his line in it, as the picture shows the two]. Picked over a bare line, Dec 29
 *     check  what the drawing and its test both go by: { good: [least, most], at: when in the rep, as on the sheet, way: [0..1, ..], right: [[degrees, ..], ..], wrong }
 *     fold   how far the wrong one is into the mistake: until then the two are the same, line and all
 */
import * as T from '../../../src/lifter3d/vendor/three.js';
import { add, mul, clamp, smooth } from '../../../src/lifter3d/maths.js';
import { liftFor } from '../../../src/lifter3d/lift.js';
import { LIFTS, loadLifts } from '../../../src/lifter3d/lifts/index.js';
import { perform } from '../../../src/lifter3d/lifts/move.js';
import { onLegPiece } from '../../../src/lifter3d/leg-lifts.js';
import { dialCup } from '../../../src/lifter3d/dial-cup.js';
import { warp, parts } from '../../../src/lifter3d/live.js';
import { moveFor } from '../../../src/strength/technique.js';
import { SHEETS } from '../../../src/strength/technique-sheets/index.js';
import { repPhase } from '../../../src/strength/card.js';
import { momentOf } from '../../../src/strength/tips.js';
import { CHECKS } from './pair-checks.js';
import { momentsOf } from './scenes.js';
import { camerasOf } from './frame.js';
import { PAIRS, rulerReady } from './pair-lines.js';

/** How often a rep's line is written down; the page draws the way between two. */
export const SAMPLES = 40;
const SIDES = ['L', 'R'];
export { PAIRS };

/** How far he is into the mistake at a second of the rep, 0..1: he starts exactly as the right one does, folds into it on this part of the way out, and comes out of it on the way back. */
export const FOLDS = [0.35, 0.7];
export const foldAt = (move, sec) => smooth(...FOLDS, repPhase(move.tempo, sec, move.starts));

const EDGE = 1; // degrees of the picture inside its edge at which a slice is all lit; at the edge itself it is still pale
/** Is a line inside its slice as the picture shows them, 0..1? It goes by the picture and not by the angle in the room: seen flat the two part, and the slice would light up under a line that is still outside. dots: [x, y] of the slice's tip, edge, middle, edge; line: its two ends, one of them at the tip. */
function litIn([tip, a, m, b], line) {
  const far = (p) => Math.hypot(p[0] - tip[0], p[1] - tip[1]), end = far(line[0]) > far(line.at(-1)) ? line[0] : line.at(-1), way = (p) => Math.atan2(p[1] - tip[1], p[0] - tip[0]);
  const off = (p) => { const d = ((way(p) - way(m)) * 180) / Math.PI; return ((d + 540) % 360) - 180; }, [lo, hi] = [off(a), off(b)].sort((x, y) => x - y), at = off(end); return smooth(0, EDGE, Math.min(at - lo, hi - at));
}

/** His pose at a second of the lift's own rep, right (out 0) or with the mistake (1), as the film has it (lift.js liftFor). */
async function repOf(id, body) {
  if (id === 'db-bench') { const none = () => {}, l = await liftFor(id, body, { set: none, words: none, lifter: { work: none, tense: none } }, 'dial', { even: true }); return { lift: LIFTS[id], starts: l.starts, beat: l.beat, solved: l.solved }; }
  const own = onLegPiece((await loadLifts([id]))[id]), lift = dialCup(own.beat?.half ? { ...own, beat: { ...own.beat, half: null } } : own), show = perform(lift, body);
  return { lift, starts: lift.starts ?? 'top', beat: show.clock.beat, solved: (t, out) => show.at(t % show.total, out).solved };
}
/** Where a pair is filmed from: the lift's own side, or where its line shows what differs (seat): how far the elbows go out on a press shows from above alone, and an elbow or a chest that swings from his side. */
export const seatOf = (id, m) => (PAIRS[id]?.seat ? { ...m, view: PAIRS[id].seat } : m);
/** @param {string} id a lift in PAIRS */
export async function pairOf(id, body) {
  await rulerReady();
  const { keeps, room, lines, make, measure, is, slice } = PAIRS[id], all = await momentsOf(id, body), cam = camerasOf(id, all)(seatOf(id, all.start)), rep = await repOf(id, body), move = moveFor(id), tempo = { ...move.tempo, hold: 0.5 }, own = make?.(body), first = rep.solved(0, 0);
  const eye = new T.PerspectiveCamera(cam.fov, 1, 0.05, 40); eye.position.set(...cam.from); eye.lookAt(...cam.to); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
  const on = (p) => { const v = new T.Vector3(...p).project(eye); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, sec = tempo.down + tempo.up + 2 * tempo.hold, start = momentOf(move, { at: 'far', say: '' }), app = parts(rep.starts, { ...tempo, turn: tempo.hold, top: tempo.hold }), mine = parts(rep.starts, rep.beat);
  const wide = (p) => { const a = on(p), b = on(add(p, mul(new T.Vector3(1, 0, 0).applyQuaternion(eye.quaternion).toArray(), room))); return Math.abs(b[0] - a[0]); }, box = [1, 1, 0, 0], two = (v) => Math.round(clamp(v) * 1000) / 1000, out = { right: [], wrong: [] }, on1000 = (pts) => pts.flatMap((p) => on(p).map((v) => Math.round(v * 1000)));
  const sheet = (SHEETS[id]?.checks ?? [CHECKS[id]]).filter((c) => c.measure === measure && c.max != null && typeof c.at !== 'string').sort((x, y) => (y.aim != null) - (x.aim != null))[0], good = [sheet.min ?? -Infinity, sheet.max], check = { good, at: sheet.at, way: [], right: [], wrong: [] }, slices = slice && { right: [], wrong: [] };
  for (const name of ['right', 'wrong']) for (let i = 0; i < SAMPLES; i++) {
    const at = start + (i / SAMPLES) * sec, fold = name === 'wrong' ? foldAt(move, at) : null, s = rep.solved(warp(at, app, mine), fold ?? 0);
    const drawn = lines(s, fold, own, rep.lift); out[name].push(drawn.map(on1000));
    const now = is(s, own, body, first, rep.lift); check[name].push(now); if (name === 'right') check.way.push(repPhase(move.tempo, at, move.starts));
    if (slice) slices[name].push(slice(s, good, first, rep.lift).map((of, a) => [...on1000(of), Math.round(100 * (1 - (fold ?? 0)) * litIn(of.map(on), drawn[a].map(on)))])); // last: is he in it, 0..100; on his way into the mistake he may pass through it, and that is not right yet
    for (const p of keeps.flatMap((n) => (n[1] === '.' ? [s.joints[n[0]][n.slice(2)]] : Array.isArray(s.joints[n]) ? [s.joints[n]] : SIDES.map((d) => s.joints[d][n])))) { const [x, y] = on(p), r = wide(p); box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); }
  }
  return { sec, start, check, box: box.map(two), fold: Array.from({ length: SAMPLES }, (_, i) => Math.round(100 * foldAt(move, start + (i / SAMPLES) * sec))), ...out, ...(slices && { slices }) };
}
