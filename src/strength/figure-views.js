/**
 * Other views of the technique figure, for what a side view can't show
 * (figure.js draws the side view): arms out to the sides, arms straight in
 * front, a torso bent forward seen from the front, and a small inset from
 * above for how far the elbows open from the body.
 *
 * Front view: a card sets view: 'front' and its pose uses the side pose's
 * fields, read from the front: hip = the middle of the pelvis, lean = how
 * far the torso bends toward you (0 upright, 90 flat: it foreshortens),
 * head = the head's tilt, legs/arms = where each foot and hand lands on
 * screen. 'near' is the lifter's side on the right of the picture, 'far'
 * the left; both are drawn bright (both are equally close). An arm with
 * bend 0 is straight, pointing partly at you, so it foreshortens instead
 * of bending (arms straight in front). frontJoints() returns the same
 * shape as figure.js joints() plus each side's own hip and shoulder, so
 * holds, cues and marks work unchanged.
 */
import { SEG, THICK, add, sub, mul, lerp2, unit, len, rad, ik } from './figure.js';

/** Half the shoulder width and half the hip width, from the front. */
export const FRONT = { shoulder: 15, hip: 8, foot: 8, torso: 30 };

/** Joint positions for a front-view pose (same fields as a side pose). */
export function frontJoints(pose) {
  const hip = pose.hip;
  const k = Math.max(Math.cos(rad(pose.lean ?? 0)), 0.25); // the torso foreshortens as it bends toward you
  const mid = add(hip, [0, -SEG.torso * k]);
  const shoulder = add(hip, [0, -2 * SEG.torso * k]);
  const kh = Math.max(Math.cos(rad((pose.lean ?? 0) + (pose.head ?? 0))), 0.3);
  const head = add(shoulder, [0, -SEG.neck * kh]);
  const limb = (side, s) => {
    const L = pose.legs[side];
    const A = pose.arms[side];
    const hipAt = add(hip, [s * FRONT.hip, 0]);
    const sh = add(shoulder, [s * FRONT.shoulder, 0]);
    const [knee, ankle] = ik(hipAt, L.ankle, SEG.thigh, SEG.shin, L.bend);
    const fd = [Math.cos(rad(L.foot)), Math.sin(rad(L.foot))];
    const reach = len(sub(A.wrist, sh));
    // a straight arm (bend 0) or a hand out of reach points partly at you: foreshortened, elbow halfway
    const ahead = A.bend === 0 || reach >= SEG.upper + SEG.fore - 0.01;
    const [elbow, wrist] = ahead ? [lerp2(sh, A.wrist, SEG.upper / (SEG.upper + SEG.fore)), A.wrist] : ik(sh, A.wrist, SEG.upper, SEG.fore, A.bend);
    return { hip: hipAt, shoulder: sh, knee, ankle, toe: add(ankle, mul(fd, FRONT.foot)), heel: add(ankle, mul(fd, -3)), elbow, wrist, ahead };
  };
  return { view: 'front', face: 1, hip, mid, shoulder, head, near: limb('near', 1), far: limb('far', -1) };
}

/** Where a named body part sits on a front-view figure. */
export function frontPart(j, part, side = 'near') {
  const n = j[side];
  switch (part) {
    case 'head': return j.head;
    case 'chest': return lerp2(j.mid, j.shoulder, 0.6);
    case 'back': return j.mid;
    case 'hips': case 'glutes': return j.hip;
    case 'shoulder': return n.shoulder;
    case 'knee': return n.knee;
    case 'thigh': return lerp2(n.hip, n.knee, 0.55);
    case 'shin': return lerp2(n.knee, n.ankle, 0.5);
    case 'foot': return lerp2(n.ankle, n.toe, 0.5);
    case 'heel': return n.heel;
    case 'hands': return n.wrist;
    case 'elbow': return n.elbow;
    default: throw new Error(`unknown body part ${part}`);
  }
}

/** A front-view body as the same groups figure.js body() returns (both sides bright). */
export function frontBody(j, { tone = 'body' } = {}) {
  const c = tone === 'ghost' ? 'ghost' : 'body';
  const cap = (a, b, w) => ({ k: 'cap', a, b, w, c });
  const edged = (list) => (tone === 'ghost' ? list
    : [...list.map((p) => (p.k === 'cap' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, r: p.r + 1.75, c: 'bg' })), ...list]);
  const legP = (s) => edged([cap(s.hip, s.knee, THICK.thigh), cap(s.knee, s.ankle, THICK.shin), cap(s.heel, s.toe, THICK.foot)]);
  // an arm pointing at you: the hand is nearer, so the forearm and fist draw bigger
  const armP = (s) => edged([cap(s.shoulder, s.elbow, THICK.upper), cap(s.elbow, s.wrist, THICK.fore + (s.ahead ? 2 : 0)), { k: 'circle', at: s.wrist, r: THICK.fist * (s.ahead ? 1.4 : 1), c }]);
  const w = FRONT.torso;
  const trunk = [
    { k: 'poly', pts: [add(j.near.hip, [5, 4]), add(j.near.shoulder, [3, -3]), add(j.far.shoulder, [-3, -3]), add(j.far.hip, [-5, 4])], c },
    cap(j.near.shoulder, j.far.shoulder, 12),
    cap(lerp2(j.hip, j.mid, 0.2), lerp2(j.mid, j.shoulder, 0.6), w * 0.8),
    cap(j.shoulder, j.head, THICK.neck),
    { k: 'circle', at: j.head, r: THICK.head, c },
  ];
  return { farArm: [], farLeg: legP(j.far), trunk, nearLeg: legP(j.near), nearArm: [...armP(j.far), ...armP(j.near)] };
}

/** Lime on a working muscle seen from the front (both sides). */
export function frontMuscle(j, name, c = 'lime') {
  const both = (fn) => [...fn(j.near, 1), ...fn(j.far, -1)];
  const along = (a, b, t0, t1, w) => ({ k: 'cap', a: lerp2(a, b, t0), b: lerp2(a, b, t1), w, c });
  switch (name) {
    case 'shoulders': case 'delts': case 'rear-delts': return both((s) => [along(s.shoulder, s.elbow, 0.02, 0.32, 9)]);
    case 'chest': return both((s, k) => [{ k: 'circle', at: add(lerp2(j.mid, j.shoulder, 0.7), [k * 6.5, 0]), r: 5.5, c }]);
    case 'back': return both((s, k) => [{ k: 'cap', a: add(lerp2(j.hip, j.mid, 0.7), [k * 11, 0]), b: add(lerp2(j.mid, j.shoulder, 0.8), [k * 13, 0]), w: 5, c }]);
    case 'biceps': case 'triceps': return both((s) => [along(s.shoulder, s.elbow, 0.3, 0.85, 5)]);
    case 'quads': return both((s) => [along(s.hip, s.knee, 0.18, 0.86, THICK.thigh - 7)]);
    case 'calves': return both((s) => [along(s.knee, s.ankle, 0.15, 0.6, THICK.shin - 5)]);
    case 'glutes': case 'hamstrings': return []; // behind the lifter: not seen from the front
    default: throw new Error(`unknown muscle ${name}`);
  }
}

/** A faulty part on a front-view figure: an amber ring on both sides where it has two. */
export function frontFault(j, part) {
  const two = ['shoulder', 'knee', 'elbow', 'hands', 'foot', 'heel'].includes(part);
  return (two ? ['near', 'far'] : ['near']).map((s) => ({ k: 'circle', at: frontPart(j, part, s), r: 8, c: 'none', stroke: 'amber', sw: 3 }));
}

/**
 * A small view from above (top-left at x, y; 72 x 84): the shoulders and
 * upper arms of a lifter, head up the panel, each upper arm opened deg
 * from the body's side (0 tucked, 90 straight out: a T), with the angle
 * marked ("45°"). wrong: an angle to show too, dim (or amber, tone
 * 'amber', on the Don't card). label: the words under it.
 */
export function fromAbove(x, y, deg, { wrong = null, tone = 'ghost', label = 'from above' } = {}) {
  const W = 72;
  const H = 84;
  const cx = x + W / 2;
  const sy = y + 30;
  const L = 26;
  const P = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const arms = (d) => [-1, 1].map((s) => {
    const sh = [cx + s * 10, sy];
    return [sh, add(sh, [s * Math.sin(rad(d)) * L, Math.cos(rad(d)) * L])];
  });
  if (wrong !== null) for (const [a, b] of arms(wrong)) P.push({ k: 'cap', a, b, w: 6, c: tone });
  P.push({ k: 'cap', a: [cx, sy], b: [cx, sy + 30], w: 18, c: 'body' }, { k: 'cap', a: [cx - 10, sy], b: [cx + 10, sy], w: 9, c: 'body' });
  P.push({ k: 'circle', at: [cx, sy - 8], r: 7, c: 'body' });
  for (const [a, b] of arms(deg)) P.push({ k: 'cap', a, b, w: 6, c: 'body' });
  // the angle, on the right arm: an arc from the body's side to the arm, and its degrees
  const sh = [cx + 10, sy];
  const r = 12;
  const arc = Array.from({ length: 9 }, (_, i) => add(sh, [Math.sin(rad((deg * i) / 8)) * r, Math.cos(rad((deg * i) / 8)) * r]));
  P.push({ k: 'line', pts: [add(sh, [0, r + 3]), sh], w: 1.4, c: 'cyan', dash: [2, 2] }, { k: 'line', pts: arc, w: 2, c: 'cyan' });
  // the degrees sit past the arc, between the body's side and the arm
  const mid = add(sh, mul(unit([Math.sin(rad(deg / 2)), Math.cos(rad(deg / 2))]), r + 13));
  P.push({ k: 'text', at: [Math.min(Math.max(mid[0], cx + 12), x + W - 11), Math.min(mid[1] + 4, y + H - 17)], s: `${deg}°`, size: 10, c: 'cyan', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [cx, y + H - 5], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  return P;
}

