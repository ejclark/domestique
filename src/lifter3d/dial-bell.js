/**
 * The adjustable dumbbell and the stand it lives in: thin plates with gaps between them, a dial on each end with the number
 * on it, and the plates you didn't pick left standing. Our own plain shapes, no maker's art, name or mark (sizes: dial-stack.js).
 * Its handle lies along its own z; the open side of the plates, where the handle drops in, looks along -x.
 */
import * as T from './vendor/three.js';
import { SLOTS, DIAL, SETTINGS, stackFor } from './dial-stack.js';
import { rod, slab, turned, moved, mesh, tube } from './shapes.js';

const twice = (list) => list.flatMap((g) => [g, g.clone().rotateY(Math.PI)]);
/** A plate standing across the handle from z = at outward: soft cut corners, and a slot from the open side to the middle. */
function plate({ at, thick }) {
  const [h, w, c, s, e] = [DIAL.high / 2, DIAL.wide / 2, DIAL.corner, DIAL.slot, Math.min(0.0016, thick * 0.3)], p = new T.Shape(), H = h - e, W = w - e;
  p.moveTo(-H, -s - 0.008); p.lineTo(-H, -W + c * 0.75); p.quadraticCurveTo(-H, -W + c * 0.3, -H + c * 0.35, -W + c * 0.1); p.quadraticCurveTo(-H + c * 0.7, -W, -H + c * 1.1, -W); p.lineTo(H - c * 1.1, -W); p.quadraticCurveTo(H - c * 0.2, -W, H - c * 0.1, -W + c * 0.8); p.quadraticCurveTo(H, -W + c * 1.1, H, -W + c * 1.5);
  p.lineTo(H, W - c * 1.5); p.quadraticCurveTo(H, W - c * 1.1, H - c * 0.1, W - c * 0.8); p.quadraticCurveTo(H - c * 0.2, W, H - c * 1.1, W); p.lineTo(-H + c * 1.1, W); p.quadraticCurveTo(-H + c * 0.7, W, -H + c * 0.35, W - c * 0.1); p.quadraticCurveTo(-H, W - c * 0.3, -H, W - c * 0.75); p.lineTo(-H, s + 0.008);
  p.quadraticCurveTo(-H + 0.012, s, -H + 0.03, s); p.lineTo(0, s); p.absarc(0, 0, s, Math.PI / 2, -Math.PI / 2, true); p.lineTo(-H + 0.03, -s); p.quadraticCurveTo(-H + 0.012, -s, -H, -s - 0.008);
  const g = new T.ExtrudeGeometry(p, { depth: thick - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, at + e); return g;
}
/** The face of the dial: every weight round the edge, the one it is set to big in the middle. */
function face(lb) {
  if (typeof document === 'undefined') return null; const n = 256, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), x = c.getContext('2d'); x.translate(n / 2, n / 2); x.rotate(Math.PI); // up is the open side of the plates
  
  x.fillStyle = '#0e131d'; x.fillRect(-n / 2, -n / 2, n, n); x.textAlign = 'center'; x.textBaseline = 'middle'; const turn = (2 * Math.PI) / SETTINGS.length, now = SETTINGS.indexOf(lb);
  SETTINGS.forEach((v, i) => { x.save(); x.rotate((i - now) * turn); x.fillStyle = i === now ? '#5fd4ff' : '#8d99b0'; x.font = `700 ${i === now ? 22 : 17}px system-ui, "Liberation Sans", sans-serif`; x.fillText(String(v), 0, -104); x.restore(); });
  x.fillStyle = '#f2f7ff'; x.font = `800 ${String(lb).length > 2 ? 70 : 92}px system-ui, "Liberation Sans", sans-serif`; x.fillText(String(lb), 0, 6);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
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
  const map = face(lb); if (map) for (const way of [1, -1]) { const m = new T.Mesh(new T.CylinderGeometry(0.0425, 0.0425, 0.0008, 48), [paint.dark, new T.MeshStandardMaterial({ map, roughness: 0.5 }), paint.dark]); m.rotation.x = (way * Math.PI) / 2; m.position.z = way * (half - 0.0024); g.add(m); }
  g.userData = { lb, on }; return g;
}
/** The stand, its middle on the floor at the origin, with the plates that stayed behind. */
export const STAND = { floor: 0.014, wall: 0.045 };
export function makeStand(want, paint) {
  const g = new T.Group(), { on } = stackFor(want), { half, wide, high } = DIAL, { floor, wall } = STAND, long = half * 2 + 0.03, out = wide + 0.03, rest = SLOTS.filter((_, i) => !on[i]), up = floor + high / 2;
  // slab lies flat, x along its length: turned so the length runs with the handle
  const flat = moved(slab(long, out, floor, { r: 0.005, soft: 0.003, steps: 2 }), 0, floor, 0).rotateY(Math.PI / 2), low = [];
  for (const s of [1, -1]) { low.push(tube([(s * (out - 0.008)) / 2, wall / 2, -long / 2], [(s * (out - 0.008)) / 2, wall / 2, long / 2], 0.008, wall, [1, 0, 0]), tube([-out / 2, wall * 0.6, (s * (long - 0.008)) / 2], [out / 2, wall * 0.6, (s * (long - 0.008)) / 2], 0.008, wall * 1.2)); }
  // the ribs that keep the plates apart
  const ribs = twice([DIAL.clear + 0.002, ...SLOTS.map((s) => s.at + s.thick + 0.004)].map((z) => tube([-wide / 2 + 0.01, floor + 0.008, z], [wide / 2 - 0.01, floor + 0.008, z], 0.003, 0.018)));
  g.add(mesh([flat, ...low, ...ribs], paint.dark));
  if (rest.length) { const p = twice(rest.map(plate)).map((x) => moved(x.rotateZ(-Math.PI / 2), 0, up, 0)); g.add(mesh(p, paint.plate)); }
  g.userData = { up }; return g;
}
