/**
 * Extra props and marks for the legs group's technique pictures, on top of
 * the shared engine (figure.js, which stays untouched): a calf highlight,
 * the leg attachment's moving lever, a stair step, a dumbbell seen end-on,
 * and the hanging-foot list for lifts whose feet are off the floor on
 * purpose (leg extension, leg curl, the tucked foot of a one-leg calf
 * raise). Same primitives and color roles as figure.js.
 */
import { FLOOR, THICK, joints, blend, body, add, sub, mul, unit, lerp2, rad } from './figure.js';

const KIT_W = 2.6;

/** Lime (or amber) highlight on the calf: the back of the near shin. */
export function calf(j, c = 'lime') {
  const n = j.near;
  const d = unit(sub(n.ankle, n.knee));
  const perp = [-d[1], d[0]];
  const off = mul(perp[0] * j.face > 0 ? mul(perp, -1) : perp, 2.5); // toward the back of the leg
  return [{ k: 'cap', a: add(lerp2(n.knee, n.ankle, 0.12), off), b: add(lerp2(n.knee, n.ankle, 0.66), off), w: THICK.shin - 3, c }];
}

/**
 * The leg attachment's lever: a post from the bench frame up to the pivot
 * (beside the knee), the arm out to the roller pad, the pad, and a plate on
 * the horn at the lever's middle. side (+1 or -1) picks which side of the
 * lever the horn sticks out on, so the plate clears the leg.
 */
export function lever({ pivot, pad, post, plate = true, side = 1 }) {
  const d = unit(sub(pad, pivot));
  // the horn sticks out of the lever's middle, on the side away from the leg
  const mid = lerp2(pivot, pad, 0.5);
  const horn = add(mid, mul([d[1], -d[0]], -side * 12));
  const p = [];
  if (post) p.push({ k: 'line', pts: [post, pivot], w: 5, c: 'kit' });
  p.push({ k: 'line', pts: [pivot, pad], w: 4, c: 'kit' });
  if (plate) p.push({ k: 'line', pts: [mid, horn], w: 3, c: 'kit' }, { k: 'circle', at: horn, r: 9, c: 'panel', stroke: 'kit', sw: KIT_W + 0.6 }, { k: 'circle', at: horn, r: 2.6, c: 'kit' });
  p.push({ k: 'circle', at: pad, r: 6, c: 'panel', stroke: 'kit', sw: KIT_W });
  p.push({ k: 'circle', at: pivot, r: 3.5, c: 'kit' });
  return p;
}

/** A stair step: a box from x0 to x1 with its tread at y (to the floor). */
export function step({ x0, x1, y }) {
  return [{ k: 'rect', x: x0, y, w: x1 - x0, h: FLOOR - y, rx: 2, c: 'panel', stroke: 'kit', sw: KIT_W }];
}

/** A dumbbell seen end-on (handle pointing at you): the near head as a ring. */
export function dbEnd(at, { faint = false, r = 9.5 } = {}) {
  const c = faint ? 'far' : 'kit';
  return [
    { k: 'circle', at, r, c: 'panel', stroke: c, sw: KIT_W + 0.4 },
    { k: 'circle', at, r: 3, c },
  ];
}

/**
 * Hanging feet, listed as supports for the floating-foot check: for each
 * card pose and each rep frame (start to bottom, the frames the page
 * loops), the spot under one foot that hangs in the air on purpose. Only
 * for lifts where the foot really is off the floor (the pad, not the floor,
 * carries it); every other foot still has to stand on a drawn surface.
 */
export function hangs(cards, side) {
  const poses = [...Object.values(cards).map((c) => c.pose)];
  for (let i = 0; i <= 40; i++) poses.push(blend(cards.start.pose, cards.bottom.pose, i / 40));
  return poses.map((pose) => {
    const s = joints(pose)[side];
    const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
    const x = (s.heel[0] + s.toe[0]) / 2;
    return { x0: x - 0.5, x1: x + 0.5, y: low, hang: true };
  });
}

/** A point at angle deg (0 = +x, 90 = down) and distance r from o. */
export const polar = (o, deg, r) => add(o, [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r]);

/** A whole pose as a ghost (the right position behind a Don't card's wrong one). */
export function ghostPose(pose) {
  const g = body(joints(pose), { tone: 'ghost' });
  return [...g.farArm, ...g.farLeg, ...g.trunk, ...g.nearLeg, ...g.nearArm];
}
