/**
 * The drawings of the "Your gear" cards (gear.js): one picture a kit
 * piece, in the technique cards' style and 200-unit view box, built only
 * from the shared primitives (figure.js) and the legs group's lever and
 * bench helpers. No figure here except the two small ones on the leg
 * attachment's positions card (the leg extension and leg curl move files'
 * own start poses, scaled down with mini()). Each function returns the
 * picture's primitives; labels (named parts with leaders) are added by
 * gear.js, so their boxes sit on top.
 *
 * Every drawing is our own, generic shape for the kind of kit (an
 * adjustable dumbbell in its cradle, a bench, a plate-loaded leg lever, an
 * EZ bar, tube bands); no maker's art.
 */
import { FLOOR, add, lerp2, rad, curve, arrow, ezFront } from './figure.js';
import { lever, uprightBench, handle } from './figure-legs.js';
import { mini } from './figure-presses.js';
import { moveFor } from './technique.js';

const KIT_W = 2.6;
const txt = (at, s, { size = 10, c = 'sub', anchor = 'middle', weight = 800 } = {}) => ({ k: 'text', at, s, size, c, anchor, weight });

/** Primitives scaled by k so point `from` lands on `to` (text keeps its size). */
export function zoom(prims, k, from, to) {
  const T = (p) => [to[0] + (p[0] - from[0]) * k, to[1] + (p[1] - from[1]) * k];
  return prims.map((p) => {
    const q = { ...p };
    if (p.a) { q.a = T(p.a); q.b = T(p.b); }
    if (p.pts) q.pts = p.pts.map(T);
    if (p.at) q.at = T(p.at);
    if (p.k === 'rect') { [q.x, q.y] = T([p.x, p.y]); q.w = p.w * k; q.h = p.h * k; }
    else if (p.k !== 'text') {
      if (p.w != null) q.w = p.w * k;
      if (p.r != null) q.r = p.r * k;
    }
    if (p.sw != null && p.k !== 'text') q.sw = p.sw * Math.sqrt(k);
    return q;
  });
}

/** A small curved arrow (an arc around o, radius r, from a0 to a1 degrees) with its head. */
function turnArrow(o, r, a0, a1, c = 'cyan') {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const a = rad(a0 + ((a1 - a0) * i) / 12);
    return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r];
  });
  const end = pts[12];
  const prev = pts[10];
  const d = [end[0] - prev[0], end[1] - prev[1]];
  const l = Math.hypot(...d);
  const u = [d[0] / l, d[1] / l];
  const n = [-u[1], u[0]];
  const tip = [end[0] + u[0] * 6, end[1] + u[1] * 6];
  return [
    { k: 'line', pts, w: 2.6, c },
    { k: 'poly', pts: [tip, add(end, [n[0] * 4.5, n[1] * 4.5]), add(end, [-n[0] * 4.5, -n[1] * 4.5])], c },
  ];
}

// ---- 1 the adjustable dumbbell in its cradle ---------------------------------

/** Where the dumbbell card's named parts are (gear.js points its labels here). */
export const DB = { dialL: [41, 112], dialR: [159, 112], plates: [63, 104], cradle: [150, 166], handle: [100, 121] };

export function dumbbellCard() {
  const P = [];
  // the cradle's back wall (behind the dumbbell), dim
  P.push({ k: 'rect', x: 28, y: 123, w: 144, h: 16, rx: 5, c: 'panel', stroke: 'far', sw: 1.6 });
  // the handle
  P.push({ k: 'cap', a: [80, 121], b: [120, 121], w: 6, c: 'kit' });
  // the plates: a stack each side, each a thin rounded slab
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = s < 0 ? 75 - i * 5 : 121 + i * 5;
      P.push({ k: 'rect', x, y: 99 + (i === 0 ? 3 : 0), w: 4, h: 42 - (i === 0 ? 6 : 0), rx: 1.6, c: 'panel', stroke: 'kit', sw: 1.6 });
    }
    // the dial on the end: a knob with grip ridges
    const x = s < 0 ? 37 : 156;
    P.push({ k: 'rect', x, y: 101, w: 7, h: 34, rx: 3, c: 'kit' });
    for (let y = 106; y < 133; y += 5) P.push({ k: 'line', pts: [[x + 1, y], [x + 6, y]], w: 1, c: 'bg' });
  }
  // the cradle's front wall: the lower part of the plates sits inside it
  P.push({ k: 'rect', x: 26, y: 128, w: 148, h: 46, rx: 6, c: 'panel', stroke: 'kit', sw: KIT_W });
  for (const x of [40, 160]) P.push({ k: 'line', pts: [[x, 174], [x, FLOOR - 1]], w: 4, c: 'kit' });
  // lift straight up (and set it back straight down)
  P.push(...arrow([100, 112], [100, 62], { w: 5 }));
  P.push(txt([112, 74], 'lift', { size: 11, c: 'cyan', anchor: 'start' }), txt([112, 87], 'up', { size: 11, c: 'cyan', anchor: 'start' }));
  // the dial's face, end on, in a small panel, with a dashed line to the right-hand dial
  const o = [168, 58];
  P.push({ k: 'line', pts: [[159, 100], [163, 82]], w: 1.4, c: 'sub', dash: [3, 2] });
  P.push({ k: 'circle', at: o, r: 19, c: 'panel', stroke: 'kit', sw: KIT_W });
  for (let a = -240; a <= 60; a += 25) {
    const u = [Math.cos(rad(a)), Math.sin(rad(a))];
    P.push({ k: 'line', pts: [add(o, [u[0] * 13, u[1] * 13]), add(o, [u[0] * 17, u[1] * 17])], w: 1.4, c: 'kit' });
  }
  P.push({ k: 'poly', pts: [[o[0], o[1] - 9], [o[0] - 4, o[1] + 4], [o[0] + 4, o[1] + 4]], c: 'kit' }); // the pointer
  P.push(...turnArrow(o, 25, -150, -40));
  P.push(txt([o[0] - 30, 36], 'turn', { size: 10, c: 'cyan', anchor: 'end' }));
  return P;
}

// ---- 1b the fixed light dumbbells -------------------------------------------

/** One fixed dumbbell from the side: a handle and two six-sided heads, k = its size. */
function fixedDb(cx, cy, k) {
  const half = 16;
  const hw = 6 * k;
  const hh = 11 * k;
  const head = (x) => [
    { k: 'poly', pts: [[x - hw, cy - hh + 3], [x - hw + 3, cy - hh], [x + hw - 3, cy - hh], [x + hw, cy - hh + 3], [x + hw, cy + hh - 3], [x + hw - 3, cy + hh], [x - hw + 3, cy + hh], [x - hw, cy + hh - 3]], c: 'panel', stroke: 'kit', sw: KIT_W },
    { k: 'line', pts: [[x - hw + 2, cy], [x + hw - 2, cy]], w: 1, c: 'far' },
  ];
  return [{ k: 'cap', a: [cx - half, cy], b: [cx + half, cy], w: 5, c: 'kit' }, ...head(cx - half - hw), ...head(cx + half + hw)];
}

/** The three fixed pairs, light to heavy, each named by its weight (the number is cast on the end). */
const LIGHTS = [[3, 0.8, 62], [5, 1, 106], [8, 1.25, 158]];

export function lightCard() {
  const P = [];
  for (const [lb, k, y] of LIGHTS) {
    P.push(...fixedDb(84, y, k));
    P.push(txt([134, y + 5], `${lb} lb`, { size: 15, c: 'cyan', anchor: 'start' }));
  }
  return P;
}

// ---- 2 the bench: back pad and seat notches ----------------------------------

export const BACK_NOTCHES = [0, 15, 30, 45, 60, 75, 85];
export const SEAT_NOTCHES = [-15, 0, 10, 20];
const HINGE = [104, 134];
const BACK_LEN = 66;
const SEAT_LEN = 46;
const backTip = (deg, r = BACK_LEN) => [HINGE[0] + Math.cos(rad(deg)) * r, HINGE[1] - Math.sin(rad(deg)) * r];
const seatTip = (deg, r = SEAT_LEN) => [HINGE[0] - Math.cos(rad(deg)) * r, HINGE[1] - Math.sin(rad(deg)) * r];
export const BENCH = { back: backTip(0, 40), seat: seatTip(0, 26), up: backTip(85, 56) };

export function benchCard() {
  const P = [];
  // the frame: two feet, a rail, a post up to the hinge
  const legY = FLOOR - 3;
  for (const x of [66, 158]) P.push({ k: 'line', pts: [[x, HINGE[1] + 10], [x, legY]], w: 5, c: 'kit' }, { k: 'line', pts: [[x - 11, legY], [x + 11, legY]], w: 5, c: 'kit' });
  P.push({ k: 'line', pts: [[66, HINGE[1] + 22], [158, HINGE[1] + 22]], w: 4, c: 'kit' }, { k: 'line', pts: [[HINGE[0], HINGE[1] + 4], [HINGE[0], HINGE[1] + 22]], w: 4, c: 'kit' });
  // every notch as a thin dashed line from the hinge: back pad to the right, seat to the left
  for (const d of BACK_NOTCHES) P.push({ k: 'line', pts: [HINGE, backTip(d)], w: d === 0 || d === 85 ? 2.4 : 1.4, c: 'cyan', dash: d === 0 ? undefined : [4, 3] });
  for (const d of SEAT_NOTCHES) P.push({ k: 'line', pts: [HINGE, seatTip(d)], w: d === 0 ? 2.4 : 1.4, c: 'cyan', dash: d === 0 ? undefined : [4, 3] });
  // the pads themselves, flat (how the bench stands)
  P.push({ k: 'rect', x: HINGE[0] + 2, y: HINGE[1] - 1, w: BACK_LEN - 4, h: 8, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
  P.push({ k: 'rect', x: HINGE[0] - SEAT_LEN + 2, y: HINGE[1] - 1, w: SEAT_LEN - 4, h: 8, rx: 3, c: 'panel', stroke: 'kit', sw: KIT_W });
  P.push({ k: 'circle', at: [HINGE[0], HINGE[1] + 3], r: 3, c: 'kit' });
  // angle words at the end of each notch line
  for (const d of BACK_NOTCHES) {
    if (d === 0 || d === 85) continue;
    const [x, y] = backTip(d, BACK_LEN + 10);
    P.push(txt([x + (d === 75 ? 4 : 0), y + (d === 75 ? 0 : 3.5)], `${d}°`, { size: 9, c: 'cyan' }));
  }
  const up = backTip(85, BACK_LEN + 6);
  P.push(txt([up[0] - 3, up[1] - 3], 'all the way up 85°', { size: 9, c: 'cyan', anchor: 'end' }));
  const flat = backTip(0, BACK_LEN + 4);
  P.push(txt([Math.max(flat[0], 196), flat[1] - 5], 'flat 0°', { size: 9, c: 'cyan', anchor: 'end' })); // past the ends of the lines, so none runs through it
  for (const d of SEAT_NOTCHES) {
    const [x, y] = seatTip(d, SEAT_LEN + 4);
    P.push(txt([x, y + 3.5], `${d}°`, { size: 9, c: 'cyan', anchor: 'end' }));
  }
  return P;
}

// ---- 3 the leg attachment's parts --------------------------------------------

const LEG_SEAT = { x0: 40, x1: 100, y: 130 };
const LEG = { pivot: [107, 123], pad: [112, 158], side: -1 };
const LEG_K = 1.45;
const LEG_FROM = [100, FLOOR];
const LEG_TO = [104, FLOOR]; // the back pad stands clear of the card's edge
const legPt = (p) => [LEG_TO[0] + (p[0] - LEG_FROM[0]) * LEG_K, LEG_TO[1] + (p[1] - LEG_FROM[1]) * LEG_K];
/** The peg the plate hangs on (lever(): the lever's middle, offset to one side). */
const pegOf = ({ pivot, pad, side }) => {
  const d = [pad[0] - pivot[0], pad[1] - pivot[1]];
  const l = Math.hypot(...d);
  return add(lerp2(pivot, pad, 0.5), [(d[1] / l) * -side * 12, (-d[0] / l) * -side * 12]);
};
export const LEGS = { pivot: legPt(LEG.pivot), roller: add(legPt(LEG.pad), [6, 0]), peg: legPt(pegOf(LEG)), handle: legPt([90, 128]) };

export function legCard() {
  const P = [...uprightBench({ ...LEG_SEAT, deg: 85, len: 48 }), ...handle([90, 126]), ...lever({ ...LEG, post: [LEG_SEAT.x1 - 6, 172], both: true })];
  const out = zoom(P, LEG_K, LEG_FROM, LEG_TO);
  out.push({ k: 'circle', at: LEGS.pivot, r: 10, c: 'none', stroke: 'cyan', sw: 2.4 }); // the pivot ring (as on the lift cards)
  return out;
}

// ---- 4 the leg attachment: extension (sit) vs curl (face down) ---------------

/** The two small figures, posed as their own move files' Start cards. */
export function positionsCard() {
  const ext = moveFor('leg-extension');
  const curl = moveFor('leg-curl');
  const P = [];
  if (ext) {
    const pose = ext.cards.start.pose;
    P.push(...mini(pose, { box: { x: 6, y: 36, w: 188, h: 72 }, k: 0.48, from: [100, FLOOR], to: [150, 104], kit: (j) => ext.kit(j, 'start'), hold: (j) => ext.hold(j, 'start'), n: 'A', say: 'Extension: sit' }));
  }
  if (curl) {
    const pose = curl.cards.start.pose;
    P.push(...mini(pose, { box: { x: 6, y: 112, w: 188, h: 70 }, k: 0.5, from: [100, FLOOR], to: [58, 178], kit: (j) => curl.kit(j, 'start'), hold: (j) => curl.hold(j, 'start'), n: 'B', say: 'Curl: face down' }));
  }
  const words = (x, y, lines) => lines.map((s, i) => txt([x, y + i * 12], s, { size: 10, c: 'text', anchor: 'start' }));
  P.push(...words(14, 66, ['back pad up,', 'roller on the', 'front of your', 'shins']));
  // r7: the curl's roller sits just above the heels (on the lower calf), as the leg curl's cards say
  P.push(...words(114, 134, ['pads flat,', 'roller just', 'above your', 'heels']));
  return P;
}

// ---- 5 the EZ bar --------------------------------------------------------------

const EZ = { cx: 100, cy: 112, w: 184 };
const ezH = EZ.w / 2;
const ezZ = EZ.w * 0.07;
export const EZB = {
  outer: [EZ.cx - ezH * 0.3, EZ.cy - ezZ], outerR: [EZ.cx + ezH * 0.3, EZ.cy - ezZ],
  inner: [EZ.cx + ezH * 0.18, EZ.cy + ezZ], innerL: [EZ.cx - ezH * 0.18, EZ.cy + ezZ],
  plate: [EZ.cx + ezH * 0.78, EZ.cy - 14], clip: [EZ.cx + ezH * 0.9, EZ.cy + 6],
};

export function ezCard() {
  const P = [...ezFront(EZ.cx, EZ.cy, EZ.w, { hands: false })];
  // a spring clip pushed tight against each outer plate: a coil round the bar, two handles in a V
  for (const s of [-1, 1]) {
    const kx = EZ.cx + s * ezH * 0.9;
    P.push({ k: 'line', pts: [[kx - s, EZ.cy - 4], [kx - s * 4, EZ.cy - 12]], w: 2, c: 'kit' }, { k: 'line', pts: [[kx + s, EZ.cy - 4], [kx + s * 4, EZ.cy - 12]], w: 2, c: 'kit' });
    P.push({ k: 'rect', x: kx - 3, y: EZ.cy - 5, w: 6, h: 10, rx: 1.5, c: 'kit' });
    for (const dy of [-2, 1]) P.push({ k: 'line', pts: [[kx - 3, EZ.cy + dy], [kx + 3, EZ.cy + dy]], w: 0.9, c: 'bg' });
  }
  // cyan rings on both pairs of bends: the outer ones (wider grip) and the inner ones (closer)
  for (const p of [EZB.outer, EZB.outerR, EZB.inner, EZB.innerL]) P.push({ k: 'circle', at: p, r: 5.5, c: 'none', stroke: 'cyan', sw: 1.8 });
  P.push(txt([EZ.cx, 40], 'front view', { size: 9 }));
  P.push(txt([EZ.cx, 172], 'bar alone: about 20 lb, an estimate', { size: 9 }));
  return P;
}

// ---- 6 the bands -----------------------------------------------------------------

/** A handle at a band's end: a short bar across, on a strap to the band. */
function bandHandle(end, side) {
  const bar = add(end, [side * 13, 0]);
  return [
    { k: 'line', pts: [[bar[0], bar[1] - 9], end, [bar[0], bar[1] + 9]], w: 1.8, c: 'kit' },
    { k: 'cap', a: [bar[0], bar[1] - 11], b: [bar[0], bar[1] + 11], w: 7, c: 'kit' },
  ];
}
export const BAND = { medium: [100, 78], heavy: [100, 140], handle: [17, 66] };

export function bandsCard() {
  const P = [];
  P.push({ k: 'line', pts: curve([30, 56], [170, 56], 44), w: 3.5, c: 'kit' });
  P.push({ k: 'line', pts: curve([30, 116], [170, 116], 48), w: 7.5, c: 'kit' });
  for (const [y, s] of [[56, -1], [56, 1], [116, -1], [116, 1]]) P.push(...bandHandle([s < 0 ? 30 : 170, y], s));
  return P;
}
