/**
 * The bench's frame, and how it changes angle. An A of two beams: a long one falling from the hinge to the rear foot, a short one down
 * to the front foot. Under each pad hangs one post; the pin at its end drops into numbered slots in two plates beside the beam. Lift
 * the pad by the post's handle, move the pin to another slot, let it down. An upright at the back carries the back pad when it is flat.
 * Under the front of the seat a box with a slanted open end takes the leg piece. Read off photographs, sizes in the README; our own plain shapes.
 */
import * as T from './vendor/three.js';
import { BENCH, BACK_NOTCHES, SEAT_NOTCHES, pads, lineAt } from './bench.js';
import { add, mul, rad, sub, unit } from './maths.js';
import { tube, rod, slab, moved, mesh, plate } from './shapes.js';

/** Where the beams meet, and where each ends (side view). */
const TOP = [0.02, 0.318], BEAMS = { back: [0.8, 0.052], seat: [-0.222, 0.05] }, DEEP = 0.056;
/** A post: at how far along its pad it hangs, how long, how far off its beam's middle line the pins sit. */
const POSTS = { back: { at: 0.24, long: 0.425, off: 0.045 }, seat: { at: 0.15, long: 0.212, off: 0.045 } };
const UNDER = BENCH.thick + 0.03; // from the top of a pad down to where its post hangs
/** A beam's own two directions: down along it, and away from it on the pads' side. */
const beam = (name) => { const v = unit(sub([...BEAMS[name], 0], [...TOP, 0])); return { v, n: name === 'back' ? [-v[1], v[0], 0] : [v[1], -v[0], 0] }; };
const onBeam = (name, u, w) => { const { v, n } = beam(name); return add([...TOP, 0], add(mul(v, u), mul(n, w))); };

/** Where a post is for a pad's line: it hangs under the pad, its pin on the row of slots, always the same length. u: how far down the beam. */
export function prop(name, line) {
  const { at, long, off } = POSTS[name], top = add(add(line.from, mul(line.along, at)), mul(line.up, -UNDER)), { v } = beam(name), d = sub(top, onBeam(name, 0, off));
  const near = d[0] * v[0] + d[1] * v[1], u = near + Math.sqrt(Math.max(long ** 2 - (d[0] ** 2 + d[1] ** 2 - near ** 2), 0));
  return { top, foot: onBeam(name, u, off), u };
}
const notch = (name, d) => prop(name, lineAt(name, d));
/** Every slot a pin can drop into, one a notch. */
export const rungs = (name) => (name === 'back' ? BACK_NOTCHES : SEAT_NOTCHES).map((d) => notch(name, d).foot);

/** How far a pin is lifted to clear the slots: its own size and a little more, still inside the plate's window. */
const CLEAR = 0.0205;
/** Part of the way, t 0..1, from one notch to another: the pin comes up out of its slot, along, and down into the next. The pad's angle follows from where the pin is. */
export function moving(name, from, to, t) {
  const soft = (x) => { const y = Math.min(Math.max(x, 0), 1); return y * y * (3 - 2 * y); }, up = soft(t / 0.25) * soft((1 - t) / 0.25), a = notch(name, from).u, b = notch(name, to).u, { off, long } = POSTS[name];
  const foot = onBeam(name, a + (b - a) * soft((t - 0.2) / 0.6), off + CLEAR * up), hang = (d) => { const l = lineAt(name, d); return add(add(l.from, mul(l.along, POSTS[name].at)), mul(l.up, -UNDER)); };
  let lo = Math.min(from, to) - 2, hi = Math.max(from, to) + 12; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, p = hang(m); if (Math.hypot(p[0] - foot[0], p[1] - foot[1]) < long) lo = m; else hi = m; }
  return { deg: lo, top: hang(lo), foot };
}
const both = (f) => [f(1), f(-1)].flat(), PIN = 0.0085;
/** One of the two slotted plates beside a beam, with a closed top: a long window whose lower edge has a slot for each pin. */
function slotted(name, z) {
  const { off } = POSTS[name], us = (name === 'back' ? BACK_NOTCHES : SEAT_NOTCHES).map((d) => notch(name, d).u).sort((a, b) => a - b), lo = off - PIN - 0.001, hi = off + 0.011, roof = off + 0.03, [a, b] = [us[0], us[us.length - 1]];
  const hole = [[a - 0.028, roof], [a - 0.02, hi]]; us.forEach((u, i) => { const lead = Math.min(0.02, i ? (u - us[i - 1]) * 0.45 : 0.016); hole.push([u - PIN - lead * 0.6, hi], [u - PIN - 0.0005, lo + 0.003], [u, lo], [u + PIN + 0.001, lo + 0.002], [u + PIN + 0.002, hi]); }); hole.push([b + 0.022, hi], [b + 0.022, roof]);
  const edge = [[a - 0.04, off + 0.041], [b + 0.022, off + 0.041], [b + 0.036, off + 0.022], [b + 0.036, -0.026], [a - 0.036, -0.026], [a - 0.056, 0], [a - 0.056, off + 0.012]];
  const put = ([u, w]) => { const p = onBeam(name, u, w); return [p[0], p[1]]; }; return plate(edge.map(put), 0.005, z, [hole.map(put)]);
}
const NOTCHES = { back: BACK_NOTCHES, seat: SEAT_NOTCHES }, LIT = '#5fd4ff';
/** The strip of a slotted plate that carries the numbers: from a to b down the beam, its middle w off the beam's middle line, high metres. */
const strip = (name) => { const us = NOTCHES[name].map((d) => notch(name, d).u); return { us, a: Math.min(...us) - 0.03, b: Math.max(...us) + 0.03, w: 0.0165, high: 0.032 }; };
/**
 * The angle etched under each slot, on both sides of both plates, with a short line up to its slot. light(name, deg, show): that one number
 * lights up, 0..1. Two pictures a ladder: all of them, and the lit one laid over.
 */
function etched(g) {
  const lit = {}, again = []; if (typeof document === 'undefined') return () => {}; const px = 5200; let flipped = false; // points a metre
  /** The picture will be shown the other way round: each number is written backwards in its own place, so it reads right. */
  g.userData.mirrored = (yes) => { if (flipped === yes) return; flipped = yes; for (const draw of again) draw(); };
  for (const name of Object.keys(NOTCHES)) {
    const { us, a, b, w, high } = strip(name), { v } = beam(name); lit[name] = { deg: null, sides: [] };
    for (const side of [1, -1]) { // from his left the plate is read one way along the beam, from his right the other
      const way = Math.sign(v[0]) * side, W = Math.round((b - a) * px), H = Math.round(high * px), at = (u) => (way > 0 ? u - a : b - u) * px;
      const sheet = () => { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; x.font = '700 88px system-ui, "Liberation Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; return { x, map }; };
      const write = (x, i, color) => { const t = String(NOTCHES[name][i]).replace('-', '\u2212'), m = at(us[i]), n = at(us[i] + (name === 'back' ? { 0: 0.004, 15: -0.003 }[NOTCHES.back[i]] ?? 0 : 0)); /* 15 and 0 sit close: apart, or they read as 150 */ for (const [c, d] of color ? [[color, 0]] : [['#000', -3], ['#e6edf8', 0]]) { x.fillStyle = c; x.save(); x.translate(n, H * 0.63 + d); if (flipped) x.scale(-1, 1); x.fillText(t, 0, 0); x.restore(); x.fillRect(m - 4, d + 2, 8, H * 0.2); } };
      const lay = (map, opacity, out) => { const m = new T.Mesh(new T.PlaneGeometry(b - a, high), new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false })); m.position.set(...onBeam(name, (a + b) / 2, w)); m.position.z = side * (0.0417 + out); m.rotation.order = 'ZYX'; m.rotation.z = Math.atan2(v[1], v[0]) + (v[0] < 0 ? Math.PI : 0); m.rotation.y = side > 0 ? 0 : Math.PI; g.add(m); return m; };
      const all = sheet(), fill = () => { all.x.clearRect(0, 0, W, H); us.forEach((_, i) => write(all.x, i)); all.map.needsUpdate = true; }; fill(); again.push(fill); lay(all.map, 0.85, 0);
      const one = sheet(), m = lay(one.map, 0, 0.0004); m.visible = false; lit[name].sides.push({ m, draw: (i) => { one.x.clearRect(0, 0, W, H); one.x.shadowColor = LIT; one.x.shadowBlur = 26; write(one.x, i, LIT); write(one.x, i, LIT); one.map.needsUpdate = true; } });
    }
  }
  return (name, deg, show = 1) => { const l = lit[name], i = NOTCHES[name].indexOf(deg); if (i < 0) show = 0; else if (l.deg !== deg) { l.deg = deg; l.sides.forEach((s) => s.draw(i)); } for (const { m } of l.sides) { m.visible = show > 0.01; m.material.opacity = show; } };
}
/** Where a camera stands to read a ladder of slots (a seat for swing.js): square on, close, from his left. */
export const slotSeat = (name) => { const { us, w } = strip(name), at = onBeam(name, (Math.min(...us) + Math.max(...us)) / 2, w + 0.02); return name === 'back' ? { at, round: 8, up: 8, tall: 0.34, slide: 0 } : { at, round: -14, up: 8, tall: 0.24, slide: 0 }; };

/** The bench as a group with set({ incline, seat }). paint: { pad, board, steel, dark, bright }. */
export function makeBench(paint) {
  const g = new T.Group(), base = -BENCH.thick - 0.004; // the underside of a pad, from its top
  const half = (name, dir) => {
    const long = BENCH[name], mid = dir * (BENCH.gap / 2 + long / 2), h = new T.Group(), seat = name === 'seat';
    h.add(mesh(moved(slab(long, BENCH.wide, BENCH.thick - 0.01, seat ? { narrow: BENCH.wide * 0.8, soft: 0.02 } : { soft: 0.02 }), mid, 0, 0), paint.pad));
    h.add(mesh(moved(slab(long - 0.03, BENCH.wide * (seat ? 0.86 : 0.94), 0.014, { soft: 0.003, steps: 1 }), mid, -BENCH.thick + 0.011, 0), paint.board));
    /** A channel under the pad, both ends cut on a slant so the top is the longer side. */
    const channel = (x0, x1, high, wide, cut) => both((s) => plate([[x0, base], [x1, base], [x1 - cut * Math.sign(x1 - x0), base - high], [x0 + cut * Math.sign(x1 - x0), base - high]], 0.005, s * wide)).concat(tube([x0 + cut * Math.sign(x1 - x0), base - 0.004, 0], [x1 - cut * Math.sign(x1 - x0), base - 0.004, 0], wide * 2, 0.006));
    const hang = dir * (BENCH.gap / 2 + POSTS[name].at), bolts = both((s) => rod([hang, -UNDER, s * 0.044], [hang, -UNDER, s * 0.052], 0.009, 14));
    if (!seat) h.add(mesh(channel(0.03, 0.76, 0.045, 0.046, 0.032), paint.steel), mesh(bolts, paint.bright));
    else { // the seat's channel, and in front of it the box for the leg piece: its end open, cut on a slant
      const [a, b] = [-0.2, -0.335], high = 0.046, foot = b + 0.05, face = Math.atan2(high, foot - b);
      h.add(mesh([...channel(-0.018, -0.255, 0.045, 0.046, 0.032), plate([[a, base], [b, base], [foot, base - high], [a, base - high]], 0.058, 0)], paint.steel), mesh(bolts, paint.bright));
      const open = new T.BoxGeometry(Math.hypot(high, foot - b) - 0.014, 0.002, 0.044); open.rotateZ(-face); open.translate((b + foot) / 2 - 0.0002, base - high / 2 - 0.0002, 0); h.add(mesh([open], paint.dark));
    }
    h.position.y = BENCH.top; g.add(h); return h;
  };
  const back = half('back', 1), seat = half('seat', -1), P = (name, u, z = 0, w = 0) => { const p = onBeam(name, u, w); return [p[0], p[1], z]; }, length = (name) => Math.hypot(BEAMS[name][0] - TOP[0], BEAMS[name][1] - TOP[1]);
  const [fx, fy] = BEAMS.seat, [rx, ry] = BEAMS.back, wide = BENCH.foot / 2, upright = 0.72, cap = BENCH.top + base - 0.045;
  g.add(mesh([
    tube(P('back', -0.01), P('back', length('back') - 0.01), 0.06, DEEP), tube(P('seat', -0.01), P('seat', length('seat')), 0.06, DEEP),
    tube([rx, ry, -wide + 0.03], [rx, ry, wide - 0.03], 0.062, 0.056, [1, 0, 0]), tube([upright, 0.08, 0], [upright, cap - 0.006, 0], 0.052, 0.052),
    plate([[-0.03, TOP[1] + 0.032], [0.05, TOP[1] + 0.034], [0.075, TOP[1] - 0.05], [0.02, TOP[1] - 0.06], [-0.055, TOP[1] - 0.05]], 0.07, 0), // where the two beams and the hinge meet
    ...both((s) => plate([[fx - 0.118, 0.088], [fx - 0.098, 0.092], [fx + 0.02, 0.05], [fx + 0.105, 0.012], [fx - 0.09, 0.012]], 0.005, s * 0.09)), tube([fx - 0.105, 0.012, 0], [fx + 0.11, 0.012, 0], 0.2, 0.008),
  ], paint.steel));
  g.add(mesh([...both((s) => slotted('back', s * 0.0385)), ...both((s) => slotted('seat', s * 0.0385))], paint.dark));
  g.add(mesh([rod([0, TOP[1] + 0.02, -0.05], [0, TOP[1] + 0.02, 0.05], 0.011), rod([fx - 0.106, 0.082, -0.09], [fx - 0.106, 0.082, 0.09], 0.0125)], paint.bright)); // the hinge, and the front handle
  g.add(mesh([
    tube([upright, cap - 0.006, 0], [upright, cap, 0], 0.09, 0.09), tube([fx - 0.1, 0.004, 0], [fx + 0.105, 0.004, 0], 0.196, 0.008), // rubber: the upright's cap, under the front foot, the rear foot's ends
    ...both((s) => tube([rx, ry, s * (wide - 0.05)], [rx, ry, s * wide], 0.068, 0.06, [1, 0, 0])), ...both((s) => rod([rx + 0.05, 0.033, s * 0.2], [rx + 0.05, 0.033, s * 0.225], 0.032, 28)),
  ], paint.dark));
  g.userData.light = etched(g); // light('back' or 'seat', degrees or null, 0..1)
  const posts = { back: new T.Group(), seat: new T.Group() }; // each post lies along x from where it hangs, and is turned into place
  for (const [name, a] of Object.entries(posts)) {
    const l = POSTS[name].long, isBack = name === 'back', hold = isBack ? l * 0.52 : l;
    a.add(mesh([tube([-0.012, 0, 0], [l + 0.004, 0, 0], 0.05, isBack ? 0.044 : 0.036)], paint.steel), mesh([rod([l, 0, -0.05], [l, 0, 0.05], PIN), ...both((s) => rod([hold, 0, s * (isBack ? 0.02 : 0.046)], [hold, 0, s * (isBack ? 0.13 : 0.088)], isBack ? 0.013 : 0.012, 20))], paint.bright)); g.add(a);
  }
  const place = (name, { deg, top, foot }) => { (name === 'back' ? back : seat).rotation.z = name === 'back' ? rad(deg) : -rad(deg); const a = posts[name]; a.position.set(...top); a.rotation.z = Math.atan2(foot[1] - top[1], foot[0] - top[0]); };
  g.userData.set = (want = {}) => { for (const [name, line] of Object.entries(pads(want))) place(name, { deg: line.deg, ...prop(name, line) }); };
  /** On the way from one notch to another, t 0..1. */
  g.userData.move = (name, from, to, t) => place(name, moving(name, from, to, t));
  g.userData.set(); return g;
}
