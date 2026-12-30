/**
 * Right beside wrong on a lift's how-to page (picked Dec 29): the same rep filmed twice,
 * and the one line that shows what differs, white on both while they are the same, red and dashed on the wrong one once he folds into the mistake. The line is worked out from his own body in every picture, never drawn by eye:
 * when a clip is made again, so is its line. Which line, and how far is still good, come from the lift's technique sheet (`measure`); a lift gets its pair by one entry here.
 *
 *   await pairOf(id, body) -> { sec, start, box, fold: [0..100, ..], right: [[line, ..], ..], wrong, slices: { right: [[slice, ..], ..], wrong } }      line: [x, y, x, y, ..] in thousandths of the whole picture, SAMPLES times a rep
 *     start the second of the rep the film begins at: the far end, where the two differ most. Every time here counts from there
 *     box   where he is through both reps, [left, top, right, bottom], close on the part that differs: two of them stand next to each other on a phone held upright
 *     slices where good form is a range (elbows on a press): the range itself, [tip, edge, middle, edge, 0..100: is his line in it, as the picture shows the two]. Picked over a bare line, Dec 29
 *     check  what the drawing and its test both go by: { good: [least, most], at: when in the rep, as on the sheet, way: [0..1, ..], right: [[degrees, ..], ..], wrong }
 *     fold   how far the wrong one is into the mistake: until then the two are the same, line and all
 */
import * as T from '../../../src/lifter3d/vendor/three.js';
import { add, sub, mul, unit, clamp, smooth, between, rad, square, lerp } from '../../../src/lifter3d/maths.js';
import { liftFor } from '../../../src/lifter3d/lift.js';
import { loadLifts } from '../../../src/lifter3d/lifts/index.js';
import { perform } from '../../../src/lifter3d/lifts/move.js';
import { skinOf } from '../../../src/lifter3d/lifts/skin.js';
import { onLegPiece } from '../../../src/lifter3d/leg-lifts.js';
import { dialCup } from '../../../src/lifter3d/dial-cup.js';
import { warp, parts } from '../../../src/lifter3d/live.js';
import { moveFor } from '../../../src/strength/technique.js';
import { SHEETS } from '../../../src/strength/technique-sheets/index.js';
import { repPhase } from '../../../src/strength/card.js';
import { momentOf } from '../../../src/strength/tips.js';
import { momentsOf } from './scenes.js';
import { camerasOf } from './frame.js';

/** How often a rep's line is written down; the page draws the way between two. */
export const SAMPLES = 40;
const SIDES = ['L', 'R'], HEAD = ['crown', 'head', 'neck'], ARMS = ['shoulder', 'elbow', 'wrist'], TRUNK = ['hips', 'hip'];

/** How far he is into the mistake at a second of the rep, 0..1: he starts exactly as the right one does, folds into it on this part of the way out, and comes out of it on the way back. */
const FOLDS = [0.35, 0.7];
export const foldAt = (move, sec) => smooth(...FOLDS, repPhase(move.tempo, sec, move.starts));

/** Down the middle of his back, on the skin: from the low back to the back of his head, by height on him as he stands (metres). */
const UP_HIS_BACK = [1.0, 1.1, 1.2, 1.3, 1.4, 1.48, 1.62];
function spineOf(body) {
  const { pos, info } = body, ids = UP_HIS_BACK.map((h) => { let best = -1; for (let i = 0; i < info.points; i++) if (Math.abs(pos[i * 3]) < 0.03 && Math.abs(pos[i * 3 + 1] - h) < 0.025 && (best < 0 || pos[i * 3 + 2] < pos[best * 3 + 2])) best = i; return best; });
  const at = new Map(ids.map((i, n) => [`${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`, n])), key = (x, y, z) => at.get(`${x},${y},${z}`), order = [], skin = skinOf(body, /./, { every: 1, keep: (x, y, z) => { const n = key(x, y, z); if (n == null || order.includes(n)) return false; order.push(n); return true; } });
  return (s) => { const got = skin.at(s); return ids.map((_, n) => got[order.indexOf(n)]); };
}
const EDGE = 1; // degrees of the picture inside its edge at which a slice is all lit; at the edge itself it is still pale
const OFF = 0.022; // the line stands this far off his skin, metres: seen, and still his
/** Off his skin, away from the middle of him. */
const lifted = (pts, s) => pts.map((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], along = unit(sub(b, a)), mid = add(s.joints.hips, mul(sub(s.joints.neck, s.joints.hips), 0.5)), out = sub(p, mid), away = sub(out, mul(along, out[0] * along[0] + out[1] * along[1] + out[2] * along[2])); return add(p, mul(unit(away), OFF)); });
/** The straight line that rests on his back as a stick would: from end to end, moved out until nothing of him is over it. */
function stick(pts, s) {
  const [a, b] = [pts[0], pts.at(-1)], along = unit(sub(b, a)), mid = add(s.joints.hips, mul(sub(s.joints.neck, s.joints.hips), 0.5)), out0 = sub(a, mid), out = unit(sub(out0, mul(along, out0[0] * along[0] + out0[1] * along[1] + out0[2] * along[2])));
  const over = Math.max(0, ...pts.map((p) => { const v = sub(p, a); return v[0] * out[0] + v[1] * out[1] + v[2] * out[2]; })) + OFF; return [a, b].map((p) => add(p, mul(out, over)));
}

/** Where his elbow may be on the way down: from the shoulder, so many degrees out from his ribs, as far as his upper arm and a little more. */
function elbowSlice(s, [least, most]) {
  return SIDES.map((d) => { const { shoulder, elbow } = s.joints[d], ribs = unit(sub(s.joints.hips, s.joints.neck)), out = unit(square(sub(shoulder, s.joints.neck), ribs)), arm = sub(elbow, shoulder), long = Math.hypot(...arm) * 1.5;
    const at = (deg) => { const a = rad(deg); return add(shoulder, mul(add(mul(ribs, Math.cos(a)), mul(out, Math.sin(a))), long)); }; return [shoulder, at(least), at((least + most) / 2), at(most)]; });
}
/** Where his upper arm may be on a raise: from the shoulder, so many degrees up from his ribs, in the plane the arm itself goes up in. */
function raiseSlice(s, [least, most]) {
  return SIDES.map((d) => { const { shoulder, elbow } = s.joints[d], ribs = unit(sub(s.joints.hips, s.joints.neck)), out = unit(square(sub(elbow, shoulder), ribs)), long = Math.hypot(...sub(elbow, shoulder)) * 1.5;
    const at = (deg) => { const a = rad(deg); return add(shoulder, mul(add(mul(ribs, Math.cos(a)), mul(out, Math.sin(a))), long)); }; return [shoulder, at(least), at((least + most) / 2), at(most)]; });
}
/** What must stay where it was when the rep began (a trunk, an upper arm): that line of his, and so many degrees to both sides of it, as seen from his side. from, to: its two ends in a pose; past: how much longer than it. */
const stillSlice = (from, to, past) => (s, [, most], first) => {
  const [x, y] = sub(to(first), from(first)), long = Math.hypot(x, y) * past, way = Math.atan2(y, x), tip = from(s), at = (off) => add(tip, [Math.cos(way + rad(off)) * long, Math.sin(way + rad(off)) * long, 0]);
  return [[tip, at(-most), at(0), at(most)]];
};
/** Where his hips may be: from the knee that lies on the pad, his thigh so many degrees over level or under it. */
function seatSlice(s, [least, most]) {
  const { hip, knee } = s.joints.R, thigh = sub(hip, knee), flat = unit([thigh[0], 0, thigh[2]]), long = Math.hypot(...thigh) * 1.25;
  const at = (over) => add(knee, mul(add(mul(flat, Math.cos(rad(over))), [0, Math.sin(rad(over)), 0]), long)); return [[knee, at(least), at((least + most) / 2), at(most)]];
}

/** Is a line inside its slice as the picture shows them, 0..1? It goes by the picture and not by the angle in the room: seen flat the two part, and the slice would light up under a line that is still outside. dots: [x, y] of the slice's tip, edge, middle, edge; line: its two ends, one of them at the tip. */
export function litBy([tip, a, m, b], line) {
  const far = (p) => Math.hypot(p[0] - tip[0], p[1] - tip[1]), end = far(line[0]) > far(line.at(-1)) ? line[0] : line.at(-1), way = (p) => Math.atan2(p[1] - tip[1], p[0] - tip[0]);
  const off = (p) => { const d = ((way(p) - way(m)) * 180) / Math.PI; return ((d + 540) % 360) - 180; }, [lo, hi] = [off(a), off(b)].sort((x, y) => x - y), at = off(end); return smooth(0, EDGE, Math.min(at - lo, hi - at));
}

/** How far each part a line stands for is from where it should be, by the sheet's own measure, degrees: what the test holds the right man to through the whole rep. first: his pose where the rep begins, for what must stay still. */
const armsOut = (s) => SIDES.map((d) => between(sub(s.joints[d].elbow, s.joints[d].shoulder), sub(s.joints.hips, s.joints.neck)));
const NEAR = 'L', upperArm = (s) => sub(s.joints[NEAR].elbow, s.joints[NEAR].shoulder), trunk = (s) => sub(s.joints.neck, s.joints.hips); // NEAR: the arm on this side of him on a lift that is seen from his side
const armMoved = (s, own, body, first) => [between(upperArm(s), upperArm(first))], trunkMoved = (s, own, body, first) => [between(trunk(s), trunk(first))];
const thighUp = (s) => { const thigh = sub(s.joints.R.hip, s.joints.R.knee); return [Math.sign(thigh[1]) * between(thigh, [thigh[0], 0, thigh[2]])]; };
const backBent = (s, own, body) => { const [a, b] = ['spine01', 'spine05'].map((n) => s.bones[body.info.bones.findIndex((x) => x.name === n)].q); return [(2 * Math.acos(Math.min(1, Math.abs(a.reduce((sum, v, k) => sum + v * b[k], 0)))) * 180) / Math.PI]; };

/** lines(solved, fold: null for the right one, body's own things) -> lines in the room; keeps: the joints that have to be in the picture ('R.elbow': that side's alone); room: past them, metres; measure: the check on its technique sheet, and is: that measure of him, one number for each line; slice: where good form is a range, the range drawn: [[tip, edge, middle, edge], ..], one for each line; says: the mistake in words, wherever the page names it (part-film.js) */
export const PAIRS = {
  rdl: { measure: 'backBend', is: backBent, says: 'Rounding your back', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12, make: spineOf, lines: (s, fold, spine) => { const p = spine(s), [a, b] = stick(p, s); return [fold == null ? [a, b] : lifted(p, s).map((q, i) => lerp(lerp(a, b, i / (p.length - 1)), q, fold))]; } },
  'db-bench': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows too wide', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'close-press': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows flaring out', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'hammer-curl': { seat: { round: -12, up: 4 }, measure: 'armSway', is: armMoved, says: 'Elbows drifting', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12, slice: stillSlice((s) => s.joints[NEAR].shoulder, (s) => s.joints[NEAR].elbow, 1.5), lines: (s) => [[s.joints[NEAR].shoulder, s.joints[NEAR].elbow]] },
  'lateral-raise': { measure: 'armToTorso', is: armsOut, says: 'Lifting too high', keeps: [...HEAD, 'shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.15, slice: raiseSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  row: { seat: { round: 8, up: 8 }, measure: 'torsoSway', is: trunkMoved, says: 'Chest swinging up', keeps: [...HEAD, 'shoulder', ...TRUNK, 'R.elbow'], room: 0.12, slice: stillSlice((s) => s.joints.hips, (s) => s.joints.neck, 1.3), lines: (s) => [[s.joints.hips, s.joints.neck]] },
  'leg-extension': { measure: 'thighOverLevel', is: thighUp, says: 'Hips lifting', keeps: [...HEAD, 'shoulder', ...TRUNK, 'knee'], room: 0.1, slice: seatSlice, lines: (s) => [[s.joints.R.hip, s.joints.R.knee]] },
};

/** His pose at a second of the lift's own rep, right (out 0) or with the mistake (1), as the film has it (lift.js liftFor). */
async function repOf(id, body) {
  if (id === 'db-bench') { const none = () => {}, l = await liftFor(id, body, { set: none, words: none, lifter: { work: none, tense: none } }, 'dial', { even: true }); return { starts: l.starts, beat: l.beat, solved: l.solved }; }
  const own = onLegPiece((await loadLifts([id]))[id]), lift = dialCup(own.beat?.half ? { ...own, beat: { ...own.beat, half: null } } : own), show = perform(lift, body);
  return { starts: lift.starts ?? 'top', beat: show.clock.beat, solved: (t, out) => show.at(t % show.total, out).solved };
}
/** Where a pair is filmed from: the lift's own side, or where its line shows what differs (seat): how far the elbows go out on a press shows from above alone, and an elbow or a chest that swings from his side. */
export const seatOf = (id, m) => (PAIRS[id]?.seat ? { ...m, view: PAIRS[id].seat } : m);
/** @param {string} id a lift in PAIRS */
export async function pairOf(id, body) {
  const { keeps, room, lines, make, measure, is, slice } = PAIRS[id], all = await momentsOf(id, body), cam = camerasOf(id, all)(seatOf(id, all.start)), rep = await repOf(id, body), move = moveFor(id), tempo = { ...move.tempo, hold: 0.5 }, own = make?.(body), first = rep.solved(0, 0);
  const eye = new T.PerspectiveCamera(cam.fov, 1, 0.05, 40); eye.position.set(...cam.from); eye.lookAt(...cam.to); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
  const on = (p) => { const v = new T.Vector3(...p).project(eye); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, sec = tempo.down + tempo.up + 2 * tempo.hold, start = momentOf(move, { at: 'far', say: '' }), app = parts(rep.starts, { ...tempo, turn: tempo.hold, top: tempo.hold }), mine = parts(rep.starts, rep.beat);
  const wide = (p) => { const a = on(p), b = on(add(p, mul(new T.Vector3(1, 0, 0).applyQuaternion(eye.quaternion).toArray(), room))); return Math.abs(b[0] - a[0]); }, box = [1, 1, 0, 0], two = (v) => Math.round(clamp(v) * 1000) / 1000, out = { right: [], wrong: [] }, on1000 = (pts) => pts.flatMap((p) => on(p).map((v) => Math.round(v * 1000)));
  const sheet = SHEETS[id].checks.find((c) => c.measure === measure && c.max != null && c.aim != null), good = [sheet.min ?? -Infinity, sheet.max], check = { good, at: sheet.at, way: [], right: [], wrong: [] }, slices = slice && { right: [], wrong: [] };
  for (const name of ['right', 'wrong']) for (let i = 0; i < SAMPLES; i++) {
    const at = start + (i / SAMPLES) * sec, fold = name === 'wrong' ? foldAt(move, at) : null, s = rep.solved(warp(at, app, mine), fold ?? 0);
    const drawn = lines(s, fold, own); out[name].push(drawn.map(on1000));
    const now = is(s, own, body, first); check[name].push(now); if (name === 'right') check.way.push(repPhase(move.tempo, at, move.starts));
    if (slice) slices[name].push(slice(s, good, first).map((of, a) => [...on1000(of), Math.round(100 * (1 - (fold ?? 0)) * litBy(of.map(on), drawn[a].map(on)))])); // last: is he in it, 0..100; on his way into the mistake he may pass through it, and that is not right yet
    for (const p of keeps.flatMap((n) => (n[1] === '.' ? [s.joints[n[0]][n.slice(2)]] : Array.isArray(s.joints[n]) ? [s.joints[n]] : SIDES.map((d) => s.joints[d][n])))) { const [x, y] = on(p), r = wide(p); box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); }
  }
  return { sec, start, check, box: box.map(two), fold: Array.from({ length: SAMPLES }, (_, i) => Math.round(100 * foldAt(move, start + (i / SAMPLES) * sec))), ...out, ...(slices && { slices }) };
}
