/**
 * Extra drawing parts for the arm lifts (curls and lateral raises), kept out
 * of the shared figure.ts so other builders' moves can't be disturbed.
 *
 * - Working-muscle marks figure.ts doesn't have: biceps and side delts.
 *   card.ts only draws figure.ts muscles, so arm moves list no `muscles`
 *   and draw these lime marks from each card's `extra` instead.
 * - A front view: lateral raises move out to the side, which a side-on
 *   figure can't show. frontBody() repaints the dim far limbs bright, so a
 *   figure posed with the hip and shoulder on one vertical line, one arm and
 *   one leg each side, reads as a person facing you.
 * - Kit seen from new angles: a dumbbell end-on (the plate face, for curls
 *   with palms up and raises seen from the front), a band from under the
 *   foot to the hand, a door frame to lean away from, a preacher pad.
 */
import { gear, unmarked } from './rig.ts';
import { worn, body, arrow, dumbbell, front, ezFront, leg, arm, add, sub, mul, unit, lerp2, FLOOR } from './figure.ts';
import type { Mark } from './figure.ts';

const KIT_W = 2.6;

/** Lime biceps on the front of the upper arm (side: 'near' | 'far'). */
export function biceps(j, side = 'near', c = 'lime') {
  const own = worn()?.muscle(j, 'biceps', c, side);
  if (own) return own;
  const s = j[side];
  const d = unit(sub(s.elbow, j.shoulder));
  // the front of the arm: the side the forearm folds toward
  const toWrist = sub(s.wrist, s.elbow);
  const n0 = [-d[1], d[0]];
  const n = (n0[0] * toWrist[0] + n0[1] * toWrist[1]) >= 0 ? n0 : mul(n0, -1);
  const off = mul(n, 2.4);
  return [{ k: 'cap', a: add(lerp2(j.shoulder, s.elbow, 0.32), off), b: add(lerp2(j.shoulder, s.elbow, 0.84), off), w: 6, c }];
}

/** Lime side delt: a cap over the top of the shoulder, along the upper arm. */
export function delt(j, side = 'near', c = 'lime') {
  const own = worn()?.muscle(j, 'side-delts', c, side);
  if (own) return own;
  const s = j[side];
  return [{ k: 'cap', a: lerp2(j.shoulder, s.elbow, 0.08), b: lerp2(j.shoulder, s.elbow, 0.34), w: 9, c }];
}

/**
 * The figure seen from the front: the far arm and leg repainted in the near
 * color (both sides are equally close to you), with the same navy edge.
 */
export function frontBody(j, { arms = true, legs = true, shoulders = true }: { arms?: boolean; legs?: boolean; shoulders?: boolean } = {}) {
  const f = body(j);
  const bright = (list) => [
    ...list.map((p) => (p.k === 'cap' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, r: p.r + 1.75, c: 'bg' })),
    ...list.map((p) => ({ ...p, c: 'body' })),
  ];
  return [...(legs ? bright(f.farLeg) : []), ...(arms ? bright(f.farArm) : []), ...(shoulders ? yoke(j) : [])];
}

/** A shoulder yoke, so the arms leave the body at the shoulders, not the neck. */
export function yoke(j) {
  return [{ k: 'cap', a: add(j.shoulder, [-11, 5]), b: add(j.shoulder, [11, 5]), w: 13, c: 'body' }];
}

/** Amber shrug marks: small arrows up off each shoulder toward the ears (len: their length, shorter where the title bar is close). */
export function shrug(j, sides = [-1, 1], { len = 20 }: { len?: number } = {}) {
  return sides.flatMap((s) => arrow(add(j.shoulder, [s * 15, -4]), add(j.shoulder, [s * 15, -4 - len]), { c: 'amber', w: 3 }));
}

/**
 * A dumbbell seen end-on: the plate face, as when the handle points at you
 * (a curl with palms up from the side, a raise from the front). The fist
 * drawn over it holds the handle.
 */
export function dbEnd(at, { faint = false, size = 1 }: { faint?: boolean; size?: number } = {}) {
  const w = 17 * size;
  const h = 19 * size;
  return gear([
    { k: 'rect', x: at[0] - w / 2, y: at[1] - h / 2, w, h, rx: 5 * size, c: 'panel', stroke: faint ? 'far' : 'kit', sw: KIT_W },
    { k: 'rect', x: at[0] - w / 2 + 3.5, y: at[1] - h / 2 + 3.5, w: w - 7, h: h - 7, rx: 3, c: 'none', stroke: 'far', sw: 1.1 },
  ], { kind: 'db', at, faint, yaw: 90 });
}

/** A band from under the foot (at) to the hand: straight when it is stretched (bow 0), a gentle curve when slack. */
export function bandLine(a, b, { bow = 3, faint = false }: { bow?: number; faint?: boolean } = {}) {
  const d = sub(b, a);
  const mid = add(lerp2(a, b, 0.5), mul(unit([-d[1], d[0]]), bow));
  const pts = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return add(add(mul(a, (1 - t) ** 2), mul(mid, 2 * t * (1 - t))), mul(b, t * t));
  });
  // a navy edge parts the band from the leg it runs past
  return [...(faint ? [] : [{ k: 'line', pts, w: 7, c: 'bg', band: true }]), { k: 'line', pts, w: 4, c: faint ? 'far' : 'kit', band: true }];
}

/** The band's middle flat under the shoes (x0..x1), on the floor. */
export function bandUnderfoot(x0, x1) {
  return [{ k: 'line', pts: [[x0, FLOOR - 1.5], [x1, FLOOR - 1.5]], w: 3, c: 'kit' }];
}

/** A door frame (the jamb, side-on) from y top to the floor at x. */
export function doorFrame(x, top = 40) {
  return [
    { k: 'rect', x: x - 4, y: top, w: 8, h: FLOOR - top, rx: 1.5, c: 'panel', stroke: 'kit', sw: KIT_W },
    { k: 'line', pts: [[x + 4, top], [x + 18, top]], w: 3, c: 'kit' },
  ];
}

/**
 * Preacher pad on its post: a pad sloping down toward +x, its top edge from
 * a (high, near the chest) to b (low, toward the hands), on a post at px.
 * back: its lower corner on the chest side, so it stands in front of the
 * chest instead of cutting into it.
 */
export function preacherPad(a, b, px, { post = true, cushion = true, thick = 13, back = null }: { post?: boolean; cushion?: boolean; thick?: number; back?: any } = {}) {
  const d = unit(sub(b, a));
  const n = [d[1], -d[0]]; // up side of the pad
  const under = (p) => add(p, mul(n, -thick));
  const foot = FLOOR - 3;
  const midUnder = under(lerp2(a, b, 0.55));
  return [
    ...(post ? [
      { k: 'line', pts: [[px, midUnder[1]], [px, foot]], w: 5, c: 'kit' },
      { k: 'line', pts: [[px - 13, foot], [px + 13, foot]], w: 5, c: 'kit' },
      { k: 'line', pts: [midUnder, [px, midUnder[1]]], w: 4, c: 'kit' },
    ] : []),
    ...(cushion ? [{ k: 'poly', pts: [a, b, under(b), back ?? under(a)], c: 'panel', stroke: 'kit', sw: KIT_W }] : []),
  ];
}

/** Small grey words in the picture (e.g. "front view"). */
export function note(at, s, { anchor = 'start', c = 'sub' }: { anchor?: string; c?: string } = {}) {
  return [{ k: 'text', at, s, size: 9, c, anchor, weight: 700 }];
}


/**
 * A standing side-on pose for curls: feet hip-width under the hips, knees
 * soft, the near hand at wrist and the far hand a little behind it (farOff).
 * Arms bend with the elbow down and back (bend 1), the way a curl folds.
 */
export function standSide(wrist, { hip = [101, 98], lean = 0, head = 0, farOff = [-3, -1], upper }: { hip?: any; lean?: number; head?: number; farOff?: any; upper?: any } = {}) {
  return {
    hip, lean, head, ...(upper === undefined ? {} : { upper }),
    legs: { near: leg([103, 177], 0, -1), far: leg([99, 177], 0, -1) },
    arms: { near: arm(wrist, 1), far: arm(add(wrist, farOff), 1) },
  };
}

/**
 * A dumbbell in a hand, its handle across the palm: drawn square to the
 * forearm, the way a fist holds it. yaw turns the handle to point at you
 * (palms up: you see its end); 0 shows it whole (palms facing in, the
 * hammer grip).
 */
export function dbInHand(j, side = 'near', { scale = 1, yaw = 0, faint }: { scale?: number; yaw?: number; faint?: any } = {}) {
  const s = j[side];
  const d = sub(s.wrist, s.elbow);
  const deg = (Math.atan2(d[1], d[0]) * 180) / Math.PI + 90;
  return dumbbell(s.wrist, { deg, scale, yaw, faint: faint ?? side === 'far' });
}
/** How far a palms-up curl turns the handle toward you: the end shows, with a little of the far head behind it. */
export const PALMS_UP = 78;

/**
 * A small front-view panel showing the grip (top-left at x, y): two
 * dumbbells as they hang at your sides. grip 'forward' (palms forward,
 * handles left to right), 'in' (palms facing in, the plate faces you) or
 * 'down' (palms back, knuckles forward). label is the cyan words under it.
 */
export function gripInset(x, y, grip, label) {
  const w = 78;
  const h = 62;
  const cx = x + w / 2;
  const cy = y + 33;
  const P: Mark[] = [{ k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) {
    const at = [cx + s * 20, cy];
    if (grip === 'in') P.push(...unmarked(dbEnd(at, { size: 0.9 })), { k: 'rect', x: at[0] - 3, y: at[1] - 7, w: 6, h: 14, rx: 2.5, c: 'body' });
    else {
      P.push(...unmarked(dumbbell(at, { scale: 0.75, inset: true })));
      P.push({ k: 'rect', x: at[0] - 4.5, y: at[1] - 5, w: 9, h: 10, rx: 3.5, c: 'body' });
      // knuckles: a thin line on the side you see (palms forward shows fingers, palms back shows knuckles)
      P.push({ k: 'line', pts: [[at[0] - 3.5, at[1] + (grip === 'down' ? -2 : 2)], [at[0] + 3.5, at[1] + (grip === 'down' ? -2 : 2)]], w: 1.2, c: 'bg' });
    }
  }
  P.push({ k: 'text', at: [cx, y + 13], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + 56], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * Where the hand is in a standing curl with the forearm at angle deg (on
 * screen: 90 = hanging, 0 = level forward, -55 = at the shoulder), the
 * elbow fixed by the ribs: the hand travels on a circle about the elbow.
 */
export function curlHand(deg, { shoulder = [101, 50], upperDeg = 4 }: { shoulder?: any; upperDeg?: number } = {}) {
  const elbow = add(shoulder, [28 * Math.sin((upperDeg * Math.PI) / 180), 28 * Math.cos((upperDeg * Math.PI) / 180)]);
  return add(elbow, [27 * Math.cos((deg * Math.PI) / 180), 27 * Math.sin((deg * Math.PI) / 180)]);
}

/**
 * A small front-view panel (top-left at x, y): both feet on the middle of
 * the band, an end rising to each hand. label is the cyan words under it.
 */
export function bandInset(x, y, label) {
  const cx = x + 39;
  const P: Mark[] = [{ k: 'rect', x, y, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) {
    P.push({ k: 'cap', a: [cx + s * 8, y + 22], b: [cx + s * 8, y + 42], w: 7, c: 'body' }); // shin
    P.push({ k: 'cap', a: [cx + s * 8, y + 44], b: [cx + s * 13, y + 44], w: 5, c: 'body' }); // shoe
    P.push(...bandLine([cx + s * 6, y + 47], [cx + s * 27, y + 20], { bow: s * 4 }));
    P.push({ k: 'circle', at: [cx + s * 27, y + 19], r: 4, c: 'body' }); // hand
  }
  P.push({ k: 'line', pts: [[cx - 12, y + 47.5], [cx + 12, y + 47.5]], w: 3, c: 'kit' });
  P.push({ k: 'text', at: [cx, y + 12], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + 58], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * A small view from above of a standing raise (top-left at x, y; 72 x 74):
 * head and shoulders, the arms out deg in front of straight-out (the
 * scapular plane, easier on the shoulder), straight-out arms dim behind.
 * The lifter faces down the panel (a nose mark points that way).
 */
export function planeInset(x, y, deg = 30, { label = 'from above' }: { label?: string } = {}) {
  const W = 72;
  const H = 74;
  const cx = x + W / 2;
  const sy = y + 28;
  const L = 22;
  const rad = (d) => (d * Math.PI) / 180;
  const P: Mark[] = [{ k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  // straight out to the sides: a dashed line for comparison
  P.push({ k: 'line', pts: [[x + 4, sy], [x + W - 4, sy]], w: 1.5, c: 'far', dash: [3, 2] });
  P.push({ k: 'cap', a: [cx - 13, sy], b: [cx + 13, sy], w: 12, c: 'body' });
  for (const s of [-1, 1]) P.push({ k: 'cap', a: [cx + s * 13, sy], b: [cx + s * (13 + L * Math.cos(rad(deg))), sy + L * Math.sin(rad(deg))], w: 6, c: 'body' });
  P.push({ k: 'circle', at: [cx, sy], r: 7, c: 'body', stroke: 'bg', sw: 1.2 });
  P.push({ k: 'poly', pts: [[cx - 3.5, sy + 6], [cx + 3.5, sy + 6], [cx, sy + 12]], c: 'body' }); // nose: the way the lifter faces
  const sh = [cx + 13, sy];
  const r = 19;
  P.push({ k: 'line', pts: Array.from({ length: 7 }, (_, i) => [sh[0] + Math.cos(rad((deg * i) / 6)) * r, sh[1] + Math.sin(rad((deg * i) / 6)) * r]), w: 2.2, c: 'cyan' });
  P.push({ k: 'text', at: [sh[0] + 8, sy + 26], s: `${deg}°`, size: 10, c: 'cyan', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [cx, y + 12], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + H - 6], s: 'a bit forward', size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * EZ bar seen end-on with a light plate (5 or 10 lb, about 8-9 in across):
 * a small ring, so a curl picture doesn't read as a heavy lift.
 */
export function ezLight(at, { faint = false }: { faint?: boolean } = {}) {
  const c = faint ? 'far' : 'kit';
  return gear([
    { k: 'circle', at, r: 10.5, c: 'none', stroke: c, sw: KIT_W + 0.6 },
    { k: 'circle', at, r: 6.5, c: 'none', stroke: 'far', sw: 1.1 },
    { k: 'circle', at, r: 3.2, c },
  ], { kind: 'bar', at, faint });
}

/**
 * A hammer-curl dumbbell (palms facing in), whole from the side: square to
 * the forearm all the way up. (It used to stay upright from forearm-level
 * on, which no wrist can do: it ended up lying along the forearm.)
 */
export const hammerDb = (j, side = 'near', opts = {}) => dbInHand(j, side, opts);

/** A light fixed dumbbell (8 or 15 lb) seen end-on: a small plate face. */
export const lightDb = (at) => dbEnd(at, { size: 1.1 });

/**
 * Picking the EZ bar up off the end of the bench (and setting it back):
 * the bar rests across the end of the bench pad; the lifter stands close
 * (shins near the bench end, so the bar is close), bends the knees and
 * sits the hips back with a flat back, arms straight down to it, the way a
 * deadlift starts (fix list r3: knees bend to take the bar, never a
 * stiff-legged reach to bench height; r4: "bar close", the REP bench pad
 * running off the picture so it reads as the bench, not a post stand).
 */
export const PICK_BENCH = { x0: 132, x1: 199, y: 138 };
export const PICK_BAR = [140, 135];
export function pickupPose(wrist = PICK_BAR) {
  return {
    hip: [94, 119], lean: 45, head: -14,
    legs: { near: leg([106, 177], 0, -1), far: leg([102, 177], 0, -1) },
    arms: { near: arm(wrist, 1), far: arm(add(wrist, [-2, 0]), 1) },
  };
}

/**
 * Picking dumbbells up off the end of the bench pad (and setting them
 * back): the same stand-close, knees-bent, back-flat pick-up as the EZ bar
 * (fix list r4 Global 4: curls that start standing show the pick-up and
 * finish by setting the weights down). Off the bench, not the floor: this
 * figure's arms are short for its legs, so every floor pick-up tried drew
 * a crouched blob a beginner couldn't read (five poses, round 4), and one
 * habit for the bar and the dumbbells is simpler. DB_ON_BENCH is the hand
 * on a dumbbell lying on the pad; dbFlat draws it level there.
 */
export const DB_ON_BENCH = [150, 130];
export function dbPickPose(wrist = DB_ON_BENCH) {
  return {
    hip: [100, 112], lean: 45, head: -14,
    legs: { near: leg([110, 177], 0, -1), far: leg([106, 177], 0, -1) },
    arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) },
  };
}
export const dbFlat = (j, side = 'near') => dumbbell(j[side].wrist, { faint: side === 'far' });

/**
 * A front-view panel of the EZ bar with its spring clips (top-left at x, y;
 * 92 x 72): one plate each side and a spring clip pushed against each
 * plate's outside (a coil round the bar, two handles in a V), ringed cyan
 * and named. Beginners asked what "clips" are and how they go on (round 4),
 * so the words say "clip" under each and "one on each end".
 */
export const CLIPS_W = 92;
export function clipsPanel(x, y) {
  const w = CLIPS_W;
  const cx = x + w / 2;
  const cy = y + 35;
  const h = 44;
  const z = 3;
  const bar = [[cx - h, cy], [cx - h * 0.42, cy], [cx - h * 0.3, cy - z], [cx - h * 0.18, cy + z], [cx - h * 0.06, cy],
    [cx + h * 0.06, cy], [cx + h * 0.18, cy + z], [cx + h * 0.3, cy - z], [cx + h * 0.42, cy], [cx + h, cy]];
  const P: Mark[] = [{ k: 'rect', x, y, w, h: 72, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, { k: 'line', pts: bar, w: 3, c: 'kit' }];
  for (const s of [-1, 1]) {
    const px = cx + s * 20;
    P.push({ k: 'rect', x: px - 3, y: cy - 14, w: 6, h: 28, rx: 2, c: 'panel', stroke: 'kit', sw: 2 }); // the plate
    const kx = cx + s * 31; // the clip, hard against the plate's outside
    P.push({ k: 'circle', at: [kx, cy - 2], r: 9.5, c: 'none', stroke: 'cyan', sw: 1.8 });
    P.push({ k: 'line', pts: [[kx - s * 1, cy - 4], [kx - s * 4, cy - 12]], w: 2, c: 'kit' }); // handles in a V
    P.push({ k: 'line', pts: [[kx + s * 1, cy - 4], [kx + s * 4, cy - 12]], w: 2, c: 'kit' });
    P.push({ k: 'rect', x: kx - 3, y: cy - 5, w: 6, h: 10, rx: 1.5, c: 'kit' }); // the coil round the bar
    for (const dy of [-2, 1]) P.push({ k: 'line', pts: [[kx - 3, cy + dy], [kx + 3, cy + dy]], w: 0.9, c: 'bg' });
    P.push({ k: 'text', at: [kx, cy + 23], s: 'clip', size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  }
  P.push({ k: 'text', at: [cx, y + 12], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + 68], s: 'one on each end', size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * A front-view panel of the EZ bar grip (top-left at x, y; 78 x 70): the
 * bar with both hands on its outer angles (the bends farther from the
 * middle, about shoulder-width), each hand ringed cyan, and two lines
 * of words: which bend (bends: 'outer bends' for ez-curl, fix list r5),
 * then the palms. Fix list r2: "which bend" was the question the old panel
 * left open.
 */
export function ezGripPanel(x, y, palms, { bends = 'outer angles' }: { bends?: string } = {}) {
  const w = 78;
  const cx = x + w / 2;
  const cy = y + 32;
  const bw = 70;
  const P: Mark[] = [{ k: 'rect', x, y, w, h: 70, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...ezFront(cx, cy, bw, { hands: false })];
  for (const s of [-1, 1]) {
    const hx = cx + s * (bw / 2) * 0.3;
    P.push({ k: 'rect', x: hx - 5.5, y: cy - 7.5, w: 11, h: 14, rx: 4, c: 'body', stroke: 'cyan', sw: 1.8 });
  }
  P.push({ k: 'text', at: [cx, y + 12], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + 56], s: bends, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [cx, y + 66], s: palms, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * A small front-view panel of the hammer grip at the top of the curl
 * (top-left at x, y; 78 x 62): two forearms upright, each dumbbell standing
 * on end in the fist like a hammer, a thumb on top. Fix list r6: the coach
 * read the side-view dumbbells as palms down, so the Top and Down cards
 * also say the grip from the front, the way the Start card's panel does.
 */
export function hammerInset(x, y, label = 'thumbs up') {
  const w = 78;
  const cx = x + w / 2;
  const cy = y + 31;
  const P: Mark[] = [{ k: 'rect', x, y, w, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) {
    const hx = cx + s * 20;
    P.push({ k: 'cap', a: [hx, cy + 4], b: [hx, y + 46], w: 7, c: 'body' }); // forearm, upright, below the fist
    P.push({ k: 'line', pts: [[hx, cy - 11], [hx, cy + 11]], w: 3, c: 'kit' }); // handle, standing on end
    for (const dy of [-12.5, 12.5]) P.push({ k: 'rect', x: hx - 7, y: cy + dy - 2.5, w: 14, h: 5, rx: 1.5, c: 'panel', stroke: 'kit', sw: 1.8 });
    P.push({ k: 'rect', x: hx - 4, y: cy - 4, w: 8, h: 9, rx: 3, c: 'body' }); // fist round the handle
    P.push({ k: 'cap', a: [hx - s * 2, cy - 3], b: [hx - s * 2, cy - 7.5], w: 3, c: 'body' }); // thumb on top
  }
  P.push({ k: 'text', at: [cx, y + 13], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  P.push({ k: 'text', at: [cx, y + 57], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}
