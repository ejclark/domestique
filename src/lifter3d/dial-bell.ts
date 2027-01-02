/**
 * The adjustable dumbbell and the stand it lives in: thin round plates with gaps between them, a dial on each end with the number
 * on it, and the plates you didn't pick left standing. Our own plain shapes, no maker's art, name or mark (sizes: dial-stack.ts).
 * Its handle lies along its own z; the open side of the plates, where the handle drops in, looks along -x.
 */
import * as T from './vendor/three.js';
import { SLOTS, DIAL, SETTINGS, stackFor } from './dial-stack.ts';
import { rod, slab, turned, moved, mesh } from './shapes.ts';

/** The same shapes on the other end too, turned over so the slots still open the same way. */
const twice = (list) => list.flatMap((g) => [g, g.clone().rotateX(Math.PI)]);
/** A round plate standing across the handle from z = at outward, with a slot from the open side to the middle. */
function plate({ at, thick, r: whole }: {at?: number, thick: number, r: number}) {
  const e = Math.min(0.0018, thick * 0.3), r = whole - e, s = DIAL.slot, p = new T.Shape(), open = Math.asin((s + 0.008) / r);
  // round from one lip of the slot (at -x) to the other; then down into the slot and back out
  p.moveTo(-r * Math.cos(open), -r * Math.sin(open)); p.absarc(0, 0, r, Math.PI + open, 3 * Math.PI - open, false);
  p.quadraticCurveTo(-r + 0.011, s, -r + 0.028, s); p.lineTo(0, s); p.absarc(0, 0, s, Math.PI / 2, -Math.PI / 2, true); p.lineTo(-r + 0.028, -s); p.quadraticCurveTo(-r + 0.011, -s, -r * Math.cos(open), -r * Math.sin(open));
  const g = new T.ExtrudeGeometry(p, { depth: thick - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 64 }); g.translate(0, 0, at + e); return g;
}
/** A round picture for an end of the dumbbell, drawn by paint(x, size) round its own middle. */
function round(paint) {
  if (typeof document === 'undefined') return null; const n = 256, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), x = c.getContext('2d'); x.translate(n / 2, n / 2); paint(x, n);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** The rim of the dial, fixed to the knob: a tick for every weight it can be set to, the one it stands at lit. */
const rim = (lb) => round((x, n) => { x.fillStyle = '#0e131d'; x.fillRect(-n / 2, -n / 2, n, n); SETTINGS.forEach((v, i) => { const on = v === lb; x.save(); x.rotate(Math.PI + ((i - SETTINGS.indexOf(lb)) * 2 * Math.PI) / SETTINGS.length); x.fillStyle = on ? '#5fd4ff' : '#8d99b0'; x.fillRect(on ? -6 : -3, -124, on ? 12 : 6, 17); x.restore(); }); });
/** The weight, as big as the end of the dumbbell lets it be. Not a real one's way: the number stays upright in the picture (`upright`), so it can be read all through a rep. */
const number = (lb) => round((x, n) => { x.fillStyle = '#0e131d'; x.fillRect(-n / 2, -n / 2, n, n); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; const t = String(lb), big = [0, 200, 186, 0, 104][t.length]; x.font = `800 ${big}px system-ui, "Liberation Sans", sans-serif`; x.fillText(t, 0, big * 0.05); });
/** A round picture flat on an end, way 1 or -1, in a group that can turn about the handle. at: how far from the middle of the hand. */
const face = (r, map, way, at, paint) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 0.0008, 48), [paint.dark, new T.MeshStandardMaterial({ map, roughness: 0.5 }), paint.dark]), spin = new T.Group(); m.rotation.x = (way * Math.PI) / 2; m.position.z = way * at; spin.add(m); return spin; };
/** The weight on both ends of any dumbbell, for userData.turning (`upright`); none where there is no page to draw on. */
export const numbers = (lb, r, at, paint) => { const map = number(lb); return map ? [1, -1].map((way) => face(r, map, way, at, paint)) : []; };
/** The dumbbell set to a weight. */
export function makeDialBell(want, paint) {
  const g = new T.Group(), { on, lb } = stackFor(want), { clear, half, knob } = DIAL, end = half - knob, cores = [];
  // between the places: the discs that hold the plates by their hooks, always on the handle
  SLOTS.forEach((s, i) => { const from = i ? SLOTS[i - 1].at + SLOTS[i - 1].thick : clear, mid = (from + s.at) / 2; cores.push(turned([[0.0001, mid - 0.0028], [0.036, mid - 0.0028], [0.038, mid - 0.0014], [0.038, mid + 0.0014], [0.036, mid + 0.0028], [0.0001, mid + 0.0028]], 40)); });
  const filled = SLOTS.filter((_, i) => on[i]); if (filled.length) g.add(mesh(twice(filled.map(plate)), paint.plate));
  g.add(mesh(twice([rod([0, 0, clear], [0, 0, end], 0.0165, 28), ...cores, turned([[0.03, clear - 0.004], [0.034, clear - 0.002], [0.034, clear + 0.001], [0.0001, clear + 0.001]], 40)]), paint.dark));
  // a ridged knob, and the handle: a little fuller in the middle, with a soft grip
  g.add(mesh(twice([turned([[0.0001, end - 0.002], [0.05, end - 0.002], [0.052, end + 0.001], [0.052, half - 0.004], [0.049, half - 0.001], [0.043, half - 0.001], [0.043, half - 0.003], [0.0001, half - 0.003]], 48), ...Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * 2 * Math.PI, [c, s] = [Math.cos(a), Math.sin(a)]; return rod([c * 0.051, s * 0.051, end + 0.002], [c * 0.051, s * 0.051, half - 0.005], 0.0034, 8); })]), paint.steel));
  g.add(mesh([turned([[0.015, -clear], [0.0155, -clear * 0.8], [0.0165, -clear * 0.35], [0.0168, 0], [0.0165, clear * 0.35], [0.0155, clear * 0.8], [0.015, clear]], 28)], paint.grip ?? paint.bright));
  const marks = rim(lb), at = half - 0.0024; if (marks) for (const way of [1, -1]) g.add(face(0.0425, marks, way, at, paint));
  const turning = numbers(lb, 0.0345, at + 0.0006, paint); if (turning.length) g.add(...turning);
  g.userData = { lb, on, turning }; return g;
}
const Q = new T.Quaternion(), V = new T.Vector3();
/** Turn the number on each end so its top points up in the picture. up: the picture's own up, in the room. Seen dead on from above or below the handle's line it keeps the way it had. */
export function upright(bell, up, mirrored = false) {
  const { turning } = bell.userData; if (!turning?.length) return; bell.updateWorldMatrix(true, false); V.set(...up).applyQuaternion(bell.getWorldQuaternion(Q).invert()); if (Math.hypot(V.x, V.y) < 0.05) return;
  // mirrored: the picture is shown the other way round, so the number is written backwards across its own upright and reads right
  for (const spin of turning) { spin.rotation.z = Math.atan2(V.y, V.x); spin.scale.y = mirrored ? -1 : 1; }
}
/**
 * The stand, its middle on the floor at the origin, with the plates that stayed behind: one molded piece, a solid middle and at each
 * end a curved cradle that narrows with the plates, one slot a plate. up: how high the handle lies in it. Our own shape.
 */
export const STAND = { floor: 0.014, fin: 0.078, seat: 0.05, middle: 0.044, rim: 0.015 };
/** A slice of the cradle from z = a to b: a block w wide each way and h high, hollowed by a circle of radius r round the handle. */
function slice(a, b, w, h, r, up, soft) {
  const p = new T.Shape(), e = Math.min(soft, (b - a) * 0.3), y = h - e, W = w - e, R = r + e, x = up - y < R ? Math.sqrt(R * R - (up - y) ** 2) : 0, q = Math.min(0.01, (W - x) * 0.6), turn = Math.acos((up - y) / R);
  p.moveTo(-W + 0.006, e); p.lineTo(W - 0.006, e); p.quadraticCurveTo(W, e, W, e + 0.006); p.lineTo(W, y - q); p.quadraticCurveTo(W, y, W - q, y); p.lineTo(x, y); if (x) p.absarc(0, up, R, -Math.PI / 2 + turn, -Math.PI / 2 - turn, true); p.lineTo(-W + q, y); p.quadraticCurveTo(-W, y, -W, y - q); p.lineTo(-W, e + 0.006); p.quadraticCurveTo(-W, e, -W + 0.006, e);
  const g = new T.ExtrudeGeometry(p, { depth: b - a - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 40 }); g.translate(0, 0, a + e); return g;
}
export function makeStand(want, paint) {
  const g = new T.Group(), { on } = stackFor(want), { floor, fin, seat, middle, rim } = STAND, up = floor + DIAL.r, rest = SLOTS.filter((_, i) => !on[i]), loose = 0.0012, end = [];
  let from = DIAL.clear - 0.012;
  SLOTS.forEach((s, i) => { const wide = Math.max(s.r, SLOTS[i - 1]?.r ?? 0); end.push(slice(from, s.at - loose, wide + rim, fin, wide + 0.003, up, 0.0025), slice(s.at - loose - 0.0005, s.at + s.thick + loose + 0.0005, s.r + rim - 0.002, seat, s.r + 0.001, up, 0.0004)); from = s.at + s.thick + loose; });
  const last = SLOTS.at(-1); end.push(slice(from, from + 0.011, last.r + rim, fin, last.r + 0.003, up, 0.003), moved(slab(0.02, last.r * 1.3, 0.012, { r: 0.008, soft: 0.004, steps: 2 }), 0, 0.044, 0).rotateY(Math.PI / 2).translate(0, 0, from + 0.017));
  const mirror = (list) => list.flatMap((m) => [m, m.clone().rotateY(Math.PI)]); // both ends stand on the floor, so turned about the upright
  g.add(mesh([...mirror(end), slice(-DIAL.clear + 0.01, DIAL.clear - 0.01, DIAL.r + rim - 0.006, middle, 0.06, up + 0.03, 0.005)], paint.stand ?? paint.steel));
  if (rest.length) g.add(mesh(twice(rest.map(plate)).map((x) => moved(x.rotateZ(-Math.PI / 2), 0, up, 0)), paint.plate));
  g.userData = { up }; return g;
}
