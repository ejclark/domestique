/**
 * A lying press seen the way a spotter sees it: standing at the lifter's
 * feet, looking down the bench from a little above. One picture shows both
 * things to get right: the elbows open out, and the weights go up over the
 * shoulders. The side view can only show the second.
 *
 * It is the same arm the side view draws (card.js jointsOf), so nothing here
 * decides how the lift is done. A lift asks for this view with `angled` in its
 * move file. Original art: no face, no brand's dumbbell.
 */
import { rad, SEG } from './figure.js';
import { jointsOf, repPhase, toSvg, esc, PIC } from './card.js';
import { smooth } from './anatomy.js';
import { brush, press, path } from './ink-brush.js';
import { wake } from './ink-cloth.js';
import { camera, hull, ring, ball, joined, solid, tube, between } from './solid.js';

/** The picture's height (it is PIC wide). */
export const ANGLED_H = 200;
/** Where the camera stands: over the feet, so the knees are seen bending over the end of the bench and the floor runs on under it; straight on, so left and right can be compared. */
export const STAND = { lift: 52, round: 0, aim: [118, 112, 0], far: 300, zoom: 1.27, mid: [100, 78] };
/** One switch: the working muscle brightens slowly while the weight is being pushed. */
export const GLOW = true;

const HALF = 20; // middle of the body to a shoulder
const FLOOR = 179;
const PAD = 17; // half the bench's width

/** Trunk slices, hip to collar, for a lifter flat on a bench: [x, half width, half thickness, y of the middle]. onBody() turns them to the pad's angle. */
const TRUNK = [[70, 12.5, 8.5, 130], [78, 13.6, 10, 129.5], [90, 12.6, 9, 130], [100, 13.4, 9.6, 129.6], [110, 16, 11, 128.6], [118, 17.4, 11.2, 128.4], [126, 16, 9.6, 129], [132, 10, 6.5, 129.5]];
/** The trunk at x: its row, filled in between slices. */
function slice(x) {
  const i = Math.min(Math.max(TRUNK.findIndex((r) => r[0] > x), 1), TRUNK.length - 1);
  const [a, b] = [TRUNK[i - 1], TRUNK[i]];
  return between(a, b, Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1));
}
/** A point on the front of the trunk (it faces up): x along the body, side -1..1 across it. */
const skin = (x, side) => { const [, w, h, y] = slice(x); return [x, y - h * Math.sqrt(Math.max(1 - side * side, 0)), side * w]; };

/** The lifter's own directions: along the trunk to the head, and out of the chest. A point of the flat body, put where this body lies. */
function onBody(j) {
  const L = Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]);
  const t = [(j.shoulder[0] - j.hip[0]) / L, (j.shoulder[1] - j.hip[1]) / L];
  const n = [t[1], -t[0]];
  return {
    at: ([x, y, z]) => [j.hip[0] + t[0] * (x - 78) + n[0] * (128 - y), j.hip[1] + t[1] * (x - 78) + n[1] * (128 - y), z],
    thick: (h) => [n[0] * h, n[1] * h, 0],
  };
}

/** Both arms' joints in space. o: +1 the lifter's left, -1 the right (the same arm, mirrored). */
const armOf = (j, o) => {
  const out = (p, z) => [p[0], p[1], o * (HALF + z)];
  const [shoulder, elbow, wrist] = [out(j.shoulder, 0), out(j.near.elbow, j.near.z.elbow), out(j.near.wrist, j.near.z.wrist)];
  // a locked-out arm keeps a few degrees of bend. Looked at along its length those few degrees read as a bent arm, so the
  // last of the bend is drawn out straight; past 40 degrees the elbow is exactly where the side view has it
  const reach = Math.hypot(...shoulder.map((v, k) => wrist[k] - v));
  const bend = 180 - (Math.acos(Math.min(Math.max((SEG.upper ** 2 + SEG.fore ** 2 - reach ** 2) / (2 * SEG.upper * SEG.fore), -1), 1)) * 180) / Math.PI;
  const u = Math.min(Math.max((40 - bend) / 25, 0), 1);
  return { shoulder, elbow: between(elbow, between(shoulder, wrist, SEG.upper / (SEG.upper + SEG.fore)), u * u * (3 - 2 * u)), wrist };
};

/** An adjustable dumbbell, round: plates in a stack on each side of a handle, a dial on each end. */
function bell(cam, at, o, turn) {
  const t = rad(turn) * o;
  const axis = [-Math.sin(t), 0, Math.cos(t)];
  const on = (d) => at.map((v, k) => v + axis[k] * d);
  const disc = (d, r) => ring(cam, on(d), [Math.cos(t) * r, 0, Math.sin(t) * r], [0, r, 0]);
  const ends = [-1, 1].sort((a, b) => cam.depth(on(b * 10)) - cam.depth(on(a * 10))); // the farther end first
  const end = (s) => {
    const seen = cam.depth(on(s * 40)) < cam.depth(on(0)); // its outside faces the camera
    const plates = [[5.4, 8.1, 8.6], [8.5, 11.2, 8.6], [11.6, 14, 7.4]];
    const order = seen ? plates : [...plates].reverse();
    return [
      ...order.flatMap(([a, b, r]) => [
        path(hull([...disc(s * a, r), ...disc(s * b, r)]), 'kit', { stroke: 'bg', sw: 2, under: true }),
        path(disc(s * (seen ? b : a), r - 0.9), 'panel'),
      ]),
      ...(seen ? [path(disc(s * 14, 4), 'kit'), path(disc(s * 14, 2.6), 'panel')] : []),
    ];
  };
  const handle = path(brush([cam.at(on(-6)), cam.at(on(6))], () => 3.4 * cam.size(at)), 'kit', { stroke: 'bg', sw: 1.4, under: true });
  return { behind: [...end(ends[0]), handle], front: end(ends[1]) };
}

/** A closed hand on the handle, palm to the feet: four fingers come over the top toward you, the thumb under, on the inside. */
function fist(cam, at, o) {
  const s = cam.size(at);
  const [x, y] = cam.at(at);
  const p = (u, v) => [x + o * u * s, y + v * s];
  const line = (pts, w) => path(brush(smooth(pts.map(([u, v]) => p(u, v)), 4), press(w * s, 0.4, 0.3)), 'bg');
  return [
    path(smooth([p(-4.9, -2.6), p(-2.6, -4.4), p(1.6, -4.5), p(4.6, -3), p(5, 0.6), p(3.8, 3.2), p(0, 3.9), p(-3.8, 3.3), p(-5.1, 0.6)], 3, true), 'body', { stroke: 'bg', sw: 2.6, under: true }),
    ...[-2.5, 0, 2.5].map((u) => line([[u, -3.2], [u * 0.98, 0], [u * 0.94, 2.2]], 0.95)),
    path(smooth([p(-5, 1.6), p(-3.4, 1.3), p(-0.2, 2.8), p(0.2, 4.4), p(-1.8, 5), p(-4.4, 4)], 3, true), 'body', { stroke: 'bg', sw: 1.3, under: true }),
  ];
}

/** The bench: a padded board and its two feet, long way on. */
function benchOf(cam, { x0, x1, y, incline = 0, hinge = x0 }, onFloor = []) {
  const box = (a, b, w, top, low, c, more) => path(hull([a, b].flatMap((x) => [-w, w].flatMap((z) => [top, low].map((v) => cam.at([x, v, z]))))), c, more);
  const post = (x, top = y) => [box(x - 1.6, x + 1.6, 1.8, top + 6, FLOOR, 'far'), box(x - 3, x + 3, 30, FLOOR - 4, FLOOR, 'far', { stroke: 'bg', sw: 1.6, under: true })];
  // the floor in square mats, lines running the same way as the bench: both are level, so the bench reads as level too
  const tile = (a, b) => ({ k: 'line', pts: [cam.at([a[0], FLOOR, a[1]]), cam.at([b[0], FLOOR, b[1]])], w: 1, c: 'rule', o: 0.45 });
  const floor = [...[-90, -54, -18, 18, 54, 90].map((z) => tile([40, z], [260, z])), ...[60, 96, 132, 168, 204, 240].map((x) => tile([x, -110], [x, 110]))];
  // one padded board from a point, tipped up toward the head
  const board = ([bx, by], tip, long) => {
    const [d, n] = [[Math.cos(rad(tip)), -Math.sin(rad(tip))], [Math.sin(rad(tip)), Math.cos(rad(tip))]];
    const P = (u, down, z) => cam.at([bx + d[0] * u + n[0] * down, by + d[1] * u + n[1] * down, z]);
    return [
      path(hull([0, long].flatMap((u) => [-PAD, PAD].flatMap((z) => [P(u, 0, z), P(u, 8, z)]))), 'far', { stroke: 'bg', sw: 2, under: true }),
      path(hull([2, long - 2].flatMap((u) => [2 - PAD, PAD - 2].map((z) => P(u, 0, z)))), 'panel', { stroke: 'kit', sw: 1.6 }),
    ];
  };
  const shade = path(hull([[x0 - 2, -PAD], [x0 - 2, PAD], [x1 + 4, -PAD], [x1 + 4, PAD]].map(([x, z]) => cam.at([x, FLOOR, z * 1.25]))), 'panel');
  return [
    ...floor, shade, ...onFloor,
    ...post(x1 - 16, incline ? y - 40 : y), ...post(x0 + 22),
    ...(incline ? [...board([hinge, y], incline, x1 - hinge), ...board([x0, y], 0, hinge - x0)] : board([x0, y], 0, x1 - x0)),
  ];
}

/** Head, from the feet: the jaw toward you, the headband across the forehead beyond it. */
function headOf(cam, j) {
  const B = onBody(j);
  const [t, n] = [B.at([79, 128, 0]), B.thick(1)].map((v, i) => (i ? v : [v[0] - j.hip[0], v[1] - j.hip[1]]));
  const c = [j.head[0] + t[0], j.head[1] + t[1], 0];
  const along = (x, up, z) => [c[0] + t[0] * x + n[0] * up, c[1] + t[1] * x + n[1] * up, z];
  const on = (x, side) => { const r = Math.sqrt(Math.max(1 - (x / 9.4) ** 2, 0)); return along(x, 7.9 * r * Math.sqrt(Math.max(1 - side * side, 0)), side * 7 * r); };
  const band = (x, w) => path(brush(smooth([-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((s) => cam.at(on(x + 1.2 * (1 - s * s), s))), 4), () => w * cam.size(c)), 'mood');
  const slices = [-9.2, -7, -3, 2, 6, 9.2].map((x) => { const r = Math.sqrt(Math.max(1 - (x / 9.4) ** 2, 0.02)); return ring(cam, along(x, 0, 0), [0, 0, 7 * r], B.thick(7.9 * r)); });
  return [
    ...solid(tube(cam, [j.shoulder[0], j.shoulder[1], 0], along(-5, 0, 0), [[0, 6], [1, 5.2]]), 'body'),
    ...solid(joined(slices), 'body'),
    path(brush(smooth([[-6.4, -0.95], [-7.2, -0.5], [-7.4, 0], [-7.2, 0.5], [-6.4, 0.95]].map(([x, s]) => cam.at(on(x, s))), 4), press(1.5, 0.5)), 'bg'), // under the jaw
    band(4.4, 3.5),
  ];
}

/** One chest muscle as an outline on the trunk; grow spreads it for the glow. */
function chest(cam, B, o, grow = 0) {
  const p = [[122.5, 0.12], [124.5, 0.45], [122, 0.8], [116, 0.86], [109.5, 0.78], [106.8, 0.46], [108.6, 0.13], [115, 0.07]];
  const m = [115.4, 0.48];
  return smooth(p.map(([x, s]) => cam.at(B.at(skin(m[0] + (x - m[0]) * (1 + grow), o * Math.min(m[1] + (s - m[1]) * (1 + grow), 0.99))))), 4, true);
}

function trunkOf(cam, j, muscles, glow) {
  const B = onBody(j);
  const slices = TRUNK.map(([x, w, h, y]) => ring(cam, B.at([x, y, 0]), [0, 0, w], B.thick(h)));
  const line = (pts, w, peak = 0.4) => path(brush(smooth(pts.map(([x, s]) => cam.at(B.at(skin(x, s)))), 5), press(w, peak)), 'bg');
  // only what faces you: from the side the far half of the chest is out of sight
  const both = (f) => [-1, 1].filter((o) => cam.depth(B.at(skin(110, o * 0.55))) < cam.depth(B.at([110, 128.6, 0]))).flatMap(f);
  const works = muscles.includes('chest');
  return [
    ...solid(joined(slices), 'body'),
    ...(works ? both((o) => [
      ...(glow > 0.02 ? [path(chest(cam, B, o, 0.16), 'lime', { o: 0.32 * glow })] : []),
      path(chest(cam, B, o), 'bg'),
      path(chest(cam, B, o), 'lime', { o: 0.62 + 0.38 * glow }),
    ]) : []),
    ...both((o) => [
      line([[107.4, o * 0.1], [105.6, o * 0.45], [109, o * 0.86]], 2),
      line([[101, o * 0.28], [94, o * 0.34], [87, o * 0.24]], 1.4),
      line([[104, o * 0.9], [97, o * 0.8], [90, o * 0.86]], 1.5),
    ]),
    line([[123, 0], [114, 0], [107, 0]], 1.5), line([[104, 0], [95, 0], [86, 0]], 1.3),
    ...[101.6, 95.6].map((x) => line([[x, -0.3], [x - 0.8, 0], [x, 0.3]], 1.1, 0.5)),
  ];
}

function legOf(cam, j, o) {
  const L = j.near;
  const hip = [j.hip[0] - 1, j.hip[1] + 1, o * 8];
  const knee = [L.knee[0], L.knee[1], o * 21];
  const ankle = [L.ankle[0], L.ankle[1] - 1, o * 22];
  const toe = [L.toe[0], L.toe[1] - 0.6, o * 26];
  const heel = [L.heel[0], L.heel[1] - 1, o * 21.5];
  const across = (u, r) => { const p = between(hip, knee, u); return ring(cam, p, [0, 0, r], [0, r, 0]); }; // the thigh runs along the bench
  return [
    ...solid(tube(cam, heel, toe, [[0, 3.8], [0.3, 4.4], [0.7, 4.3], [0.95, 3.4]]), 'body'),
    ...solid(tube(cam, knee, ankle, [[0, 4.6], [0.3, 5.4], [0.6, 4.2], [0.95, 3.2]]), 'body'),
    ...solid(tube(cam, hip, knee, [[0.4, 7.4], [0.5, 7.2], [0.85, 5.9], [1, 5.7]]), 'body'), // over the shin, so the knee is seen to bend
    ...solid(joined([across(-0.02, 9), across(0.25, 8.9), across(0.58, 8)]), 'far'), // a leg of the shorts, with a clean hem
  ];
}

/** The top of the shorts, over both legs: one straight waistband across the hips. From the feet it dips a little at the front, so it looks level. */
function waistOf(cam, j, { lift, round }) {
  const B = onBody(j);
  const lean = Math.cos(rad(Math.min(Math.abs(round), 90))) / Math.tan(rad(Math.max(lift, 40)));
  const cut = (x) => { const [, w, h, y] = slice(x); return ring(cam, [0, 0, 0], [1, 0, 0], [0, 1, 0]).map((_, i, all) => { const a = (2 * Math.PI * i) / all.length; const up = Math.sin(a) * (h + 0.7); return cam.at(B.at([x - Math.max(up, 0) * lean, y - up, Math.cos(a) * (w + 0.7)])); }); };
  const [top, low] = [cut(87), cut(84)].map((all) => (lean > 0.2 ? all.slice(0, 9) : all)); // from the feet only the front of it shows; from the side, all of it
  const seat = [...top, ...[[70, 12.7, 8.7], [78, 13.8, 10.2]].flatMap(([x, w, h]) => ring(cam, B.at([x, 129.8, 0]), [0, 0, w], B.thick(h)))];
  return [path(hull(seat), 'far'), path(hull([...top, ...low]), 'kit', { stroke: 'bg', sw: 1.6, under: true })];
}

/** The upper arm, forearm and shoulder cap of one arm. */
function armInk(cam, A) {
  const upper = tube(cam, A.shoulder, A.elbow, [[-0.04, 5.6], [0.12, 6.3], [0.4, 5.8], [0.8, 4.6], [1, 4.3]]);
  const fore = tube(cam, A.elbow, A.wrist, [[0, 4.3], [0.22, 4.6], [0.5, 3.9], [0.85, 2.9], [0.97, 2.9]]);
  const open = A.tip ? tube(cam, A.wrist, A.tip, [[-0.1, 2.9], [0.35, 3.5], [0.7, 3], [1, 2]]) : []; // an empty hand, one shape with the arm
  // the shoulder grows out of the trunk: no edge where they meet, only a stroke under the round of the muscle
  const o = Math.sign(A.shoulder[2]);
  const root = hull([...ball(cam, [A.shoulder[0], A.shoulder[1], A.shoulder[2] - o * 0.6], 5.2), ...ball(cam, [A.shoulder[0] + 3, A.shoulder[1], A.shoulder[2] - o * 5], 2.6)]);
  const s = cam.size(A.shoulder);
  const [a, b] = [cam.at(A.shoulder), cam.at(A.elbow)];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [d, n] = [[(b[0] - a[0]) / L, (b[1] - a[1]) / L], [-(b[1] - a[1]) / L * o, (b[0] - a[0]) / L * o]];
  const on = (u, v) => [a[0] + d[0] * L * u + n[0] * v * s, a[1] + d[1] * L * u + n[1] * v * s];
  const w = cam.at(A.wrist);
  const fold = 1 - (d[0] * (w[0] - b[0]) + d[1] * (w[1] - b[1])) / (Math.hypot(w[0] - b[0], w[1] - b[1]) || 1); // 0 on a straight arm, where that stroke would look like a fold
  const deep = 1.5 * Math.min(Math.max((fold - 0.02) / 0.1, 0), 1);
  const round = deep > 0.1 ? [path(brush(smooth([on(0.16, 4.8), on(0.4, 2.6), on(0.5, -0.6), on(0.42, -3.6)], 4), press(deep, 0.4)), 'bg')] : [];
  return [...solid([...upper, ...fore, ...open], 'body'), path(root, 'body'), ...round];
}

/**
 * How hard the muscle is working just now, 0..1: only while the weight is being pushed, and hardest low down, where the
 * arms are open and the weight hangs furthest from the shoulder. A slow swell, never a flash.
 */
const effort = (at, sec) => Math.min(Math.max(at(sec - 0.55) - at(sec), 0) / 0.4, 1) * (0.25 + 0.75 * Math.min(at(sec - 0.2) * 1.35, 1));

/**
 * The picture as primitives in a PIC x ANGLED_H box, or null for a lift that has no such view.
 * @param {object} move @param {number|string} at the moment: 0..1 of the way down, or a card's name
 * @param {{sec?:number, phase?:(s:number)=>number, glow?:boolean, stand?:object, marks?:Function, beside?:Function, under?:Function, tint?:object, gate?:boolean}} when
 *   only: 'body' leaves out the bench, the floor and the frame; arms: (o) => { shoulder, elbow, wrist, tip } for empty hands, resting somewhere;
 *   for a moving picture: the second, and where the rep is at a second; stand: another place for the camera; marks, beside and under: more to draw, over the lifter, between the body and the arms, or on the floor; tint: { c, o } a wash over the upper arms; gate: the marks at the height to reach
 */
export function angledView(move, at, { sec = null, phase = null, glow = GLOW, stand = {}, marks = null, beside = null, under = null, tint = null, gate = true, only = null, arms = null } = {}) {
  const told = move.angled;
  const j = jointsOf(move, at);
  if (!told || !(j.near.z || arms)) return null;
  const from = { ...STAND, ...told.stand, ...stand };
  const cam = camera(from);
  const aside = from.round > 40; // seen more from the side than from the feet: the far arm and leg go behind the body
  const when = phase ?? ((s) => repPhase(move.tempo, s, move.starts));
  const low = jointsOf(move, 'bottom');
  const there = !arms && Math.abs(low.near.wrist[1] - j.near.wrist[1]) < 1.5;
  const side = (o) => {
    if (arms) return armInk(cam, arms(o));
    const A = armOf(j, o);
    const hold = [A.wrist[0] - 2.4, A.wrist[1] - 2.6, A.wrist[2]]; // the handle lies in the palm, on the side of the feet
    const B = bell(cam, hold, o, told.turn);
    // one stroke behind each stack of plates: where the weight has just been
    const trail = sec === null ? [] : [-9.7, 9.7].flatMap((d) => wake((s) => { const w = armOf(jointsOf(move, when(s)), o).wrist; return cam.at([w[0] - 2.4, w[1] - 2.6, w[2] + d]); }, sec, 'body', { span: 0.8, reach: 9, wide: 11 }));
    const W = armOf(low, o).wrist; // where the weight comes down to: a mark each side of it, lime when it is there
    const mark = (a, b) => ({ k: 'line', pts: [cam.at([W[0], W[1], o * (Math.abs(W[2]) + a)]), cam.at([W[0], W[1], o * (Math.abs(W[2]) + b)])], w: 3, c: there ? 'lime' : 'cyan' });
    return [...(!gate || from.round > 70 ? [] : [mark(17.5, 25)]), ...trail, ...armInk(cam, A), ...(tint?.o ? [path(hull([...ball(cam, between(A.shoulder, A.elbow, 0.12), 6), ...ball(cam, between(A.shoulder, A.elbow, 0.5), 5.6), ...ball(cam, A.elbow, 4.3)]), tint.c, { o: tint.o })] : []), ...B.behind, ...((told.turn > 45) !== aside ? [...fist(cam, hold, o), ...B.front] : [...B.front, ...fist(cam, hold, o)])];
  };
  const body = [
    ...(aside ? [...side(-1), ...legOf(cam, j, -1)] : []),
    ...headOf(cam, j),
    ...trunkOf(cam, j, move.muscles, glow && sec !== null ? effort(when, sec) : 0),
    ...(beside ? beside({ cam, j, armOf: (o) => armOf(j, o) }) : []),
    ...(aside ? [...legOf(cam, j, 1), ...waistOf(cam, j, from), ...side(1)] : [...side(-1), ...side(1), ...legOf(cam, j, -1), ...legOf(cam, j, 1), ...waistOf(cam, j, from)]),
  ];
  if (only === 'body') return body;
  return [
    { k: 'rect', x: 0.8, y: 0.8, w: PIC - 1.6, h: ANGLED_H - 1.6, rx: 8, c: 'bg', stroke: 'rule', sw: 1 },
    ...benchOf(cam, told.pad, under ? under({ cam, armOf: (o) => armOf(j, o) }) : []),
    ...body,
    ...(marks ? marks({ cam, j, armOf: (o) => armOf(j, o) }) : []),
    { k: 'rect', x: 0.8, y: 0.8, w: PIC - 1.6, h: ANGLED_H - 1.6, rx: 8, c: 'none', stroke: 'rule', sw: 1 }, // the frame, over the legs it cuts off
  ];
}

/** The view as an SVG string; '' for a lift that has none. */
export function angledSvg(move, at, when) {
  const prims = angledView(move, at, when);
  return prims ? `<svg class="st-fig" viewBox="0 0 ${PIC} ${ANGLED_H}" role="img" aria-label="${esc(`${move.name}, seen from the feet`)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${prims.map(toSvg).join('')}</svg>` : '';
}
