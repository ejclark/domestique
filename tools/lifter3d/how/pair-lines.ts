/** Which line shows a lift's one mistake, where it is good, and how it is seen: a lift gets its right beside wrong (pair.ts) by one entry in PAIRS. Whether his wrong pose holds that mistake and nothing else: node tools/lifter3d/mistakes.mts. */
import { about, turn, add, sub, mul, dot, unit, between, rad, square, lerp } from '../../../src/lifter3d/maths.ts';
import { UNIT } from '../../../src/lifter3d/lifts/kit.ts';
import { skinOf } from '../../../src/lifter3d/lifts/skin.ts';

/** The ruler every lift is held to (lifts/measure.mts). It reads files, and the page that films him (how.html) needs only the seats from here, so it comes when a pair is worked out. */
let ruler = null;
export const rulerReady = async () => { ruler ??= await import('../lifts/measure.mts'); };
const solid = (s, lift) => ruler.solid(s, lift);

const SIDES = ['L', 'R'], HEAD = ['crown', 'head', 'neck'], ARMS = ['shoulder', 'elbow', 'wrist'], TRUNK = ['hips', 'hip'];

/** Down the middle of his back, on the skin: from the low back to the back of his head, by height on him as he stands (metres). */
const UP_HIS_BACK = [1.0, 1.1, 1.2, 1.3, 1.4, 1.48, 1.62];
function spineOf(body, UP = UP_HIS_BACK) {
  const { pos, info } = body, ids = UP.map((h) => { let best = -1; for (let i = 0; i < info.points; i++) if (Math.abs(pos[i * 3]) < 0.03 && Math.abs(pos[i * 3 + 1] - h) < 0.025 && (best < 0 || pos[i * 3 + 2] < pos[best * 3 + 2])) best = i; return best; });
  const at = new Map(ids.map((i, n) => [`${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`, n])), key = (x, y, z) => at.get(`${x},${y},${z}`), order = [], skin = skinOf(body, /./, { every: 1, keep: (x, y, z) => { const n = key(x, y, z); if (n == null || order.includes(n)) return false; order.push(n); return true; } });
  return (s) => { const got = skin.at(s); return ids.map((_, n) => got[order.indexOf(n)]); };
}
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
function raiseSlice(s, [least, most], first, lift, of = SIDES) {
  return of.map((d) => { const { shoulder, elbow } = s.joints[d], ribs = unit(sub(s.joints.hips, s.joints.neck)), out = unit(square(sub(elbow, shoulder), ribs)), long = Math.hypot(...sub(elbow, shoulder)) * 1.5;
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

/** How far each part a line stands for is from where it should be, by the sheet's own measure, degrees: what the test holds the right man to through the whole rep. first: his pose where the rep begins, for what must stay still. */
const armsOut = (s) => SIDES.map((d) => between(sub(s.joints[d].elbow, s.joints[d].shoulder), sub(s.joints.hips, s.joints.neck)));
const NEAR = 'L', upperArm = (s) => sub(s.joints[NEAR].elbow, s.joints[NEAR].shoulder), trunk = (s) => sub(s.joints.neck, s.joints.hips); // NEAR: the arm on this side of him on a lift that is seen from his side
const armMoved = (s, own, body, first) => [between(upperArm(s), upperArm(first))], trunkMoved = (s, own, body, first) => [between(trunk(s), trunk(first))];
const thighUp = (s) => { const thigh = sub(s.joints.R.hip, s.joints.R.knee); return [Math.sign(thigh[1]) * between(thigh, [thigh[0], 0, thigh[2]])]; };
const backBent = (s, own, body) => { const [a, b] = ['spine01', 'spine05'].map((n) => s.bones[body.info.bones.findIndex((x) => x.name === n)].q); return [(2 * Math.acos(Math.min(1, Math.abs(a.reduce((sum, v, k) => sum + v * b[k], 0)))) * 180) / Math.PI]; };

// ---- the same few kinds of line, for any lift: each gives what an entry needs, and the reading is the ruler's own (lifts/measure.mts)
/** The sheet's own reading of him, one number a line: which sides, near first. */
const reads = (measure, sides = ['near']) => (s, own, body, first, lift) => { const S = solid(s, lift), F = solid(first, lift); return sides.map((d) => ruler.MEASURES[measure](S, d, F, lift, 1)); };
/** A slice from a joint: least to most degrees away from a line that goes on straight, toward the side he bends to. */
const fan = (tip, ref, side, long, [least, most]) => { const at = (a) => add(tip, mul(add(mul(ref, Math.cos(rad(a))), mul(side, Math.sin(rad(a)))), long)); return [tip, at(least), at((least + most) / 2), at(most)]; };
const joint = (s, name) => (name[1] === '.' ? s.joints[name[0]][name.slice(2)] : s.joints[name]);
/** A joint that may bend only so far: the line goes from it to the far end of the limb, the slice stands where the limb before it would go on to. ways: [[the limb before, the joint, the far end], ..] */
const bends = (measure, ways, sides?) => ({ measure, is: reads(measure, sides), lines: (s) => ways.map(([, j, end]) => [joint(s, j), joint(s, end)]),
  slice: (s, [least, most]) => ways.map(([from, j, end]) => { const p = joint(s, j), ref = unit(sub(p, joint(s, from))), limb = sub(joint(s, end), p); return fan(p, ref, unit(square(limb, ref)), Math.hypot(...limb) * 1.3, [Math.max(least, 0), most]); }) });
/** His trunk against upright: ahead is the way he faces. */
const leans = (ahead) => ({ measure: 'torsoLean', is: reads('torsoLean'), lines: (s) => [[s.joints.hips, s.joints.neck]], slice: (s, good) => [fan(s.joints.hips, [0, 1, 0], [ahead, 0, 0], Math.hypot(...sub(s.joints.neck, s.joints.hips)) * 1.15, good)] });
/** His trunk where it was when the rep began, or his upper arm: so many degrees to both sides. */
const stillTrunk = { measure: 'torsoSway', is: reads('torsoSway'), lines: (s) => [[s.joints.hips, s.joints.neck]], slice: stillSlice((s) => s.joints.hips, (s) => s.joints.neck, 1.08) };
const stillArm = { measure: 'armSway', is: reads('armSway'), lines: (s) => [[s.joints[NEAR].shoulder, s.joints[NEAR].elbow]], slice: stillSlice((s) => s.joints[NEAR].shoulder, (s) => s.joints[NEAR].elbow, 1.5) };
/** The bend of his back, along his skin: up are the places on it, by height on him as he stands. Straight is straight: no slice. */
const back = (up) => ({ measure: 'backBend', is: reads('backBend'), make: (body) => spineOf(body, up), lines: (s, fold, spine) => { const p = spine(s), [a, b] = stick(p, s); return [fold == null ? [a, b] : lifted(p, s).map((q, i) => lerp(lerp(a, b, i / (p.length - 1)), q, fold))]; } });
const LOW_BACK = [0.96, 1.04, 1.12, 1.2, 1.28, 1.36, 1.44];
/** A place read off the ruler, in the room: it turns a lift that is done across the bench back to face one way. */
const inRoom = (p, { turned }) => { if (!turned) return p; const c = [turned.at[0], 0, turned.at[1]]; return add(turn(about([0, 1, 0], turned.by), sub(p, c)), c); };
/** The sole of the foot he pushes with, from its ball to the heel: how high the heel may be. */
const sole = (d) => ({ measure: 'heelUp', is: reads('heelUp'), lines: (s, fold, own, lift) => { const { ball, heel } = solid(s, lift).limbs[d]; return [[ball, heel].map((p) => inRoom(p, lift))]; },
  slice: (s, [least, most], first, lift) => { const { ball, heel, toe } = solid(s, lift).limbs[d], flat = unit([heel[0] - ball[0], 0, heel[2] - ball[2]]), at = (u) => add(add(ball, mul(flat, 0.24)), [0, toe[1] + u * UNIT * 1.4 - ball[1], 0]); return [[ball, at(least), at(0), at(most)].map((p) => inRoom(p, lift))]; } });
/** Each shin from the front: where over the foot its knee may be. */
const overFoot = { measure: 'kneeOverFoot', is: reads('kneeOverFoot', ['near', 'far']), lines: (s, fold, own, lift) => SIDES.map((d) => [s.joints[d].ankle, s.joints[d].knee]),
  slice: (s, [least, most], first, lift) => SIDES.map((d) => { const { ankle, knee } = s.joints[d], wide = solid(s, lift).limbs[d].toe[2] - ankle[2], at = (u) => add(ankle, mul([knee[0] - ankle[0], knee[1] - ankle[1], u * wide], 1.3)); return [ankle, at(least), at((least + most) / 2), at(most)]; }) };
/** An upper arm that goes up from his ribs: of one side or both. */
const raises = (of = SIDES, near = ['near', 'far']) => ({ measure: 'armToTorso', is: reads('armToTorso', near), lines: (s) => of.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]), slice: (s, [least, most], first, lift) => raiseSlice(s, [Math.max(least, 0), most], first, lift, of) });
/** The hips off the floor, from the neck that stays down. */
const rolls = { measure: 'torsoSway', is: reads('torsoSway'), lines: (s) => [[s.joints.neck, s.joints.hips]], slice: (s, good, first) => { const line = sub(first.joints.hips, first.joints.neck), ref = unit([line[0], line[1], 0]); return [fan(s.joints.neck, ref, unit(square([0, 1, 0], ref)), Math.hypot(...line) * 1.15, good)]; } };

/** lines(solved, fold: null for the right one, body's own things) -> lines in the room; keeps: the joints that have to be in the picture ('R.elbow': that side's alone); room: past them, metres; measure: the check on its technique sheet, and is: that measure of him, one number for each line; slice: where good form is a range, the range drawn: [[tip, edge, middle, edge], ..], one for each line; says: the mistake in words, wherever the page names it (part-film.ts) */
export const PAIRS = {
  rdl: { measure: 'backBend', is: backBent, says: 'Rounding your back', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12, make: spineOf, lines: (s, fold, spine) => { const p = spine(s), [a, b] = stick(p, s); return [fold == null ? [a, b] : lifted(p, s).map((q, i) => lerp(lerp(a, b, i / (p.length - 1)), q, fold))]; } },
  'db-bench': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows too wide', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'close-press': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows flaring out', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'hammer-curl': { seat: { round: -12, up: 4 }, measure: 'armSway', is: armMoved, says: 'Elbows drifting', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12, slice: stillSlice((s) => s.joints[NEAR].shoulder, (s) => s.joints[NEAR].elbow, 1.5), lines: (s) => [[s.joints[NEAR].shoulder, s.joints[NEAR].elbow]] },
  'lateral-raise': { measure: 'armToTorso', is: armsOut, says: 'Lifting too high', keeps: [...HEAD, 'shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.19, slice: raiseSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  row: { seat: { round: 8, up: 8 }, measure: 'torsoSway', is: trunkMoved, says: 'Chest swinging up', keeps: [...HEAD, 'shoulder', ...TRUNK, 'R.elbow'], room: 0.17, slice: stillSlice((s) => s.joints.hips, (s) => s.joints.neck, 1.08), lines: (s) => [[s.joints.hips, s.joints.neck]] },
  'leg-extension': { measure: 'thighOverLevel', is: thighUp, says: 'Hips lifting', keeps: [...HEAD, 'shoulder', ...TRUNK, 'knee'], room: 0.1, slice: seatSlice, lines: (s) => [[s.joints.R.hip, s.joints.R.knee]] },
  // the second hand of lifts, each by its kind
  'incline-press': { seat: { round: 90, up: 50 }, measure: 'armToTorso', is: armsOut, says: 'Elbows flaring out', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'bodyweight-squat': { ...overFoot, seat: { round: 88, up: 5 }, says: 'Knees caving in', keeps: [...TRUNK, 'knee', 'ankle'], room: 0.14 },
  'db-squat': { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Chest dropping', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.knee', 'L.wrist'], room: 0.13 },
  'leg-curl': { measure: 'hipBend', is: reads('hipBend'), lines: (s) => [[s.joints.L.knee, s.joints.L.hip]], slice: (s, [, most], first, lift) => stillSlice((x) => x.joints.L.knee, (x) => x.joints.L.hip, 1.25)(s, [0, most - reads('hipBend')(first, null, null, first, lift)[0]], first), seat: { round: 4, up: 6 }, says: 'Hips lifting', keeps: ['neck', 'shoulder', ...TRUNK, 'knee'], room: 0.14 },
  'calf-raise': { ...bends('kneeBend', [['L.ankle', 'L.knee', 'L.hip']]), seat: { round: 4, up: 4 }, says: 'Knee bending', keeps: ['L.hip', 'L.knee', 'L.ankle'], room: 0.16 },
  curl: { ...stillArm, seat: { round: -12, up: 4 }, says: 'Elbows swinging', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12 },
  'cs-row': { ...stillTrunk, seat: { round: 8, up: 8 }, says: 'Chest lifting', keeps: [...HEAD, 'shoulder', ...TRUNK, 'R.elbow'], room: 0.15 },
  triceps: { ...back(LOW_BACK), seat: { round: 4, up: 5 }, says: 'Low back arching', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow'], room: 0.12 },
  'band-pull-apart': { ...bends('elbowBend', [['L.shoulder', 'L.elbow', 'L.wrist'], ['R.shoulder', 'R.elbow', 'R.wrist']], ['near', 'far']), seat: { round: 90, up: 70 }, says: 'Elbows bending', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12 },
  'db-hip-thrust': { ...back(LOW_BACK), seat: { round: -88, up: 5 }, says: 'Low back arching', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12 },
  'reverse-lunge': { ...sole('L'), seat: { round: 4, up: 3 }, says: 'Front heel lifting', keeps: ['L.hip', 'L.knee', 'L.ankle'], room: 0.2 },
  'reverse-crunch': { ...rolls, seat: { round: 4, up: 3 }, says: 'Hips staying down', keeps: ['head', 'neck', ...TRUNK, 'knee'], room: 0.14 },
  'sl-rdl': { ...back(UP_HIS_BACK), seat: { round: 4, up: 3 }, says: 'Rounding your back', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12 },
  'split-squat': { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Chest folding over', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.knee', 'L.wrist'], room: 0.13 },
  'rfe-split-squat': { ...sole('L'), seat: { round: -86, up: 3 }, says: 'Front heel lifting', keeps: ['L.hip', 'L.knee', 'L.ankle'], room: 0.2 },
  'rfe-1half': { measure: 'thighOverLevel', is: reads('thighOverLevel'), lines: (s) => [[s.joints.L.knee, s.joints.L.hip]], slice: (s, good) => { const { knee, hip } = s.joints.L, v = sub(hip, knee), flat = unit([v[0], 0, v[2]]); return [fan(knee, flat, [0, 1, 0], Math.hypot(...v) * 1.25, good)]; }, seat: { round: -86, up: 3 }, says: 'Stopping too high', keeps: ['L.hip', 'L.knee', 'L.ankle', 'hips'], room: 0.2 },
  'goblet-squat': { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Chest dropping', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.knee', 'L.wrist'], room: 0.13 },
  'calf-raise-bw': { ...bends('kneeBend', [['L.ankle', 'L.knee', 'L.hip']]), seat: { round: 4, up: 4 }, says: 'Knees bending', keeps: ['L.hip', 'L.knee', 'L.ankle'], room: 0.16 },
  'ez-rdl': { ...back(UP_HIS_BACK), seat: { round: 4, up: 3 }, says: 'Rounding your back', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12 },
  'ez-hip-thrust': { ...back(LOW_BACK), seat: { round: -88, up: 5 }, says: 'Low back arching', keeps: [...HEAD, 'shoulder', ...TRUNK], room: 0.12 },
  'glute-bridge': { ...sole('L'), seat: { round: 4, up: 3 }, says: 'Heels lifting', keeps: ['L.knee', 'L.ankle', 'L.hip'], room: 0.18 },
  'dead-bug': { ...back(LOW_BACK), seat: { round: 4, up: 4 }, says: 'Low back arching', keeps: ['head', 'neck', 'shoulder', ...TRUNK, 'R.knee'], room: 0.14 },
  'lean-lateral-raise': { ...raises(['L'], ['near']), says: 'Lifting too high', keeps: [...HEAD, 'shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.19 },
  'band-lateral-raise': { ...raises(), says: 'Lifting too high', keeps: [...HEAD, 'shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.19 },
  'skull-crusher': { measure: 'handDownTorso', is: reads('handDownTorso'), lines: (s) => [[s.joints.L.shoulder, s.joints.L.wrist]], slice: (s, good, first, lift) => { const { shoulder, wrist } = s.joints.L, T = solid(s, lift), trunk = [T.torso[0] * T.face, T.torso[1], 0], up = unit(trunk), v = sub(wrist, shoulder), along = dot(v, up), at = (u) => add(shoulder, mul(add(v, mul(up, -u * Math.hypot(...trunk) - along)), 1.15)); return [[shoulder, at(good[0]), at((good[0] + good[1]) / 2), at(good[1])]]; }, seat: { round: 4, up: 5 }, says: 'Bar to your face', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.14 },
  kickback: { ...raises(['R'], ['near']), seat: { round: 6, up: 5 }, says: 'Upper arm dropping', keeps: [...HEAD, 'R.shoulder', 'R.elbow', 'R.wrist', ...TRUNK], room: 0.12 },
  'ez-row': { ...stillTrunk, seat: { round: 4, up: 4 }, says: 'Chest swinging up', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow'], room: 0.14 },
  'band-row': { ...stillTrunk, seat: { round: 4, up: 4 }, says: 'Rocking back', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.wrist'], room: 0.14 },
  'chin-up': { ...stillTrunk, seat: { round: 4, up: 2 }, says: 'Swinging your legs', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow', 'L.knee'], room: 0.14 },
  'pull-up': { ...stillTrunk, seat: { round: 4, up: 2 }, says: 'Swinging your legs', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow', 'L.knee'], room: 0.14 },
  'face-pull': { ...raises(), seat: { round: 126, up: 8 }, says: 'Elbows dropping', keeps: [...HEAD, 'shoulder', 'elbow', 'wrist', 'hips'], room: 0.12 },
  'rear-delt-fly': { ...stillTrunk, seat: { round: 8, up: 8 }, says: 'Chest lifting', keeps: [...HEAD, 'shoulder', ...TRUNK, 'R.elbow'], room: 0.15 },
  'incline-curl': { ...stillArm, seat: { round: -8, up: 4 }, says: 'Elbows swinging', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12 },
  'preacher-curl': { ...stillArm, seat: { round: -14, up: 5 }, says: 'Elbows lifting', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12 },
  'ez-curl': { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Swinging your back', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow', 'L.wrist'], room: 0.12 },
  'ez-reverse-curl': { ...stillArm, seat: { round: -12, up: 4 }, says: 'Elbows swinging', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12 },
  'band-curl': { ...stillArm, seat: { round: -12, up: 4 }, says: 'Elbows swinging', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist', ...TRUNK], room: 0.12 },
  // no sheet yet: pair-checks.ts
  'floor-press': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows too wide', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'ez-floor-press': { seat: { round: 90, up: 78 }, measure: 'armToTorso', is: armsOut, says: 'Elbows too wide', keeps: [...HEAD, 'L.shoulder', 'L.elbow', 'L.wrist'], room: 0.12, slice: elbowSlice, lines: (s) => SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]) },
  'push-up': { ...back(UP_HIS_BACK), seat: { round: 4, up: 4 }, says: 'Hips sagging', keeps: [...HEAD, 'shoulder', ...TRUNK, 'elbow'], room: 0.12 },
  'seated-ohp': { ...back(LOW_BACK), seat: { round: 4, up: 5 }, says: 'Low back arching', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow'], room: 0.12 },
  ohp: { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Leaning back', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow', 'L.wrist'], room: 0.12 },
  'ez-ohp': { ...leans(-1), seat: { round: 4, up: 3 }, says: 'Leaning back', keeps: [...HEAD, 'shoulder', ...TRUNK, 'L.elbow', 'L.wrist'], room: 0.12 },
};
