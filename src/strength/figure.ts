/**
 * The shared drawing engine for lift technique pictures: a parametric body,
 * the home kit (bench, dumbbell, EZ bar, band), and marks (arrows, measures,
 * depth lines). Everything returns plain primitives ({k: 'cap' | 'line' |
 * 'poly' | 'circle' | 'rect' | 'text', ...}) in a 200-wide view box, so one
 * list feeds the page's SVG (card.ts) and the PNG review frames
 * (tools/strength/frames.mts). One lift's poses and words live in its own
 * file under moves/ (docs/strength-moves.md); nothing lift-specific is here.
 *
 * The figure: a pose gives the hip, the torso lean and where the hands and
 * feet go; two-link inverse kinematics places knees and elbows, so every
 * limb keeps its length in every frame (tests pin this). Near-side limbs
 * bright, far-side limbs dim, ghosts (where you came from) dimmer still.
 *
 * Colors, one job each (theme.css tokens): lime = the muscle doing the work,
 * cyan = the plan (which way, how fast, how deep), amber = the mistake.
 */

import { gear } from './rig.ts';

/** One mark of a picture, drawn by its kind (figure.ts): a line or an outline (pts), a limb (cap: a to b), a circle, a box, a word. */
export type Mark = {
  k: string, c?: string, w?: number, pts?: number[][], a?: number[], b?: number[], at?: number[], r?: number, x?: number, y?: number, h?: number, rx?: number, ry?: number,
  lead?: boolean, s?: string, size?: number, anchor?: string, weight?: number, stroke?: string, sw?: number, dash?: string|number|number[], cap?: string, d?: string, o?: number, deg?: number,
};

/** One leg, one arm, of a pose: where it ends, which way its hinge goes. */
type Leg = { ankle: number[], foot: number, bend: number, free?: boolean };
type Arm = { wrist: number[], bend: number, free?: boolean, press?: Parameters<typeof openArm>[3], elbow?: number[] };
/** How a body stands, lies or sits, as a move file writes it (what each number means: joints). */
export type Pose = {
  hip: number[], lean: number, head?: number, upper?: number, face?: number, edge?: number[], nod?: number, round?: number, legs: { near: Leg, far: Leg }, arms: { near: Arm, far: Arm },
};

/** How a body is to be drawn, past where its joints are. */
export type Told = {
  tone?: string, tuck?: boolean, c?: string, facing?: boolean|object, band?: object|null, grip?: string, bar?: object|null,
  load?: { near?: Mark[], far?: Mark[] }|null, motion?: { sec: number, at: (sec: number) => ReturnType<typeof joints> }|null,
};

/** Segment lengths in view-box units (floor at y 182). */
export const SEG = { torso: 24, neck: 15, thigh: 40, shin: 40, foot: 15, upper: 28, fore: 27 };
/** Thickness of each body part: the silhouette. */
export const THICK = { torso: 25, neck: 10, head: 10.5, thigh: 16, shin: 12, foot: 7, upper: 11, fore: 9, fist: 5.5 };
export const FLOOR = 182;
/**
 * How far each hinge may bend, in degrees of flexion seen from the side (+ = the
 * way the joint folds; a small minus is a straightened, locked joint). Elbows and
 * knees are solved inside these (joints); test/strength/joints.test.ts and the
 * figure tests check every card, rep frame and way-in frame against them.
 */
export const JOINT_LIMITS = { knee: [-5, 160], elbow: [-8, 155] };
/** How far a foot may turn off its shin, in degrees (90 = flat under a straight leg, 0 = toes pointed, more = toes pulled up). */
export const ANKLE_LIMITS = [-12, 145];

/** Role -> theme token and its night hex (the PNG frames use the hex). */
export const PALETTE = {
  bg: ['--bg', '#040a16'],
  panel: ['--panel-solid', '#0a1428'],
  body: ['--strong', '#dbe4f2'],
  far: ['--muted', '#6f81a3'],
  ghost: ['--fig-ghost', '#26365a'],
  kit: ['--text', '#c8d3e6'],
  rule: ['--muted', '#6f81a3'],
  text: ['--strong', '#dbe4f2'],
  sub: ['--muted', '#6f81a3'],
  lime: ['--mark-lime', '#c6ff3d'],
  cyan: ['--mark-cyan', '#22d3ee'],
  amber: ['--warn', '#e09a1c'],
  ink: ['--on-bright', '#0b0f1a'],
  mood: ['--muted', '#6f81a3'], // the ink figure's headband: the color of the shorts, so it never reads as hair and never as a warning
  risk: ['--bad', '#f0524a'], // the joint a mistake puts at risk, and nothing else
};

/** Body parts a cue may point at. */
export const PARTS = ['head', 'chest', 'back', 'hips', 'glutes', 'knee', 'foot', 'heel', 'hands', 'elbow', 'shoulder', 'shin', 'thigh'];

export const rad = (d) => (d * Math.PI) / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const len = (a) => Math.hypot(a[0], a[1]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** Direction of a lean angle: 0 = straight up, 90 = toward +x. */
const dirOf = (deg) => [Math.sin(rad(deg)), -Math.cos(rad(deg))];

/** Pose helpers for move files: a leg (ankle, foot angle, knee side) and an arm. */
export const leg = (ankle, foot, bend) => ({ ankle, foot, bend });
export const arm = (wrist, bend) => ({ wrist, bend });

/**
 * Two-link inverse kinematics: from root a toward target, links l1 and l2,
 * the middle joint bent to one side (bend +1 or -1). An out-of-reach target
 * is clamped along the line, so limbs never stretch (tests flag a clamp:
 * a foot or hand that misses its mark).
 */
export function ik(a, target, l1, l2, bend, maxFlex = 180) {
  const v = sub(target, a);
  // the tightest fold a joint can make (maxFlex degrees of flexion) sets the nearest reach
  const near = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(rad(maxFlex)));
  const d = Math.min(Math.max(len(v), Math.abs(l1 - l2) + 0.01, near), l1 + l2 - 0.01);
  const u = unit(v);
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  const mid = add(add(a, mul(u, x)), mul([-u[1], u[0]], h * bend));
  return [mid, add(a, mul(u, d))];
}

/**
 * An arm that opens out of the side view, solved in depth. z runs out from the
 * shoulder joint to the lifter's own side; it isn't drawn, but it is why the
 * upper arm looks shorter than it is. A side view on its own can't tell elbows
 * at the ribs from elbows out, so a press says how far they open:
 *   open  degrees between the upper arm and the torso at the bottom (0 along the ribs, 90 a T)
 *   dip   degrees the elbow drops behind the body there
 *   k     how far down the rep is, 0..1; the hand goes straight from over the shoulder to the bottom
 *   top   [up, out]: how high over the shoulder joint, and how far out, the hand starts
 * The forearm stays upright from the side the whole way, so the elbow is right under the hand.
 * */
function openArm(shoulder, torso, face, { open, dip = 0, k = 1, top = [54.7, 2], nudge = [0, 0] }): { elbow: number[], wrist: number[], z: { elbow: number, wrist: number } } {
  const [t, o, d] = [unit(torso), rad(open), rad(dip)];
  const belly = mul([-t[1], t[0]], face);
  const flat = Math.cos(o); // the angle to the torso is the whole angle, the drop included
  const out = Math.sqrt(Math.max(1 - flat ** 2 - Math.sin(d) ** 2, 0));
  const low = [0, 1].map((i) => (-t[i] * flat - belly[i] * Math.sin(d)) * SEG.upper);
  const hand = [lerp(0, low[0], k), lerp(-top[0], low[1] - SEG.fore, k), lerp(top[1], out * SEG.upper, k)];
  // right under the hand from the side: where the two circles of upper arm and forearm meet, the outer one of the two
  const r = Math.sqrt(Math.max(SEG.upper ** 2 - hand[0] ** 2, 0));
  const D = Math.min(Math.hypot(hand[1], hand[2]), r + SEG.fore - 0.01);
  const x = (D * D + r * r - SEG.fore ** 2) / (2 * D);
  const h = Math.sqrt(Math.max(r * r - x * x, 0));
  const [uy, uz] = [hand[1] / Math.hypot(hand[1], hand[2]), hand[2] / Math.hypot(hand[1], hand[2])];
  const elbow = [hand[0], uy * x + uz * h, uz * x - uy * h];
  const at = (v) => add(add(shoulder, [v[0], v[1]]), nudge);
  return { elbow: at(elbow), wrist: at([hand[0], uy * D]), z: { elbow: elbow[2], wrist: uz * D } };
}

/** How far a foot is turned off its shin, in degrees (ANKLE_LIMITS). */
export function footOff(foot, knee, ankle, face) {
  const shin = (Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]) * 180) / Math.PI;
  return ((((shin - foot) * face) % 360) + 540) % 360 - 180;
}

/**
 * The way a foot points (degrees on screen), given its shin: a foot drawn
 * backward (toes under the bench, lying down) is turned to face the right
 * way, and one bent too far stops at the ankle's limit (ANKLE_LIMITS).
 */
export function footAngle(foot, knee, ankle, face) {
  const [lo, hi] = ANKLE_LIMITS;
  const ok = (deg) => { const d = footOff(deg, knee, ankle, face); return d >= lo && d <= hi; };
  if (ok(foot)) return foot;
  const d = footOff(foot, knee, ankle, face);
  if ((d < -45 || d > 165) && ok(180 - foot)) return 180 - foot;
  return foot + face * (d - (d > hi || d < -90 ? hi : lo)); // to the nearer limit
}

/**
 * Joint positions for a pose.
 * pose: { hip, lean, upper?, head?, face?, legs: {near, far}, arms: {near, far} }
 *   lean/upper: lower and upper torso angle (deg from vertical, + = toward +x)
 *   head: head angle relative to the upper torso
 *   face: +1 the belly faces +x when upright, -1 mirrored
 *   leg: { ankle, foot (deg on screen: 0 = +x, 90 = down), bend }; arm: { wrist, bend }
 */
export function joints(pose: Pose) {
  const face = pose.face ?? 1;
  const hip = pose.hip;
  const mid = add(hip, mul(dirOf(pose.lean), SEG.torso));
  const shoulder = add(mid, mul(dirOf(pose.upper ?? pose.lean), SEG.torso));
  const head = add(shoulder, mul(dirOf((pose.upper ?? pose.lean) + (pose.head ?? 0) * face), SEG.neck));
  const limb = (side) => {
    const L = pose.legs[side];
    const A = pose.arms[side];
    // A knee and an elbow only hinge one way (JOINT_LIMITS): the side comes from the facing, not the move
    // file, so a pose can't bend a joint backward. A limb out of the side-view plane (free: true, like an
    // arm raised out to the side) keeps its own bend.
    const [knee, ankle] = ik(hip, L.ankle, SEG.thigh, SEG.shin, L.free ? L.bend : -face, JOINT_LIMITS.knee[1]);
    const foot = footAngle(L.foot, knee, ankle, face);
    const fd = [Math.cos(rad(foot)), Math.sin(rad(foot))];
    // elbow: set by tween.ts while an arm swings out of the side view (it looks shorter, its elbow coming at you)
    const opened = A.press && !A.elbow ? openArm(shoulder, sub(shoulder, mid), face, A.press) : null;
    const [elbow, wrist] = opened ? [opened.elbow, opened.wrist] : A.elbow ? [A.elbow, A.wrist] : ik(shoulder, A.wrist, SEG.upper, SEG.fore, A.free ? A.bend : face, JOINT_LIMITS.elbow[1]);
    return { knee, ankle, toe: add(ankle, mul(fd, SEG.foot)), heel: add(ankle, mul(fd, -4)), foot, elbow, wrist, ...(opened ? { z: opened.z, open: A.press.open } : {}) };
  };
  return { face, hip, mid, shoulder, head, near: limb('near'), far: limb('far') };
}

/** From a point to the segment a-b. */
const toSeg = (p, a, b) => { const d = sub(b, a); const t = Math.min(Math.max(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2), 0), 1); return len(sub(p, add(a, mul(d, t)))); };
/** How far a point is from the near leg's surface (under 0: inside it). */
export const legGap = (j, w) => Math.min(toSeg(w, j.hip, j.near.knee) - THICK.thigh / 2, toSeg(w, j.near.knee, j.near.ankle) - THICK.shin / 2);

/** The belly side of the torso (unit vector). */
export function front(j) {
  const d = unit(sub(j.shoulder, j.hip));
  return mul([-d[1], d[0]], j.face);
}

/** Where a named body part sits on a posed figure (side: 'near' | 'far'). */
export function partPoint(j, part, side = 'near') {
  const f = front(j);
  const n = j[side];
  switch (part) {
    case 'head': return j.head;
    case 'chest': return add(lerp2(j.mid, j.shoulder, 0.55), mul(f, THICK.torso / 2));
    case 'back': return add(j.mid, mul(f, -THICK.torso / 2));
    case 'hips': return j.hip;
    case 'glutes': return add(j.hip, mul(f, -THICK.torso / 2 + 2));
    case 'shoulder': return j.shoulder;
    case 'knee': return n.knee;
    case 'thigh': return lerp2(j.hip, n.knee, 0.55);
    case 'shin': return lerp2(n.knee, n.ankle, 0.5);
    case 'foot': return lerp2(n.ankle, n.toe, 0.5);
    case 'heel': return n.heel;
    case 'hands': return n.wrist;
    case 'elbow': return n.elbow;
    default: throw new Error(`unknown body part ${part}`);
  }
}

/** Blend two poses (t 0..1); limbs are re-solved, so lengths hold. */
export function blend(a, b, t) {
  const lg = (x, y) => ({ ankle: lerp2(x.ankle, y.ankle, t), foot: lerp(x.foot, y.foot, t), bend: x.bend, free: x.free && y.free });
  const am = (x, y) => ({ wrist: lerp2(x.wrist, y.wrist, t), bend: x.bend, free: x.free && y.free, ...(x.press && y.press ? { press: between(x.press, y.press, t) } : {}) });
  const p = {
    face: a.face, hip: lerp2(a.hip, b.hip, t), lean: lerp(a.lean, b.lean, t),
    upper: lerp(a.upper ?? a.lean, b.upper ?? b.lean, t), head: lerp(a.head ?? 0, b.head ?? 0, t),
    legs: { near: lg(a.legs.near, b.legs.near), far: lg(a.legs.far, b.legs.far) },
    arms: { near: am(a.arms.near, b.arms.near), far: am(a.arms.far, b.arms.far) },
  };
  if (p.arms.near.press || p.arms.far.press) { // the hand is where the opened arm puts it, not halfway between two marks
    const j = joints(p);
    for (const s of ['near', 'far']) if (p.arms[s].press) p.arms[s].wrist = j[s].wrist;
  }
  return p;
}
/** Two presses, part way: numbers go across, the rest is the first's. */
const between = (a, b, t) => ({ ...a, open: lerp(a.open, b.open, t), dip: lerp(a.dip ?? 0, b.dip ?? 0, t), k: lerp(a.k ?? 1, b.k ?? 1, t), nudge: lerp2(a.nudge ?? [0, 0], b.nudge ?? [0, 0], t) });

/** The look the figure wears (look.ts): { side, front, mark } or null for the plain one drawn here. */
let skin = null;
/** Put a look on, or take it off (null). It paints the same joints; it can't move them. */
export const wear = (look) => { skin = look; };
export const worn = () => skin;

/**
 * A figure's body as primitive groups, drawn far side first. tone 'ghost'
 * draws the whole body in the ghost color (a faded earlier position).
 * told: what a look may want to know (figure-ink.ts): grip, load, motion.
 */
export function body(j, { tone = 'body', ...told } = {}) {
  if (skin) return skin.side(j, { tone, ...told });
  const near = tone === 'ghost' ? 'ghost' : 'body';
  const far = tone === 'ghost' ? 'ghost' : 'far';
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  // near limbs get a thin navy edge so they part from the body behind them
  const edged = (list) => (tone === 'ghost' || list[0].c === far ? list
    : [...list.map((p) => (p.k === 'cap' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, r: p.r + 1.75, c: 'bg' })), ...list]);
  const legP = (s, c) => edged([cap(j.hip, s.knee, THICK.thigh, c), cap(s.knee, s.ankle, THICK.shin, c), cap(s.heel, s.toe, THICK.foot, c)]);
  const armP = (s, c) => edged([cap(j.shoulder, s.elbow, THICK.upper, c), cap(s.elbow, s.wrist, THICK.fore, c), { k: 'circle', at: s.wrist, r: THICK.fist, c }]);
  return {
    farArm: armP(j.far, far),
    farLeg: legP(j.far, far),
    trunk: [
      cap(j.hip, j.mid, THICK.torso, near),
      cap(j.mid, j.shoulder, THICK.torso, near),
      cap(j.shoulder, j.head, THICK.neck, near),
      { k: 'circle', at: j.head, r: THICK.head, c: near },
    ],
    nearLeg: legP(j.near, near),
    nearArm: armP(j.near, near),
  };
}

/** Lime highlight on a working muscle (amber on a mistake card). */
export function muscle(j, name, c = 'lime') {
  const own = skin?.muscle?.(j, name, c);
  if (own) return own;
  const n = j.near;
  const f = front(j);
  const thigh = (s) => {
    const d = unit(sub(n.knee, j.hip));
    const off = mul([d[1], -d[0]], j.face * s * 3.2);
    return { k: 'cap', a: add(lerp2(j.hip, n.knee, 0.18), off), b: add(lerp2(j.hip, n.knee, 0.86), off), w: THICK.thigh - 7, c };
  };
  switch (name) {
    case 'quads': return [thigh(1)];
    case 'hamstrings': return [thigh(-1)];
    case 'glutes': return [{ k: 'circle', at: add(j.hip, mul(f, -5)), r: 7, c }];
    case 'chest': return [{ k: 'cap', a: add(lerp2(j.mid, j.shoulder, 0.35), mul(f, 6.5)), b: add(lerp2(j.mid, j.shoulder, 0.85), mul(f, 6.5)), w: 9, c }];
    case 'triceps': return [{ k: 'cap', a: lerp2(j.shoulder, n.elbow, 0.25), b: lerp2(j.shoulder, n.elbow, 0.85), w: 5, c }];
    default: throw new Error(`unknown muscle ${name}`);
  }
}

/** A faulty body part marked in amber on the mistake card. */
export function fault(j, part) {
  const n = j.near;
  switch (part) {
    case 'heel': return [
      { k: 'line', pts: [[n.heel[0] - 2, n.heel[1] + 6], [n.heel[0] - 2, FLOOR - 1]], w: 2, c: 'amber', dash: [3, 2] },
      { k: 'cap', a: n.heel, b: n.toe, w: THICK.foot + 1, c: 'amber' },
    ];
    case 'knee': return [{ k: 'circle', at: n.knee, r: 8.5, c: 'amber' }];
    case 'hips': return [{ k: 'cap', a: j.hip, b: lerp2(j.hip, j.mid, 0.6), w: THICK.torso - 4, c: 'amber' }];
    case 'back': {
      const f = front(j);
      const q = (u) => lerp2(lerp2(j.hip, j.mid, u), lerp2(j.mid, j.shoulder, u), u);
      return [{ k: 'line', pts: [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => add(q(u), mul(f, -10))), w: 7, c: 'amber' }];
    }
    case 'hands': return [{ k: 'circle', at: n.wrist, r: 14, c: 'none', stroke: 'amber', sw: 3 }];
    default: return [{ k: 'circle', at: partPoint(j, part), r: 7, c: 'amber' }];
  }
}

// ---- equipment --------------------------------------------------------------

const KIT_W = 2.6;

/**
 * Bench (REP-style frame, two feet). Pad from x0 to x1 with its top at y.
 * incline: degrees the back pad rises from hinge (x) toward x1.
 * attach: 'left' | 'right' adds the leg attachment's post and roller pads
 * at that end (for leg extensions and curls).
 */
export function bench({ x0, x1, y, incline = 0, hinge, attach = null }: {x0: number, x1: number, y: number, incline?: number, hinge?: number, attach?: string|null}) {
  const p = [];
  const legY = FLOOR - 3;
  for (const x of [x0 + 12, x1 - 12]) {
    p.push({ k: 'line', pts: [[x, y + 7], [x, legY]], w: 5, c: 'kit' });
    p.push({ k: 'line', pts: [[x - 11, legY], [x + 11, legY]], w: 5, c: 'kit' });
  }
  p.push({ k: 'line', pts: [[x0 + 12, y + 16], [x1 - 12, y + 16]], w: 4, c: 'kit' });
  if (incline) {
    const h = hinge ?? (x0 + x1) / 2;
    const L = x1 - h;
    const tip = [h + L * Math.cos(rad(incline)), y - L * Math.sin(rad(incline))];
    p.push({ k: 'rect', x: x0, y, w: h - x0, h: 8, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
    p.push({ k: 'cap', a: [h, y + 4], b: tip, w: 10, c: 'kit' }, { k: 'cap', a: [h, y + 4], b: tip, w: 5, c: 'panel' });
    p.push({ k: 'line', pts: [[x1 - 12, y + 7], lerp2([h, y], tip, 0.6)], w: 3, c: 'kit' });
  } else {
    p.push({ k: 'rect', x: x0, y, w: x1 - x0, h: 8, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
  }
  if (attach) {
    const x = attach === 'left' ? x0 + 2 : x1 - 2;
    const s = attach === 'left' ? -1 : 1;
    p.push({ k: 'line', pts: [[x, y + 8], [x + s * 6, y + 30]], w: 4, c: 'kit' });
    p.push({ k: 'circle', at: [x + s * 6, y + 2], r: 4.5, c: 'panel', stroke: 'kit', sw: KIT_W });
    p.push({ k: 'circle', at: [x + s * 7, y + 32], r: 4.5, c: 'panel', stroke: 'kit', sw: KIT_W });
  }
  return p;
}

/**
 * Dumbbell: a handle with a head at each end, drawn along deg (0 = level).
 * scale < 1 foreshortens it when its handle points partly at you (bench
 * press), so it still reads as a dumbbell, not a plate. faint = far hand.
 * yaw: degrees the handle is turned to point at you (palms up in a curl):
 * the handle shortens and each head shows its face, as a real one does, so
 * at 90 you see one end; the height of a head never changes.
 * inset: a small panel's picture of one, drawn as asked whatever the look.
 */
export function dumbbell(at, { deg: way = 0, scale: size = 1, faint = false, yaw: turn = 0, cup = false, inset = false }: { deg?: number; scale?: number; faint?: boolean; yaw?: number; cup?: boolean; inset?: boolean } = {}) {
  const [deg, scale, yaw] = skin?.level && !cup && !inset ? skin.level(way, size, turn) : [way, size, turn];
  const d = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const n = [-d[1], d[0]];
  const c = faint ? 'far' : 'kit';
  const [side, face] = [Math.cos(rad(yaw)), 7.5 * Math.sin(rad(yaw))];
  const thick = Math.max(2.6, 4 * scale) * side;
  const half = 10 * scale * side;
  const disc = Math.abs(yaw) >= 60; // seen on its end: round plates, not a block (card.ts toSvg)
  const head = (o, w) => {
    const ctr = add(at, mul(d, o));
    const pts = [[-w, -8.5], [w, -8.5], [w, 8.5], [-w, 8.5]].map(([a, b]) => add(ctr, add(mul(d, a), mul(n, b))));
    return { k: 'poly', pts, c: 'panel', stroke: c, sw: KIT_W, ...(disc ? { disc: 9 } : {}) };
  };
  const hw = thick + face;
  const out = half + thick;
  return gear([
    { k: 'line', pts: [add(at, mul(d, -half)), add(at, mul(d, half))], w: 3.5, c },
    head(-out, hw), head(out, hw),
  ], { kind: 'db', at, deg: way, scale: size, yaw: turn, faint, cup, make: dumbbell });
}

/**
 * EZ bar seen end-on: the near plate as a ring (open, so the hand and
 * forearm show through it), the bar end, and a fist wrapped around the bar.
 */
export function ezEnd(at, { faint = false }: { faint?: boolean } = {}) {
  const c = faint ? 'far' : 'kit';
  return gear([
    { k: 'circle', at, r: 17, c: 'none', stroke: c, sw: KIT_W + 0.8 },
    { k: 'circle', at, r: 11.5, c: 'none', stroke: 'far', sw: 1.2 },
    { k: 'circle', at, r: 3.4, c },
  ], { kind: 'bar', at, faint });
}

/** EZ bar seen from the front (the zig-zag), with plates and hand marks. */
export function ezFront(cx, cy, w, { hands = true }: { hands?: boolean } = {}) {
  const h = w / 2;
  const z = w * 0.07;
  const bar = [[cx - h, cy], [cx - h * 0.42, cy], [cx - h * 0.3, cy - z], [cx - h * 0.18, cy + z], [cx - h * 0.06, cy],
    [cx + h * 0.06, cy], [cx + h * 0.18, cy + z], [cx + h * 0.3, cy - z], [cx + h * 0.42, cy], [cx + h, cy]];
  const p: Mark[] = [{ k: 'line', pts: bar, w: 3, c: 'kit' }];
  for (const s of [-1, 1]) {
    p.push({ k: 'rect', x: cx + s * h * 0.78 - 3, y: cy - 14, w: 6, h: 28, rx: 2, c: 'panel', stroke: 'kit', sw: 2 });
    p.push({ k: 'rect', x: cx + s * h * 0.66 - 2, y: cy - 9, w: 4, h: 18, rx: 1.5, c: 'panel', stroke: 'kit', sw: 1.6 });
    if (hands) p.push({ k: 'rect', x: cx + s * h * 0.3 - 5, y: cy - 6, w: 10, h: 12, rx: 4, c: 'body' });
  }
  return p;
}

/** A resistance band from a to b, sagging by sag (a gentle curve). */
export function band(a, b, sag = 6) {
  return [{ k: 'line', pts: curve(a, b, sag), w: 4, c: 'kit' }];
}

// ---- marks ------------------------------------------------------------------

/** Points along a quadratic curve from a to b, bowed by bow (+ = left of a->b). */
export function curve(a, b, bow = 0, steps = 12) {
  const d = sub(b, a);
  const ctrl = add(lerp2(a, b, 0.5), mul(unit([-d[1], d[0]]), bow));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return add(add(mul(a, (1 - t) ** 2), mul(ctrl, 2 * t * (1 - t))), mul(b, t * t));
  });
}

/** Arrow from a to b (straight, or bowed): thick shaft and a triangle head. */
export function arrow(a, b, { c = 'cyan', w = 6, bow = 0, dash }: { c?: string; w?: number; bow?: number; dash?: any } = {}) {
  const pts = bow ? curve(a, b, bow) : [a, b];
  const tail = pts[pts.length - 2];
  const d = unit(sub(b, tail));
  const n = [-d[1], d[0]];
  const base = sub(b, mul(d, 11));
  const shaft = bow ? [...pts.slice(0, -1).filter((q) => len(sub(q, b)) > 11), base] : [a, base];
  return [
    { k: 'line', pts: shaft, w, c, ...(dash ? { dash } : {}) },
    { k: 'poly', pts: [b, add(base, mul(n, 9)), add(base, mul(n, -9))], c },
  ];
}

/** A dimension line with end ticks (how far, e.g. bench to front foot). */
export function measure(a, b, c = 'cyan') {
  const d = unit(sub(b, a));
  const n = mul([-d[1], d[0]], 5);
  return [
    { k: 'line', pts: [a, b], w: 2, c, dash: [4, 3] },
    { k: 'line', pts: [add(a, n), sub(a, n)], w: 2, c },
    { k: 'line', pts: [add(b, n), sub(b, n)], w: 2, c },
  ];
}

/** A dashed cyan line marking how deep to go. */
export function depthLine(x0, x1, y) {
  return [{ k: 'line', pts: [[x0, y], [x1, y]], w: 2, c: 'cyan', dash: [5, 3] }];
}

/** Recolor primitives as a ghost (a faded position, a wrong path). */
export function ghost(prims, c = 'ghost') {
  return prims.map((p) => ({ ...p, c: p.c === 'none' || p.c === 'panel' ? p.c : c, ...(p.stroke ? { stroke: c } : {}) }));
}
