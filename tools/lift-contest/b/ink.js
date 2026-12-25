/**
 * The one mark of this entry: a rep is one brush stroke. Left to right is time, up and down is where the lift is, so the
 * shape is the lift's own tempo: a long fall, a pause, a quick rise. Where the figure stops on the way the brush lifts off,
 * so a lift being learned is a broken stroke and a known one is whole. Pure: numbers in, SVG path text out.
 */
import { repAt, farCard } from '../core.js';
import { moveFor } from '../../../src/strength/technique.js';

const STEP = 0.05;
const cache = new Map();

/** A rep as the points of its stroke, x and y from 0 to 1, with the second each is reached. */
export function strokeOf(ex, slow) {
  const key = `${ex}${slow}`;
  if (cache.has(key)) return cache.get(key);
  const len = repAt(ex, 0, slow).len;
  const up = farCard(moveFor(ex)) === 'top';
  const pts = [];
  for (let s = 0; s < len; s += STEP) {
    const r = repAt(ex, s, slow);
    if (r.dir === 'top') break;
    pts.push({ s, y: up ? 1 - r.t : r.t, t: r.t, dir: r.dir, side: r.side, off: r.dir === 'held' });
  }
  const last = pts.at(-1).s;
  let x = 0;
  for (const p of pts) { p.x = x; x += p.off ? 0.3 : 1; } // a stop is a gap in the ink, not a long blank
  for (const p of pts) p.x /= pts.at(-1).x;
  for (let pass = 0; pass < 2; pass++) { // a hand rounds the corners
    const y = pts.map((p) => p.y);
    pts.forEach((p, i) => { const n = Math.min(4, i, pts.length - 1 - i); p.y = y.slice(i - n, i + n + 1).reduce((m, v) => m + v, 0) / (2 * n + 1); });
  }
  const out = { pts, len, last };
  cache.set(key, out);
  return out;
}

/** Where on the slow stroke each still stands: the seconds it is reached and left, or null when it isn't part of the rep. */
export function knots(ex, stills) {
  const { pts } = strokeOf(ex, true);
  return stills.map(({ hold }) => {
    if (!hold) return null;
    if (hold.t === 0) return { from: 0, to: 0, x: 0, y: pts[0].y };
    const on = pts.filter((p) => (hold.t === 1 ? p.dir === 'bottom' : p.dir === 'held' && p.side === (hold.way === 'out' ? 'down' : 'up')));
    const mid = on[on.length >> 1];
    return { from: on[0].s, to: on.at(-1).s + STEP, x: mid.x, y: mid.y };
  });
}

/** How hard the brush presses along the stroke: set down, thinning as it falls, leaning in at the turn, flicked off at the end. */
const press = (x) => (x < 0.5 ? 0.62 + 0.38 * Math.cos(Math.PI * 2 * x) ** 2 : Math.max(0.03, 1 - ((x - 0.5) / 0.5) ** 1.7));

/** One brush stroke as a closed path, drawn as far as second `upTo`. box: {x, y, w, h} in pixels; fat: brush width. dry: bristle marks where the brush runs out. */
export function brush(stroke, box, fat, { upTo = Infinity, seed = 1, dry = false } = {}) {
  const P = stroke.pts.map((p) => [box.x + p.x * box.w, box.y + p.y * box.h]);
  const N = P.length;
  const nib = P.map(([x, y], i) => { // both edges of the brush at every point
    const a = P[Math.max(0, i - 2)]; const b = P[Math.min(N - 1, i + 2)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (fat / 2) * press(stroke.pts[i].x) * (1 + 0.09 * Math.sin(seed * 7.3 + i * 0.31));
    return { x, y, nx: (-(b[1] - a[1]) / d) * w, ny: ((b[0] - a[0]) / d) * w };
  });
  const runs = [[]];
  stroke.pts.forEach((p, i) => {
    if (p.s > upTo) return;
    if (p.off) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(i);
  });
  const poly = (L, R) => `M${[...L, ...R.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  const side = (i, k) => [nib[i].x + nib[i].nx * k, nib[i].y + nib[i].ny * k];
  return runs.filter((r) => r.length > 4).map((run) => {
    const end = (j) => Math.sqrt(Math.min(1, (0.25 + Math.min(j, run.length - 1 - j)) / 5));
    let d = poly(run.map((i, j) => side(i, end(j))), run.map((i, j) => side(i, -end(j))));
    if (dry) for (const [k, from, to] of [[0.62, 0.05, 0.27], [-0.5, 0.6, 0.93], [0.12, 0.7, 0.97], [0.6, 0.66, 0.9]]) {
      const on = run.filter((i, j) => stroke.pts[i].x > from && stroke.pts[i].x < to && j > 2 && j < run.length - 3);
      if (on.length > 4) d += poly(on.map((i, j) => side(i, k + 0.07 * Math.sin((Math.PI * j) / (on.length - 1)))), on.map((i, j) => side(i, k - 0.07 * Math.sin((Math.PI * j) / (on.length - 1)))));
    }
    return d;
  }).join('');
}

/** A row of strokes, one a rep. Returns the path of reps from..to and each rep's box. */
export function row(ex, { n, w, h, seed = 0 }) {
  const stroke = strokeOf(ex, false);
  const step = w / n;
  const wide = Math.min(step * 0.78, h * 1.5);
  const fat = Math.min(h * 0.24, step * 0.17);
  const tall = Math.min(h - fat * 1.4, wide * 1.1);
  const box = (k) => ({ x: step * k + (step - wide) / 2, y: (h - tall) / 2, w: wide, h: tall });
  const some = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, k) => brush(stroke, box(from + k), fat, { seed: seed * 13 + from + k + 1 })).join('');
  const now = (k, upTo) => brush(stroke, box(k), fat, { seed: seed * 13 + k + 1, upTo });
  return { some, now };
}
