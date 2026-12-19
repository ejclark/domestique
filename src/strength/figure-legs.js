/**
 * Extra props and marks for the legs group's technique pictures, on top of
 * the shared engine (figure.js, which stays untouched): a calf highlight,
 * the leg attachment's moving lever, a stair step, a dumbbell seen end-on,
 * and the hanging-foot list for lifts whose feet are off the floor on
 * purpose (leg extension, leg curl, the tucked foot of a one-leg calf
 * raise). Same primitives and color roles as figure.js.
 */
import { FLOOR, THICK, joints, blend, body, front, add, sub, mul, unit, lerp2, rad } from './figure.js';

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
 * the weight peg at the lever's middle. side (+1 or -1) picks which side of
 * the lever the peg sticks out on, so the plate clears the leg.
 */
export function lever({ pivot, pad, post, plate = true, side = 1 }) {
  const d = unit(sub(pad, pivot));
  // the weight peg sticks out of the lever's middle, on the side away from the leg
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
  const far = (cards.top ?? cards.bottom).pose; // the far end of the rep (Top when the rep starts at the bottom)
  for (let i = 0; i <= 40; i++) poses.push(blend(cards.start.pose, far, i / 40));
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

/**
 * A small front view of the bottom of a squat or lunge (top-left at x, y;
 * 72 x 84): the lifter seen from the front, knees bent, with a cyan dashed
 * line from each working knee down to its toes ("knees follow your toes").
 * kind 'squat' bends both legs, knees out over turned-out toes; 'lunge'
 * shows the front leg bright and the back knee dim near the floor.
 * wrong: also draw the knee caving in behind it (dim; amber with tone
 * 'amber' on a Don't card, where ok: false drops the right line).
 */
export function kneeInset(x, y, { kind = 'squat', wrong = false, tone = 'ghost', label = 'from the front', ok = true } = {}) {
  const W = 72;
  const H = 84;
  const cx = x + W / 2;
  const P = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const floor = y + 70;
  const hipY = y + 38;
  const sq = kind === 'squat';
  // one leg from the front: s = +1 the panel's right; knee kx out from the middle
  const legAt = (s, kx, c) => {
    const hip = [cx + s * 7, hipY];
    const knee = [cx + s * kx, hipY + (sq ? 9 : 12)];
    const ank = [cx + s * (sq ? 16 : 13), floor - 5];
    const toe = [ank[0] + s * (sq ? 4 : 1), floor - 1];
    return { P: [cap(hip, knee, 10, c), cap(knee, ank, 8, c), cap(ank, toe, 7, c)], knee, toe };
  };
  const bad = tone === 'amber' ? 'amber' : 'ghost';
  const sides = sq ? [-1, 1] : [1];
  if (wrong) for (const s of sides) P.push(...legAt(s, 1, bad).P);
  if (!sq) P.push(cap([cx - 7, hipY], [cx - 9, floor - 6], 10, 'far')); // the back thigh, its knee near the floor
  for (const s of [-1, 1]) {
    const sh = [cx + s * 10, y + 19];
    if (sq) P.push(cap(sh, [cx + s * 13, y + 31], 6, 'body'), cap([cx + s * 13, y + 31], [cx + s * 3, y + 27], 5.5, 'body')); // hands together at the chest
    else P.push(cap(sh, [cx + s * 14, hipY + 4], 6, 'body')); // arms long at the sides
  }
  P.push(cap([cx, hipY - 2], [cx, y + 21], 16, 'body'), cap([cx - 10, y + 19], [cx + 10, y + 19], 9, 'body'), { k: 'circle', at: [cx, y + 10], r: 6.5, c: 'body' });
  P.push(cap([cx - 7, hipY], [cx + 7, hipY], 10, 'body'));
  for (const s of sides) {
    const l = legAt(s, sq ? 18 : 13, 'body');
    P.push(...l.P, { k: 'circle', at: l.knee, r: 4.2, c: 'panel', stroke: 'body', sw: 2 }); // the kneecap: the leg is bent toward you
    if (ok) P.push({ k: 'line', pts: [[l.knee[0], l.knee[1] - 7], [l.toe[0], floor + 2]], w: 1.8, c: 'cyan', dash: [2.5, 2] });
  }
  P.push({ k: 'line', pts: [[x + 6, floor], [x + W - 6, floor]], w: 1, c: 'rule' });
  // a longer label ("knee follows toes") steps down a size so it stays inside the panel
  P.push({ k: 'text', at: [cx, y + H - 4], s: label, size: label.length > 15 ? 8 : 9, c: tone === 'amber' ? 'amber' : 'sub', anchor: 'middle', weight: 700 });
  return P;
}

/**
 * Feet seen from above (top-left at x, y; w (72) x 84, label just under): two hip-width "train
 * tracks", the front foot on one and the back foot stepping straight back
 * on the other (never onto a tightrope behind the front foot).
 */
export function tracksInset(x, y, { label = 'hip-width', w = 72 } = {}) {
  const W = w; // narrower (56) where an arrow needs the room beside it
  const H = 84;
  const cx = x + W / 2;
  const foot = (fx, fy, c) => ({ k: 'cap', a: [fx, fy + 12], b: [fx, fy], w: 8, c });
  const P = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) P.push({ k: 'line', pts: [[cx + s * 10, y + 8], [cx + s * 10, y + 68]], w: 1.4, c: 'rule', dash: [3, 3] });
  P.push(foot(cx - 10, y + 14, 'ghost'), foot(cx + 10, y + 14, 'body'), foot(cx - 10, y + 50, 'body'));
  P.push({ k: 'line', pts: [[cx - 10, y + 30], [cx - 10, y + 41]], w: 3, c: 'cyan' }, { k: 'poly', pts: [[cx - 10, y + 48], [cx - 15, y + 40], [cx - 5, y + 40]], c: 'cyan' });
  P.push({ k: 'line', pts: [[cx - 10, y + 72], [cx + 10, y + 72]], w: 1.6, c: 'cyan' });
  for (const s of [-1, 1]) P.push({ k: 'line', pts: [[cx + s * 10, y + 68], [cx + s * 10, y + 76]], w: 1.6, c: 'cyan' });
  P.push({ k: 'text', at: [cx, y + H - 1], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * A folded towel on the hips under a hip-thrust bar or dumbbell: a short
 * padded strip lying on the belly side of the hips (r out from the hip
 * joint, the body's surface), so a beginner sees the pad, not bare bar on bone.
 */
export function towel(j, r = 13) {
  const f = front(j);
  const along = unit(sub(j.shoulder, j.hip));
  const c = add(j.hip, mul(f, r));
  const corner = (a, b) => add(c, add(mul(along, a), mul(f, b)));
  // on the belly side of the hips, longer than the bar end is wide so it shows past it
  return [{ k: 'poly', pts: [corner(-12, -3.5), corner(22, -3.5), corner(22, 3.5), corner(-12, 3.5)], c: 'panel', stroke: 'kit', sw: 1.8 },
    { k: 'line', pts: [corner(-12, 0), corner(22, 0)], w: 1, c: 'kit' }];
}

/** A cyan ring on the attachment's pivot, with its name: "line your knee up with this". */
export function pivotMark(at, label = 'pivot', labelAt = null) {
  const t = labelAt ?? [at[0] + 12, at[1] + 22];
  return [
    { k: 'circle', at, r: 9, c: 'none', stroke: 'cyan', sw: 2.4 },
    { k: 'text', at: t, s: label, size: 10, c: 'cyan', anchor: 'start', weight: 800 },
  ];
}

/** A wall at the card's left edge (x0 to x1, top y), hatched, with its name. */
export function wall({ x0 = 2, x1 = 7, y = 58, label = 'wall', labelAt = [10, 70] } = {}) {
  const P = [{ k: 'rect', x: x0, y, w: x1 - x0, h: FLOOR - y, rx: 1, c: 'panel', stroke: 'rule', sw: 1.4 }];
  for (let yy = y + 8; yy < FLOOR - 2; yy += 10) P.push({ k: 'line', pts: [[x0, yy + 4], [x1, yy]], w: 1, c: 'rule' });
  if (label) P.push({ k: 'text', at: labelAt, s: label, size: 10, c: 'sub', anchor: 'start', weight: 800 });
  return P;
}
