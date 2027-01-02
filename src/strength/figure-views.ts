/**
 * Other views of the technique figure, for what a side view can't show
 * (figure.ts draws the side view): arms out to the sides, arms straight in
 * front, a torso bent forward seen from the front, and a small inset from
 * above for how far the elbows open from the body.
 *
 * Front view: a card sets view: 'front' and its pose uses the side pose's
 * fields, read from the front: hip = the middle of the pelvis, lean = how
 * far the torso bends toward you (0 upright, 90 flat: it foreshortens),
 * head = the head's tilt, legs/arms = where each foot and hand lands on
 * screen (legs draw straight, hip to ankle: put each ankle under its hip
 * joint, FRONT.hip from mid-pelvis, for hip-width). 'near' is the lifter's side on the right of the picture, 'far'
 * the left; both are drawn bright (both are equally close). An arm with
 * bend 0 is straight, pointing partly at you, so it foreshortens instead
 * of bending (arms straight in front). frontJoints() returns the same
 * shape as figure.ts joints() plus each side's own hip and shoulder, so
 * holds, cues and marks work unchanged.
 */
import { SEG, THICK, add, sub, mul, lerp2, unit, len, rad, ik, worn } from './figure.ts';
import type { Mark } from './figure.ts';

/** Half the shoulder width and half the hip width, from the front. */
export const FRONT = { shoulder: 15, hip: 13, foot: 8, torso: 30 };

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
    // from the front a bent knee comes toward you, so the leg foreshortens
    // instead of bowing: the knee stays on the hip-ankle line (no knock-knees,
    // no bow-legs); ankles under the hip joints draw straight legs hip-width
    const ankle = ik(hipAt, L.ankle, SEG.thigh, SEG.shin, L.bend)[1];
    const knee = lerp2(hipAt, ankle, SEG.thigh / (SEG.thigh + SEG.shin));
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

/** A front-view body as the same groups figure.ts body() returns (both sides bright). */
export function frontBody(j, { tone = 'body', ...told }: import('./figure.ts').Told = {}) {
  if (worn()) return worn().front(j, { tone, ...told });
  const c = tone === 'ghost' ? 'ghost' : 'body';
  const cap = (a, b, w) => ({ k: 'cap', a, b, w, c });
  const edged = (list) => (tone === 'ghost' ? list
    : [...list.map((p) => (p.k === 'cap' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, r: p.r + 1.75, c: 'bg' })), ...list]);
  const legP = (s) => edged([cap(s.hip, s.knee, THICK.thigh), cap(s.knee, s.ankle, THICK.shin), cap(s.heel, s.toe, THICK.foot)]);
  // an arm pointing at you: the hand is nearer, so the forearm and fist draw bigger
  const armP = (s) => edged([cap(s.shoulder, s.elbow, THICK.upper), cap(s.elbow, s.wrist, THICK.fore + (s.ahead ? 2 : 0)), { k: 'circle', at: s.wrist, r: THICK.fist * (s.ahead ? 1.4 : 1), c }]);
  const w = FRONT.torso;
  const trunk: Mark[] = [
    { k: 'poly', pts: [add(j.near.hip, [3, 4]), add(j.near.shoulder, [3, -3]), add(j.far.shoulder, [-3, -3]), add(j.far.hip, [-3, 4])], c },
    cap(j.near.shoulder, j.far.shoulder, 12),
    cap(lerp2(j.hip, j.mid, 0.2), lerp2(j.mid, j.shoulder, 0.6), w * 0.8),
    cap(j.shoulder, j.head, THICK.neck),
    { k: 'circle', at: j.head, r: THICK.head, c },
  ];
  // both legs go under the trunk: from the front neither is nearer, and a leg's edge drawn over the hip cut a notch
  return { farArm: [], farLeg: [...legP(j.far), ...legP(j.near)], trunk, nearLeg: [], nearArm: [...armP(j.far), ...armP(j.near)] };
}

/** Lime on a working muscle seen from the front (both sides). */
export function frontMuscle(j, name, c = 'lime') {
  const own = worn()?.muscle(j, name, c);
  if (own) return own;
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

/** Width and height of the view-from-above inset (wider when it says "lying down"). */
export const INSET = { w: 72, wLying: 80, h: 84 };

/**
 * A small view from above (top-left at x, y; 72 x 84, 80 wide lying down):
 * a whole lifter, head at the top, shoulders, torso, hips and legs, so the
 * picture can't be read upside down. Each upper arm opens deg from the
 * body's side, swinging from along the ribs (0, toward the hips) out to a
 * T (90): "about 45° from the body" angles the arms toward the HIPS, never
 * toward the head. The angle is marked on the right arm ("45°").
 *   wrong: an angle to show too, dim, with a small ✕ (usually 90, the T);
 *   fault: the Don't card: deg is the fault, so its elbows ring amber and
 *     wrong (the right angle) stays dim with no ✕ (tone 'amber' = fault);
 *   lying: the lifter is on their back (bench, floor): the panel says
 *     "seen from above, lying down" (else "from above");
 *   label: an optional line at the top (e.g. "elbows ~45°").
 * Every mark stays inside the panel, and the panel inside the card.
 */
export function fromAbove(x, y, deg, { wrong = null, tone = 'ghost', label = null, lying = false, fault = tone === 'amber' }: { wrong?: any; tone?: string; label?: any; lying?: boolean; fault?: any } = {}) {
  const W = lying ? INSET.wLying : INSET.w;
  const H = INSET.h;
  x = Math.min(Math.max(x, 4), 196 - W);
  const cx = x + W / 2;
  const top = label ? 6 : 0; // room for the top line
  const head = [cx, y + 13 + top];
  const sy = y + 25 + top; // the shoulder line
  const hipY = sy + 17;
  const SH = 10; // half the shoulder width
  const L = 18; // upper arm, seen from above
  const P: Mark[] = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const arms = (d) => [-1, 1].map((s) => {
    const sh = [cx + s * SH, sy];
    return [sh, add(sh, [s * Math.sin(rad(d)) * L, Math.cos(rad(d)) * L])];
  });
  if (wrong !== null) {
    for (const [a, b] of arms(wrong)) P.push({ k: 'cap', a, b, w: 5, c: 'ghost' }, { k: 'circle', at: b, r: 3, c: 'ghost' });
  }
  // the lifter: legs, hips and torso, shoulders, a neck gap, then the head
  for (const s of [-1, 1]) P.push({ k: 'cap', a: [cx + s * 5, hipY], b: [cx + s * 6, hipY + 11], w: 6, c: 'body' });
  P.push({ k: 'poly', pts: [[cx - SH - 1, sy - 3], [cx + SH + 1, sy - 3], [cx + 8, hipY + 2], [cx - 8, hipY + 2]], c: 'body' });
  P.push({ k: 'cap', a: [cx - SH, sy], b: [cx + SH, sy], w: 7, c: 'body' });
  P.push({ k: 'circle', at: head, r: 5.5, c: 'body' });
  for (const [a, b] of arms(deg)) P.push({ k: 'cap', a, b, w: 5, c: 'body' }, { k: 'circle', at: b, r: 3.4, c: 'body' });
  if (fault) for (const [, b] of arms(deg)) P.push({ k: 'circle', at: b, r: 5, c: 'none', stroke: 'amber', sw: 2 });
  if (wrong !== null && !fault) {
    // a small ✕ just past the left wrong elbow, kept inside the panel
    const [, b] = arms(wrong)[0];
    P.push({ k: 'text', at: [Math.max(b[0] - 1, x + 6), b[1] - 5], s: '✕', size: 9, c: 'sub', anchor: 'middle', weight: 800 });
  }
  // the angle, on the right arm: from the body's side (toward the hips) to the arm
  const sh = [cx + SH, sy];
  const r = 10;
  const arc = Array.from({ length: 9 }, (_, i) => add(sh, [Math.sin(rad((deg * i) / 8)) * r, Math.cos(rad((deg * i) / 8)) * r]));
  P.push({ k: 'line', pts: [sh, add(sh, [0, r + 4])], w: 1.2, c: 'cyan', dash: [2, 2] }, { k: 'line', pts: arc, w: 1.8, c: 'cyan' });
  const mid = add(sh, mul(unit([Math.sin(rad(deg / 2)), Math.cos(rad(deg / 2))]), r + 13));
  P.push({ k: 'text', at: [Math.min(Math.max(mid[0] + 2, cx + 14), x + W - 10), Math.min(mid[1] + 4, hipY + 12)], s: `${deg}°`, size: 9, c: fault ? 'amber' : 'cyan', anchor: 'middle', weight: 800 });
  if (label) P.push({ k: 'text', at: [cx, y + 11], s: label, size: 8.5, c: 'text', anchor: 'middle', weight: 800 });
  const view = lying ? ['seen from above,', 'lying down'] : ['from above'];
  view.forEach((s, i) => P.push({ k: 'text', at: [cx, y + H - 4 - (view.length - 1 - i) * 9], s, size: 8, c: 'sub', anchor: 'middle', weight: 700 }));
  return P;
}
