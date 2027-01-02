/**
 * The lifter's shoes, built in code in metres round the foot's own bone: a low trainer and a high-top of our own drawing.
 * No maker's mark on either: no swoosh, stripes, star, figure, letters or numbers.
 */
import * as T from './vendor/three.js';
import { SHAPES } from './outfits.ts';
import { add, sub, mul, unit, cross, clamp, mix, smooth, slerp, qmul, qinv, turn, NONE } from './maths.ts';

const paint = (color, rough, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...more });
/** A curve through [x, y] points, eased between each two. */
const line = (list) => (u) => { const n = Math.max(list.findIndex(([x]) => x >= u), 1), [p, q] = [list[n - 1], list[n]], k = Math.min(Math.max((u - p[0]) / (q[0] - p[0]), 0), 1); return p[1] + (q[1] - p[1]) * k * k * (3 - 2 * k); };
/** A smooth curve through points a step apart: u 0 to n - 1. */
const through = (list) => (u) => { const i = clamp(Math.floor(u), 0, list.length - 2), t = clamp(u - i), P = (k) => list[clamp(k, 0, list.length - 1)]; return list[0].map((_, a) => { const [p, q, r, s] = [-1, 0, 1, 2].map((d) => P(i + d)[a]); return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))); }); };
// half-widths to the big-toe side and the little-toe side, from heel (0) to toe (1), and how the outline rounds off at both ends
const inner = line([[0, 0.036], [0.18, 0.041], [0.42, 0.042], [0.68, 0.05], [1, 0.049]]), outer = line([[0, 0.034], [0.18, 0.037], [0.45, 0.044], [0.68, 0.05], [1, 0.04]]);
const round = (u) => (u < 0.16 ? Math.sqrt(Math.max(1 - (1 - u / 0.16) ** 2, 0)) : u > 0.7 ? Math.max(1 - ((u - 0.7) / 0.3) ** 2.7, 0) ** 0.5 : 1);
const N = 44, at = (i) => (1 - Math.cos((Math.PI * i) / N)) / 2; // stations, closer at the ends where it turns

/** What both shapes are built with: meshes added to g, turned so their faces look out. */
function kit(g) {
  const mesh = (pts, t2, m) => { const mean = pts.reduce((c, p) => add(c, p), [0, 0, 0]).map((x) => x / pts.length); let way = 0; for (let i = 0; i < t2.length; i += 3) { const [a, b, c] = [pts[t2[i]], pts[t2[i + 1]], pts[t2[i + 2]]], n = cross(sub(b, a), sub(c, a)), m2 = sub(a, mean); way += n[0] * m2[0] + n[1] * m2[1] + n[2] * m2[2]; }
    if (way < 0) t2.reverse(); const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(new Float32Array(pts.flat()), 3)); s.setIndex(t2); s.computeVertexNormals(); const x = new T.Mesh(s, m); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  const grid = (rows, m, ring = false) => { const w = rows[0].length, t2 = []; for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k + (ring ? 0 : 1) < w; k++) { const p = r * w + k, q = r * w + ((k + 1) % w); t2.push(p, p + w, q, q, p + w, q + w); } return mesh(rows.flat(), t2, m); };
  /** Several pieces of one color as one mesh: fewer things to draw. */
  const pieces = (list, m) => { const pts = [], t2 = []; for (const rows of list) { const one = grid(rows, m, true), n = pts.length; g.remove(one); pts.push(...rows.flat()); for (const i of one.geometry.index.array) t2.push(i + n); one.geometry.dispose(); } const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(new Float32Array(pts.flat()), 3)); s.setIndex(t2); s.computeVertexNormals(); const x = new T.Mesh(s, m); x.castShadow = x.receiveShadow = true; x.userData.each = list.map((rows) => rows.flat().length); g.add(x); return x; };
  return { mesh, grid, pieces };
}
/** The foot at rest in the shoe's own space: x from the middle of the foot, y off the floor, z ahead. */
function measures({ foot, bones }) { const mid = (foot.x[0] + foot.x[1]) / 2, heel = foot.z[0] - 0.009; return { ankle: bones.find((b) => b.name === 'foot.L').head, mid, heel, long: foot.z[1] + 0.012 - heel }; }
/** The sole's outline at one height, `off` outside the upper: the same all round, a little less at the very ends. */
const outline = ({ heel, long }) => (off, y) => [...Array.from({ length: N + 1 }, (_, i): [typeof outer, number] => [outer, i]), ...Array.from({ length: N - 1 }, (_, i): [typeof outer, number] => [inner, N - 1 - i])].map(([side, i]) => { const u = at(i), s = side === outer ? 1 : -1, w = side(u) * round(u), n = 0.004 + off; return [s * (w + n * Math.min(round(u) * 1.6, 1)), y, heel + u * long + (u < 0.16 ? -n * (1 - u / 0.16) : u > 0.7 ? n * ((u - 0.7) / 0.3) ** 2 : 0)]; });

/** The last of a sole's rings, and that ring drawn together on its middle line, so the bottom is closed when he shows it. */
const under = (ring) => [ring, ring.map(([, y, z]) => [0, y, z])];

/** A flat trainer: a sole of one height all round, an upper lofted heel to toe, a padded collar, a tongue and laces. */
function low(info, g) {
  const { ankle, mid, heel, long } = measures(info), { grid } = kit(g), loop = outline({ heel, long }), SOLE = 0.024;
  const high = line([[0, 0.086], [0.1, 0.089], [0.3, 0.09], [0.42, 0.087], [0.62, 0.062], [0.78, 0.053], [0.92, 0.048], [1, 0.038]]); // the ridge
  /** A point of the upper: u heel to toe, a 0 (little-toe edge of the sole) to 1 (big-toe edge), out: how far off it. */
  const upper = (u, a, off = 0) => { const th = a * Math.PI, c = Math.cos(th), w = (c > 0 ? outer(u) : inner(u)) * round(u) + off, e = 0.5 + 0.3 * Math.min(Math.max((u - 0.2) / 0.25, 0), 1) * (1 - Math.min(Math.max((u - 0.6) / 0.25, 0), 1)), h = (high(u) - SOLE) * (0.5 + 0.5 * round(u) ** 0.8) + off; return [Math.sign(c) * Math.abs(c) ** e * w, SOLE - 0.003 + h * Math.sin(th) ** e, heel + u * long + (u < 0.16 ? 0.004 * Math.sin(th) ** 2 * (1 - u / 0.16) ** 2 : 0)]; };
  const m = { side: paint(0, 0.72), collar: paint(0, 0.72), tongue: paint(0, 0.8, { side: T.DoubleSide }), laces: paint(0, 0.55), sole: paint(0, 0.55), tread: paint(0, 0.8) };
  grid(Array.from({ length: N + 1 }, (_, i) => Array.from({ length: 29 }, (_, k) => upper(at(i), k / 28))), m.side);
  // the sole: the same outline a little larger, its side one even band with soft edges, a dark tread under it
  grid([loop(-0.012, SOLE - 0.001), loop(-0.003, SOLE), loop(-0.0008, SOLE - 0.0012), loop(0, SOLE - 0.004), loop(0.0006, 0.013), loop(0, 0.0055)], m.sole, true); grid([loop(0, 0.0055), loop(-0.0006, 0.001), loop(-0.004, 0), ...under(loop(-0.03, 0))], m.tread, true);
  // the collar: a padded roll round the back and sides of the ankle, its two ends going down beside the tongue
  const RIM = 40, roll = Array.from({ length: RIM + 1 }, (_, i) => { const a = (0.13 + (0.74 * i) / RIM) * Math.PI * 2, tip = Math.min(1, 0.25 + Math.min(i, RIM - i) / 6), c = Math.cos(a), s = Math.sin(a), at2 = [ankle[0] + 0.004 - mid + s * 0.0338, 0.0785 + (c > 0 ? 0.003 * c : 0.006 * -c), 0.012 + c * (c > 0 ? 0.051 : 0.0475)], out = unit([s / 0.0355, 0, c / 0.053]); return Array.from({ length: 11 }, (_, k) => { const b = (k / 10) * Math.PI * 2; return [at2[0] + out[0] * Math.cos(b) * 0.0068 * tip, at2[1] + Math.sin(b) * 0.0125 * tip, at2[2] + out[2] * Math.cos(b) * 0.0068 * tip]; }); });
  grid(roll, m.collar);
  // the tongue stands up in front of the ankle; the laces cross it
  grid(Array.from({ length: 12 }, (_, i) => { const u = 0.63 - (0.25 * i) / 11, rise = Math.max((i - 7) / 4, 0); return Array.from({ length: 9 }, (_, k) => { const p = upper(u, 0.34 + (0.32 * k) / 8, 0.0016 + 0.004 * rise); return [p[0] * (1 - 0.1 * rise), p[1] + 0.01 * rise, p[2] + 0.013 * rise]; }); }), m.tongue);
  for (let i = 0; i < 5; i++) { const u = 0.605 - i * 0.045, rows = Array.from({ length: 13 }, (_, k) => { const a = 0.31 + (0.38 * k) / 12, p = upper(u + (k % 12 ? 0 : 0.002), a, 0.0022), end = Math.min(k, 12 - k) ? 1 : 0.4; return Array.from({ length: 7 }, (_, j) => { const b = (j / 6) * Math.PI * 2; return [p[0], p[1] + Math.sin(b) * 0.0022 * end, p[2] + Math.cos(b) * 0.0034 * end]; }); }); grid(rows, m.laces); }
  return { wear: (look) => { for (const s of SHAPES.low) m[s].color.set(look[s]); }, bends: [] };
}

/** The high-top's side view at rest, [z, y]: its back from the floor up, and the ridge from the toe box to the front of its cuff. */
const BACK = line([[0.027, -0.0555], [0.05, -0.0568], [0.088, -0.0485], [0.118, -0.0455], [0.136, -0.0425], [0.2, -0.0425]]);
const LAST = [[0.150, 0.027, 0.150, 0.0695], [0.090, 0.027, 0.124, 0.079], [0.025, 0.027, 0.104, 0.091], [-0.030, 0.027, 0.0885, 0.105], [-0.0555, 0.032, 0.077, 0.119], [-0.050, 0.090, 0.068, 0.133], [-0.0425, 0.136, 0.062, 0.146]];
/**
 * A high-top. Its upper is one skin laid through slices that turn from upright at the toes to level at the cuff, as a shoe
 * goes on; the panels are colors on it, each edge raised and stitched. From the ankle bone up it follows the shin.
 */
function high(info, g) {
  const { heel, long } = measures(info), { grid, pieces } = kit(g), loop = outline({ heel, long }), SOLE = 0.034, toe = heel + long;
  const ridge = line([[0.150, 0.0695], [0.175, 0.062], [0.200, 0.057], [toe, 0.047]]);
  const spring = (z) => 0.013 * clamp(((z - heel) / long - 0.85) / 0.17) ** 2; // the toes are lifted a little
  /** The slice at q (0 the tip of the toes, 1 the ball, 2 the top): its low back end A and its high front end B, as [z, y]. */
  const slice = (q) => { if (q < 1) { const z = toe - (toe - 0.150) * (1 - Math.cos((q * Math.PI) / 2)); return [[z, 0.027], [z, 0.027 + (ridge(z) - 0.027) * (0.5 + 0.5 * round((z - heel) / long) ** 0.8)]]; } const [a, b, c, d] = last((q - 1) * 6); return [[q > 1.66 ? BACK(b) : a, b], [c, d]]; };
  /** How wide it is at a height and a place along the foot: the foot's own outline low down, an ankle's oval at the cuff. */
  const wide = (y, z, s) => { const u = (z - heel) / long, up = smooth(0.05, 0.115, y), t = (r) => Math.sqrt(1 - (1 - clamp((z - BACK(y)) / r)) ** 2), foot = (s > 0 ? outer : inner)(clamp(u)) * (u > 0.5 ? round(u) : t(0.045)); return mix(foot, (s > 0 ? 0.0385 : 0.0405) * t(0.052), up); };
  /** A point of the upper: q along the slices, a 0 (little-toe side) to 1 round over the ridge, off: how far out of it. */
  const upper = (q, a, off = 0) => {
    const [A, B] = slice(q), s = a < 0.5 ? 1 : -1, t = 1 - Math.abs(1 - 2 * a), level = smooth(1.45, 1.95, q), e = 0.52 + 0.3 * smooth(1.6, 1.05, q) * smooth(0.55, 1, q) + 0.2 * smooth(1, 1.5, q), th = (t * Math.PI) / 2;
    const v = mix(Math.sin(th) ** e, (1 - Math.cos(2 * th)) / 2, level), f = mix(Math.cos(th) ** e, t < 0.5 ? 1 : Math.sin(2 * th), level), d = unit([0, B[1] - A[1], B[0] - A[0]]), z = mix(A[0], B[0], v), y = mix(A[1], B[1], v);
    return [s * (wide(y, z, s) * f + off * mix(f, Math.sin(2 * th), level)), y + spring(z) + d[1] * off * (2 * v - 1), z + d[2] * off * (2 * v - 1)];
  };
  /** Where round the slice the skin is x out from the middle, near the ridge. */
  const aside = (q, x) => { let [a, b] = [0.25, 0.5]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (upper(q, m)[0] > Math.abs(x)) a = m; else b = m; } return x > 0 ? a : 1 - a; };

  const colors = Object.fromEntries(['toe', 'side', 'heel', 'collar', 'stay', 'tongue'].map((s) => [s, { value: new T.Color() }]));
  const m = { upper: panels(colors), tongue: paint(0, 0.85), laces: paint(0, 0.7), hole: paint(0x0b0f18, 0.6), sole: paint(0, 0.55), tread: paint(0, 0.75) };
  const Q = 72, A = 64, skin = Array.from({ length: Q + 1 }, (_, i) => { const q = i < 20 ? i / 20 : 1 + (i - 20) / (Q - 20); return Array.from({ length: A + 1 }, (_, k) => { const p = upper(q, k / A), gap = throat(p) ; return gap > 0 ? upper(q, k / A, -0.0075 * gap) : p; }); });
  // over the rim and down inside: a padded edge
  for (let i = 1; i <= 8; i++) { const b = (Math.min(i, 6) / 6) * Math.PI, r = 0.0052, down = i > 6 ? 0.012 * (i - 6) : 0; skin.push(Array.from({ length: A + 1 }, (_, k) => { const p = upper(2, k / A, -r * (1 - Math.cos(b))); return [p[0], p[1] + r * Math.sin(b) - down, p[2]]; })); }
  const top = grid(skin, m.upper);
  // the sole: a thick cup, highest at the heel and lifted a little at the toes, with a lip, a groove round it and a tread of another color
  const lift = ([x, y, z]) => { const u = (z - heel) / long, rise = 0.003 * smooth(0.35, 0.05, u) - 0.004 * smooth(0.35, 0.6, u) * smooth(0.98, 0.8, u); return [x, y + spring(z) + rise * smooth(0.012, SOLE, y), z]; }, cup = (list) => list.map(([o, y]) => loop(o, y).map(lift));
  grid(cup([[-0.012, SOLE - 0.002], [-0.003, SOLE], [-0.0006, SOLE - 0.0012], [0.0004, SOLE - 0.004], [0.0006, SOLE - 0.0066], [-0.0006, SOLE - 0.0074], [-0.0006, SOLE - 0.0084], [0.0009, SOLE - 0.0094], [0.0022, 0.018], [0.002, 0.0125], [0.0004, 0.0115]]), m.sole, true);
  grid(cup([[0.0004, 0.0115], [0.0024, 0.0108], [0.0024, 0.004], [0.0012, 0.0008], [-0.003, 0]]).concat(under(cup([[-0.03, 0]])[0])), m.tread, true);
  // the tongue: a pad that comes out of the throat and stands over the rim
  const spine = through([[0.121, 0.0785], [0.103, 0.0895], [0.0865, 0.1045], [0.0745, 0.1195], [0.066, 0.1345], [0.0625, 0.149], [0.0635, 0.1625]]);
  const T1 = 30, tongue = Array.from({ length: T1 + 1 }, (_, i) => { const u = (i / T1) * 6, [z, y] = spine(u), [z2, y2] = spine(Math.min(u + 0.05, 6)), [z1, y1] = spine(Math.min(u + 0.05, 6) - 0.05), d = unit([0, y2 - y1, z2 - z1]), n = [0, -d[2], d[1]], w = mix(0.013, 0.0235, smooth(1, 5, u)) * (u > 5.4 ? Math.sqrt(1 - ((u - 5.4) / 0.72) ** 2) : 1), thick = mix(0.003, 0.0052, smooth(3.6, 5, u)) * (u > 5.6 ? Math.sqrt(1 - ((u - 5.6) / 0.45) ** 2) : 1);
    return Array.from({ length: 24 }, (_, k) => { const b = (k / 24) * Math.PI * 2, x = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.7 * w, h = Math.sin(b) * thick - (x * x) / 0.075 - 0.0025 - 0.0032 * smooth(1.2, 3, u) * smooth(5.4, 4.7, u); return [x, y + n[1] * h, z + n[2] * h]; }); });
  tongue.push(tongue[T1].map(() => mul(tongue[T1].reduce(add), 1 / 24))); const pad = grid(tongue, m.tongue, true); // its end closed
  // the laces: a flat band straight across in each row, each end down a hole in the stay
  const bands = [], holes = [];
  for (let i = 0; i < ROWS; i++) {
    const q = rowAt(i), x0 = 0.0175 + 0.0035 * (i / (ROWS - 1)), K = 18;
    const frame = (x) => { const a = Math.abs(x) < 1e-6 ? 0.5 : aside(q, x), p = upper(q, a), along = unit(sub(upper(q + 0.01, a), p)), o = unit(cross(unit(sub(upper(q, Math.min(a + 0.01, 1)), upper(q, Math.max(a - 0.01, 0)))), along)); return { p, along, out: o[2] < 0 ? mul(o, -1) : o }; };
    bands.push(Array.from({ length: K + 1 }, (_, k) => { const x = x0 * (1 - (2 * k) / K), { p, along, out } = frame(x), e = Math.min(k, K - k), c = add(p, mul(out, (e < 2 ? [-0.0014, 0.0014][e] : 0.002) + 0.0012 * (1 - (x / x0) ** 2))), thin = e ? 1 : 0.7; return Array.from({ length: 10 }, (_, j) => { const b = (j / 10) * Math.PI * 2; return add(c, add(mul(along, Math.cos(b) * 0.0034 * thin), mul(out, Math.sin(b) * 0.0015))); }); }));
    for (const s of [1, -1]) { const { p, along, out } = frame(s * (x0 + 0.0006)), over = unit(cross(along, out)); holes.push([[0.0001, -0.001], [0.0046, -0.001], [0.0046, 0.0005], [0.0036, 0.0009], [0.0026, 0.0003], [0.0001, 0.0002]].map(([rad, h]) => Array.from({ length: 14 }, (_, j) => { const b = (j / 14) * Math.PI * 2; return add(add(p, mul(out, h)), add(mul(along, Math.cos(b) * rad), mul(over, Math.sin(b) * rad))); }))); }
  }
  // a loop at the back to pull it on by
  const pull = through([[-0.0445, 0.110], [-0.0492, 0.122], [-0.0500, 0.138], [-0.0462, 0.1485], [-0.0395, 0.1475], [-0.0365, 0.138]]);
  const tab = Array.from({ length: 21 }, (_, i) => { const u = i / 4, [z, y] = pull(u), [z2, y2] = pull(u < 5 ? u + 0.02 : u), [z1, y1] = pull(u < 5 ? u : u - 0.02), d = unit([0, y2 - y1, z2 - z1]); return Array.from({ length: 12 }, (_, k) => { const b = (k / 12) * Math.PI * 2, x = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.4 * 0.0075, h = Math.sin(b) * 0.0011; return [x, y - d[2] * h, z + d[1] * h]; }); });
  const soft = [top, pad, pieces(bands, m.laces), pieces(holes, m.hole), grid(tab, m.tongue, true)];
  return { wear: (look) => { for (const s of SHAPES.high) (colors[s]?.value ?? m[s].color).set(look[s]); m.tongue.color.set(look.tongue); }, bends: soft };
}
const ROWS = 6, rowAt = (i) => 1.2 + (0.68 * i) / (ROWS - 1);
/** How far inside the throat (the gap the tongue shows through) a point of the high-top is, 0..1. */
const throat = ([x, y, z]: number[]) => smooth(0.0135, 0.011, Math.abs(x)) * smooth(0.127, 0.121, z) * smooth(0.074, 0.078, y) * smooth(0.03, 0.05, z);

/** The high-top's upper: which panel a point belongs to is worked out from where it lies at rest, so every edge is clean at any distance. */
function panels(colors) {
  const m = paint(0xffffff, 0.62);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, colors);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = rest;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAt; uniform vec3 toe; uniform vec3 side; uniform vec3 heel; uniform vec3 collar; uniform vec3 stay; uniform vec3 tongue; float raised = 0.0;
// one panel laid over what is there: d is how far inside its edge we are, metres
void lay(inout vec3 c, vec3 with_, float d, float run, float thick) {
  float px = fwidth(d), e = max(0.0004, px * 0.7), on = smoothstep(-e, e, d), near = smoothstep(0.0012, 0.0005, px); c *= 1.0 - 0.45 * (1.0 - on) * exp(min(d, 0.0) / 0.0011);
  float thread = near * smoothstep(0.0006, 0.0003, abs(d - 0.0028)) * smoothstep(0.15, 0.3, abs(fract(run / 0.0034) - 0.5));
  c = mix(c, with_ * (1.0 - 0.22 * near * smoothstep(0.0007, 0.0003, abs(d - 0.0028))) + 0.1 * thread, on); raised = mix(raised, thick, smoothstep(-e - 0.0003, e + 0.0003, d)) - 0.0003 * thread * on; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float x = abs(vAt.x), y = vAt.y, z = vAt.z; vec3 c = side;
float cap = (z - 0.158 - 0.42 * (y - 0.034)) * 0.92; lay(c, toe, cap, vAt.x + y, 0.0010);
float back = (0.050 - 0.95 * (y - 0.034) - z) * 0.725; lay(c, heel, back, y, 0.0010);
float along = y - 0.052, vent = length(vec2(back + 0.0085, mod(along, 0.0085) - 0.00425)); if (along > 0.0 && along < 0.034) { float hole = smoothstep(0.0017, 0.0013, vent); c *= 1.0 - 0.85 * hole; raised -= 0.0008 * hole; }
float cuff = (y - 0.108 - 0.16 * z) * 0.98; lay(c, collar, cuff, z + x, 0.0014); { float k = clamp(cuff / 0.026, 0.0, 1.0); raised += 0.0022 * on01(cuff) * (0.5 - 0.5 * cos(k * 12.5664)); }
float half_ = 0.0275 + 0.05 * (y - 0.08), low = 0.137 - z; float strip = min(min(half_ - x, z - 0.02), 0.0275 - length(vec2(x, max(0.012 - low, 0.0) * 1.4)) + max(low - 0.012, 0.0) * 3.0); lay(c, stay, strip, y - z, 0.0010);
float gap = min(min(0.0125 - x, 0.1245 - z), z - 0.03); c = mix(c, tongue * 0.35, smoothstep(0.0, 0.0008, gap));
diffuseColor.rgb = c; }`).replace('float raised = 0.0;', 'float raised = 0.0; float on01(float d) { return smoothstep(0.0, 0.002, d); }')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float det = dot(px, a) * faceDirection; vec3 g = sign(det) * (dFdx(raised) * a + dFdy(raised) * b); normal = normalize(abs(det) * normal - g); }`);
  };
  return m;
}

const BUILD = { low, high };
/**
 * One shoe. side: 1 his left, -1 his right. look: { shape, a color for each slot } as an outfit has it (outfits.ts), colors as numbers.
 * Answers { group, wear(look), bend(foot, shin) }: put the group where the foot bone is, turned as it is; bend() lets a cuff follow the shin.
 */
export function makeShoe(info, side, look) {
  const { ankle, mid } = measures(info), group = new T.Group(); let shape = null, now = null, soft = [];
  const off = side * (mid - ankle[0]);
  const wear = (want) => {
    if (want.shape !== shape) {
      group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); group.clear(); shape = want.shape;
      const g = new T.Group(); now = BUILD[shape](info, g); g.position.set(off, -ankle[1], -ankle[2]); g.scale.x = side; group.add(g);
      // what follows the shin: how much of its turn each point takes, none at the bone and all of it at the rim
      soft = now.bends.map((m) => { const p = m.geometry.attributes.position, rest = p.array.slice(), much = Float32Array.from({ length: p.count }, (_, i) => follow(rest[i * 3 + 1], rest[i * 3 + 2])); let from = 0; for (const n of m.userData.each ?? []) { much.fill(much.subarray(from, from + n).reduce((a, b) => a + b, 0) / n, from, from + n); from += n; } /* a lace or an eyelet keeps its shape */ m.geometry.setAttribute('rest', new T.BufferAttribute(rest, 3)); return { g: m.geometry, p, rest, much, last: null, mark: much.indexOf(Math.max(...much)) }; });
    }
    now.wear(want);
  };
  const bend = (foot, shin) => {
    if (!soft.length) return; const rel = qmul(qinv(foot), shin);
    for (const s of soft) {
      const { p, rest, much, mark } = s, a = p.array; if (s.last && s.at === a[mark * 3 + 1] && rel.every((v, k) => Math.abs(v - s.last[k]) < 1e-4)) continue; // as it was, and nothing else has moved it (lifts/gear.ts bends toes)
      const steps = Array.from({ length: 33 }, (_, k) => slerp(NONE, rel, k / 32));
      for (let i = 0; i < p.count; i++) { if (!much[i]) continue; const v = turn(steps[Math.round(much[i] * 32)], [side * rest[i * 3] + off, rest[i * 3 + 1] - ankle[1], rest[i * 3 + 2] - ankle[2]]); a[i * 3] = side * (v[0] - off); a[i * 3 + 1] = v[1] + ankle[1]; a[i * 3 + 2] = v[2] + ankle[2]; }
      p.needsUpdate = true; s.g.computeVertexNormals(); s.last = rel; s.at = a[mark * 3 + 1];
    }
  };
  wear(look); return { group, wear, bend };
}
/** Which slice a point of the high-top lies in, 1 the ball to 2 the top. */
const last = through(LAST), sliceOf = (y, z) => { let [a, b] = [0, 6]; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, [az, ay, bz, by] = last(m); if ((bz - az) * (y - ay) - (by - ay) * (z - az) > 0) a = m; else b = m; } return 1 + a / 6; };
/** How much of the shin's turn a point of the high-top takes: slice by slice down the instep, so the lace rows stay level and close up evenly; behind, from the ankle bone up. */
const follow = (y, z) => (z > 0.118 ? 0 : clamp((sliceOf(y, z) - 1.2) / 0.62) * smooth(0.05, mix(0.118, 0.085, smooth(-0.02, 0.05, z)), y) * smooth(0.118, 0.108, z));
