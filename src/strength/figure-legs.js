/**
 * Extra props and marks for the legs group's technique pictures, on top of
 * the shared engine (figure.js, which stays untouched): a calf highlight,
 * the leg attachment's moving lever, a stair step, a dumbbell seen end-on,
 * and the hanging-foot list for lifts whose feet are off the floor on
 * purpose (leg extension, leg curl, the tucked foot of a one-leg calf
 * raise). Same primitives and color roles as figure.js.
 */
import { gear } from './rig.js';
import { tween } from './tween.js';
import { worn, FLOOR, THICK, joints, body, front, add, sub, mul, unit, lerp2, rad } from './figure.js';

const KIT_W = 2.6;

/** Lime (or amber) highlight on the calf: the back of the near shin. */
export function calf(j, c = 'lime') {
  const own = worn()?.muscle(j, 'calves', c);
  if (own) return own;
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
export function lever({ pivot, pad, post, plate = true, side = 1, both = false }) {
  const d = unit(sub(pad, pivot));
  // the weight peg sticks out of the lever's middle, on the side away from the leg
  const mid = lerp2(pivot, pad, 0.5);
  const horn = add(mid, mul([d[1], -d[0]], -side * 12));
  const p = [];
  if (post) p.push({ k: 'line', pts: [post, pivot], w: 5, c: 'kit' });
  // both: the far peg's plate, a little behind the near one (a peg on each side, loaded the same)
  if (plate && both) p.push({ k: 'circle', at: add(horn, [-4, -4]), r: 9, c: 'panel', stroke: 'far', sw: KIT_W + 0.6 });
  // dark edges: the arm runs along a leg of the same light color, and without them the plate seems to float
  p.push({ k: 'line', pts: [pivot, pad], w: 8, c: 'panel' }, { k: 'line', pts: [pivot, pad], w: 4, c: 'kit' });
  if (plate) p.push({ k: 'line', pts: [mid, horn], w: 6, c: 'panel' }, { k: 'line', pts: [mid, horn], w: 3, c: 'kit' }, { k: 'circle', at: horn, r: 9, c: 'panel', stroke: 'kit', sw: KIT_W + 0.6 }, { k: 'circle', at: horn, r: 2.6, c: 'kit' });
  p.push({ k: 'circle', at: pad, r: 6, c: 'panel', stroke: 'kit', sw: KIT_W });
  p.push({ k: 'circle', at: pivot, r: 3.5, c: 'kit' });
  return p.map((q) => ({ ...q, lever: true })); // lever: hinged to the bench, moved by the leg, not a hand (realism.js)
}

/** A plate held edge-on in the hands (being slid onto a peg): a ring with its 2-inch hole. */
export function plateInHand(at, r = 11) {
  return [{ k: 'circle', at, r, c: 'panel', stroke: 'kit', sw: KIT_W + 0.6 }, { k: 'circle', at, r: 2.6, c: 'none', stroke: 'kit', sw: 1.4 }];
}

/** Where lever() puts the near peg's plate (for a label that points at it). */
export function pegAt({ pivot, pad, side = 1 }) {
  const d = unit(sub(pad, pivot));
  return add(lerp2(pivot, pad, 0.5), mul([d[1], -d[0]], -side * 12));
}

/**
 * The bench with its back pad up (leg extension): a flat seat from x0 to
 * x1 with its top at y, the back pad rising from the seat's back end at
 * deg (85 = the most upright notch) for len, and a frame on two feet.
 */
export function uprightBench({ x0, x1, y, deg = 85, len = 84 }) {
  const legY = FLOOR - 3;
  const p = [];
  for (const x of [x0 + 6, x1 - 12]) p.push({ k: 'line', pts: [[x, y + 7], [x, legY]], w: 5, c: 'kit' }, { k: 'line', pts: [[x - 11, legY], [x + 11, legY]], w: 5, c: 'kit' });
  p.push({ k: 'line', pts: [[x0 + 6, y + 16], [x1 - 12, y + 16]], w: 4, c: 'kit' });
  const tip = [x0 - Math.cos(rad(deg)) * len, y - Math.sin(rad(deg)) * len];
  p.push({ k: 'line', pts: [[x0 + 6, y + 14], lerp2([x0, y], tip, 0.45)], w: 3, c: 'kit' }); // the pad's strut
  p.push({ k: 'cap', a: [x0 - 2, y + 2], b: tip, w: 10, c: 'kit' }, { k: 'cap', a: [x0 - 2, y + 2], b: tip, w: 5, c: 'panel' });
  p.push({ k: 'rect', x: x0, y, w: x1 - x0, h: 8, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
  return p;
}

/** A side handle under a fist (the attachment's built-in handles): a short bar on a stub. */
export function handle(at) {
  return [{ k: 'line', pts: [[at[0], at[1] + 4], [at[0] - 4, at[1] + 12]], w: 3, c: 'kit' }, { k: 'cap', a: [at[0] - 5, at[1] + 2], b: [at[0] + 6, at[1] + 2], w: 4, c: 'kit' }];
}

/** A short grey note with a thin leader line to what it names (kit, not a body part). */
export function kitNote(at, lines, to, { anchor = 'start' } = {}) {
  const P = [];
  if (to) P.push({ k: 'line', pts: [[at[0] + (anchor === 'end' ? -2 : 2), at[1] + 2], to], w: 1.2, c: 'sub' });
  lines.forEach((s, i) => P.push({ k: 'text', at: [at[0], at[1] + i * 11], s, size: 10, c: 'sub', anchor, weight: 800 }));
  return P;
}

/** A stair step: a box from x0 to x1 with its tread at y (to the floor). */
export function step({ x0, x1, y }) {
  return [{ k: 'rect', x: x0, y, w: x1 - x0, h: FLOOR - y, rx: 2, c: 'panel', stroke: 'kit', sw: KIT_W }];
}

/** A dumbbell seen end-on (handle pointing at you): the near head as a ring. */
export function dbEnd(at, { faint = false, r = 9.5 } = {}) {
  const c = faint ? 'far' : 'kit';
  return gear([
    { k: 'circle', at, r, c: 'panel', stroke: c, sw: KIT_W + 0.4 },
    { k: 'circle', at, r: 3, c },
  ], { kind: 'db', at, faint });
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
  for (let i = 0; i <= 40; i++) poses.push(tween(cards.start.pose, far, i / 40));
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
export function tracksInset(x, y, { label = 'hip-width', w = 72, k = 1 } = {}) {
  const W = w * k; // narrower (56) where an arrow needs the room beside it; k enlarges the whole panel
  const H = 84 * k;
  const cx = x + W / 2;
  const Y = (v) => y + v * k;
  const foot = (fx, fy, c) => ({ k: 'cap', a: [fx, fy + 12 * k], b: [fx, fy], w: 8 * k, c });
  const P = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) P.push({ k: 'line', pts: [[cx + s * 10 * k, Y(8)], [cx + s * 10 * k, Y(68)]], w: 1.4, c: 'rule', dash: [3, 3] });
  P.push(foot(cx - 10 * k, Y(14), 'ghost'), foot(cx + 10 * k, Y(14), 'body'), foot(cx - 10 * k, Y(50), 'body'));
  P.push({ k: 'line', pts: [[cx - 10 * k, Y(30)], [cx - 10 * k, Y(41)]], w: 3 * k, c: 'cyan' }, { k: 'poly', pts: [[cx - 10 * k, Y(48)], [cx - 15 * k, Y(40)], [cx - 5 * k, Y(40)]], c: 'cyan' });
  P.push({ k: 'line', pts: [[cx - 10 * k, Y(72)], [cx + 10 * k, Y(72)]], w: 1.6, c: 'cyan' });
  for (const s of [-1, 1]) P.push({ k: 'line', pts: [[cx + s * 10 * k, Y(68)], [cx + s * 10 * k, Y(76)]], w: 1.6, c: 'cyan' });
  P.push({ k: 'text', at: [cx, y + H - 1], s: label, size: k > 1 ? 10 : 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/** The angle a direction points, in degrees on screen. */
const degOf = (d) => (Math.atan2(d[1], d[0]) * 180) / Math.PI;

/**
 * A folded towel on the hips under a hip-thrust bar or dumbbell: a short
 * padded strip lying on the belly side of the hips (r out from the hip
 * joint, the body's surface), so a beginner sees the pad, not bare bar on bone.
 */
export function towel(j, r = 13) {
  const [f, along] = [front(j), unit(sub(j.shoulder, j.hip))];
  return cloth(add(j.hip, mul(f, r)), along, f);
}
/** The towel itself, at a place, lying along one direction with up away from the body: soft, its ends hanging (square ends read as part of the weight). */
export function cloth(at, along, up) {
  const soft = [[-17, -3], [-9, 0], [9, 0], [17, -3]].map(([a, b]) => add(at, add(mul(along, a), mul(up, b))));
  return gear([{ k: 'line', pts: soft, w: 9.4, c: 'bg' }, { k: 'line', pts: soft, w: 6.4, c: 'far' }, { k: 'line', pts: soft, w: 0.9, c: 'bg' }], { kind: 'towel', onHips: true, at, deg: degOf(along) });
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

/**
 * A split stance seen from the front (top-left at x, y; w (60) x 84): the
 * front foot flat on one rail, the back leg bent behind on the other, two
 * cyan rails under the feet. "Feet on railroad tracks, not a tightrope":
 * the feet stay hip-width apart sideways even though one is behind.
 * bench: the back foot is up on a bench (a dim bar behind the back shin).
 */
export function tracksFront(x, y, { w = 68, bench: onBench = true, label = ['railroad tracks', 'not a tightrope'] } = {}) {
  const cx = x + w / 2;
  const floor = y + 56;
  const cap = (a, b, ww, c) => ({ k: 'cap', a, b, w: ww, c });
  const P = [{ k: 'rect', x, y, w, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'line', pts: [[x + 5, floor], [x + w - 5, floor]], w: 1, c: 'rule' });
  // the two rails run from far behind (narrow, up) to the feet (wide, down)
  for (const s of [-1, 1]) P.push({ k: 'line', pts: [[cx + s * 7, y + 40], [cx + s * 14, floor + 9]], w: 2.4, c: 'cyan', dash: [3.5, 2] });
  if (onBench) P.push({ k: 'line', pts: [[x + 6, y + 45], [cx + 1, y + 45]], w: 3.5, c: 'rule' }); // the bench, behind
  // back leg (the picture's left), knee bent, the foot up behind on the bench
  P.push(cap([cx - 6, y + 34], [cx - 10, y + 50], 9, 'far'), cap([cx - 10, y + 50], [cx - 9, y + 44], 7, 'far'));
  // front leg (the right), nearly straight, foot flat on its rail
  P.push(cap([cx + 6, y + 34], [cx + 10, y + 46], 9.5, 'body'), cap([cx + 10, y + 46], [cx + 11, floor - 3], 7.5, 'body'), cap([cx + 9, floor - 1], [cx + 15, floor - 1], 5.5, 'body'));
  // trunk and head (no arms: they would hide the legs)
  P.push(cap([cx, y + 32], [cx, y + 18], 14, 'body'), cap([cx - 8, y + 16], [cx + 8, y + 16], 7.5, 'body'), { k: 'circle', at: [cx, y + 8], r: 5.5, c: 'body' });
  label.forEach((s, i) => P.push({ k: 'text', at: [cx, y + 74 + i * 9], s, size: 8, c: 'cyan', anchor: 'middle', weight: 800 }));
  return P;
}

/** A plain dashed cyan check line (e.g. "front shin about upright") from a to b. */
export const checkLine = (a, b) => [{ k: 'line', pts: [a, b], w: 1.8, c: 'cyan', dash: [3, 2.5] }];

/**
 * A thick pad on the hips (a folded mat or a towel folded several times)
 * under a hip-thrust bar: a padded block on the belly side of the hips,
 * thick enough that the bar never sits on bone.
 */
export function thickPad(j, r = 17, thick = 9) {
  const f = front(j);
  const along = unit(sub(j.shoulder, j.hip));
  const c = add(j.hip, mul(f, r));
  const corner = (a, b) => add(c, add(mul(along, a), mul(f, b)));
  const h = thick / 2;
  return gear([{ k: 'poly', pts: [corner(-17, -h), corner(17, -h), corner(17, h), corner(-17, h)], c: 'panel', stroke: 'kit', sw: 1.8 },
    { k: 'line', pts: [corner(-17, -h / 3), corner(17, -h / 3)], w: 1, c: 'kit' }, { k: 'line', pts: [corner(-17, h / 3), corner(17, h / 3)], w: 1, c: 'kit' }], { kind: 'towel', onHips: true, at: corner(0, 0), deg: degOf(along) });
}

/** An EZ bar seen end-on with a small plate (a 10 lb, about half a 45's size): ring, hub, bar end. */
export function ezEndSmall(at, { faint = false, r = 11, clip = false } = {}) {
  const c = faint ? 'far' : 'kit';
  const P = [
    { k: 'circle', at, r, c: 'none', stroke: c, sw: KIT_W + 0.6 },
    { k: 'circle', at, r: r * 0.55, c: 'none', stroke: 'far', sw: 1.1 },
    { k: 'circle', at, r: 3.2, c },
  ];
  // clip: the spring clip on the sleeve outside the plate, a ring with its two squeeze handles sticking up
  if (clip) P.push({ k: 'circle', at, r: 4.8, c: 'none', stroke: 'cyan', sw: 1.8 }, { k: 'line', pts: [add(at, [-2, -4]), add(at, [-5, -12])], w: 2, c: 'cyan' }, { k: 'line', pts: [add(at, [2, -4]), add(at, [5, -12])], w: 2, c: 'cyan' });
  return gear(P, { kind: 'bar', at, faint });
}

/**
 * The goblet grip seen from the front (top-left at x, y; 70 x 80): a
 * dumbbell standing on end, its top plate resting in two cupped palms
 * (a diamond of thumbs and fingers under the plate), the forearms below.
 */
export function cupInset(x, y) {
  const cx = x + 35;
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P = [{ k: 'rect', x, y, w: 70, h: 80, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'text', at: [cx, y + 12], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  // the dumbbell on end: the top plate stack wide across, the handle, the bottom stack (dim, further down)
  P.push({ k: 'line', pts: [[cx, y + 34], [cx, y + 54]], w: 4, c: 'kit' });
  P.push({ k: 'rect', x: cx - 13, y: y + 54, w: 26, h: 9, rx: 3, c: 'panel', stroke: 'far', sw: KIT_W - 0.6 });
  P.push({ k: 'rect', x: cx - 19, y: y + 19, w: 38, h: 15, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
  // forearms coming up from below, palms cupped under the top plate, thumbs around the handle
  for (const s of [-1, 1]) P.push(cap([cx + s * 22, y + 64], [cx + s * 12, y + 42], 8, 'body'), cap([cx + s * 15, y + 38], [cx + s * 4, y + 37], 8, 'body')); // forearms end above the label
  P.push({ k: 'text', at: [cx, y + 76], s: 'cup the top', size: 8, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * The way off a lying leg curl, seen from above (top-left at x, y; 72 x
 * 84): the lifter face down on the bench (head left, the roller across the
 * bench's right end), the lower legs swung off the bench's side (bright)
 * from where they lay toward the roller (dim), with a cyan arrow. A small
 * ✕ past the roller: never climb down over it. Labels under it.
 */
export function swingOffInset(x, y, { label = ['legs off the side,', 'not past the roller'], w = 72 } = {}) {
  const W = w;
  const kx = w / 72; // a wider panel stretches the drawing sideways
  const X = (v) => x + v * kx;
  const cap = (a, b, ww, c) => ({ k: 'cap', a: [X(a[0]), y + a[1]], b: [X(b[0]), y + b[1]], w: ww, c });
  const P = [{ k: 'rect', x, y, w: W, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'text', at: [x + W / 2, y + 11], s: 'from above', size: 8.5, c: 'text', anchor: 'middle', weight: 800 });
  // the bench pad (long, narrow) and the roller across its right end
  P.push({ k: 'rect', x: X(5), y: y + 22, w: 48 * kx, h: 14, rx: 2, c: 'panel', stroke: 'kit', sw: 1.6 });
  P.push(cap([60, 18], [60, 40], 5, 'kit'));
  // where the legs lay (dim): straight along the bench toward the roller
  P.push(cap([44, 26], [57, 26], 4.5, 'ghost'), cap([44, 32], [57, 32], 4.5, 'ghost'));
  // the lifter from above: head, shoulders, trunk, thighs to the knees at the pad's end
  P.push({ k: 'circle', at: [X(9), y + 29], r: 5, c: 'body' }, cap([15, 22], [15, 36], 6, 'body'), cap([16, 29], [34, 29], 11, 'body'));
  P.push(cap([34, 26], [46, 26], 5.5, 'body'), cap([34, 32], [46, 32], 5.5, 'body'));
  // the lower legs swung off the side (toward the bottom of the panel)
  P.push(cap([46, 26], [42, 52], 4.5, 'body'), cap([46, 32], [48, 56], 4.5, 'body'));
  P.push(...arrowHead([X(56), y + 38], [X(52), y + 55]));
  P.push({ k: 'text', at: [X(67), y + 33], s: '✕', size: 9, c: 'sub', anchor: 'middle', weight: 800 });
  label.forEach((s, i) => P.push({ k: 'text', at: [x + W / 2, y + 70 + i * 9], s, size: 8, c: 'cyan', anchor: 'middle', weight: 800 }));
  return P;
}

/** A short curved cyan arrow from a to b (small, for insets). */
function arrowHead(a, b) {
  const d = unit(sub(b, a));
  const n = [-d[1], d[0]];
  const tip = b;
  const base = sub(b, mul(d, 5));
  return [{ k: 'line', pts: [a, base], w: 2, c: 'cyan' }, { k: 'poly', pts: [tip, add(base, mul(n, 3.5)), add(base, mul(n, -3.5))], c: 'cyan' }];
}

/**
 * Where the dumbbells start: their SelectTech cradle on the floor (x0 its
 * left end, w wide), dim, with a dim dumbbell resting in it, a grey name
 * under it ("cradles"), and a cyan arrow from the cradle to where the
 * dumbbells go down beside the feet (to). Fix list r7: riders read a pick-up
 * off the floor as rep 1 unless the card says where the weights come from.
 */
export function cradleTo(x0, to, { w = 40, label = 'cradles', bow = -14, labelAt = null } = {}) {
  const top = FLOOR - 12;
  const P = gear([{ k: 'rect', x: x0, y: top, w, h: 12, rx: 2, c: 'panel', stroke: 'far', sw: KIT_W }], { kind: 'cradle', still: true });
  const mid = [x0 + w / 2, top - 4];
  const half = Math.min(10, w / 2 - 6);
  P.push({ k: 'line', pts: [[mid[0] - half, mid[1]], [mid[0] + half, mid[1]]], w: 3.5, c: 'ghost' });
  for (const s of [-1, 1]) P.push({ k: 'rect', x: mid[0] + s * (half + 2.5) - 2.5, y: mid[1] - 8, w: 5, h: 16, rx: 1, c: 'panel', stroke: 'ghost', sw: KIT_W });
  const t = labelAt ?? [x0 + w / 2, FLOOR + 13]; // under the floor line, clear of the arrow
  P.push({ k: 'text', at: t, s: label, size: 10, c: 'sub', anchor: 'middle', weight: 800 });
  if (to) {
    const a = [mid[0] + (to[0] < mid[0] ? -half - 2 : half + 2), mid[1] - 12];
    const pts = [];
    const ctl = [(a[0] + to[0]) / 2, Math.min(a[1], to[1]) + bow];
    for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([(1 - u) ** 2 * a[0] + 2 * u * (1 - u) * ctl[0] + u * u * to[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * ctl[1] + u * u * to[1]]); }
    const tail = pts[pts.length - 2];
    const d = unit(sub(to, tail));
    const n = [-d[1], d[0]];
    const base = sub(to, mul(d, 7));
    P.push({ k: 'line', pts: [...pts.slice(0, -2), base], w: 3, c: 'cyan' }, { k: 'poly', pts: [to, add(base, mul(n, 5)), add(base, mul(n, -5))], c: 'cyan' });
  }
  return P;
}
