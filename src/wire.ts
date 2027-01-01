/**
 * The wire: one live line from where something is known to what it is about. It knows nothing of lifts or rests: points in, light out.
 *   route(points, r)  a line through the points, its corners rounded by r. @returns
 *   drawRail(x, route, o)  the way it can go, asleep
 *   drawWire(x, route, { from, to, color, power, width, bare, edge })  the live stretch, from and to in px along it; bare: the last px of the way with no glow round them, edge: the dark that keeps those apart from what they lie over
 *   drawLanding(x, [px, py], { color, power, ring, bare })  where it arrives: the light it throws (bare: none) and the ring that closes on the spot
 */
export function route(points, r = 16): {at(s), length, pts} {
  const pts = [];
  const push = (p) => { const l = pts.at(-1); if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.4) pts.push(p); };
  points.forEach((p, i) => {
    const a = points[i - 1], b = points[i + 1];
    if (!a || !b) return push(p);
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la / 2, lb / 2);
    const s = [p[0] + ((a[0] - p[0]) / (la || 1)) * k, p[1] + ((a[1] - p[1]) / (la || 1)) * k], e = [p[0] + ((b[0] - p[0]) / (lb || 1)) * k, p[1] + ((b[1] - p[1]) / (lb || 1)) * k];
    for (let n = 0; n <= 10; n++) { const u = n / 10, v = 1 - u; push([v * v * s[0] + 2 * u * v * p[0] + u * u * e[0], v * v * s[1] + 2 * u * v * p[1] + u * u * e[1]]); }
  });
  const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = far.at(-1);
  const at = (s) => { const v = Math.max(0, Math.min(length, s)); let i = 1; while (i < far.length - 1 && far[i] < v) i++; const u = (v - far[i - 1]) / (far[i] - far[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; };
  const cut = (a, b) => [at(a), ...pts.filter((_, i) => far[i] > a && far[i] < b), at(b)];
  return { pts, length, at, cut, lengthTo: (i) => far[i] };
}
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
const line = (x, pts, style, w) => { x.strokeStyle = style; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };

export function drawRail(x, way, { color = [58, 72, 112], power = 1, width = 6 }: { color?: any; power?: number; width?: number } = {}) {
  x.save(); x.lineCap = x.lineJoin = 'round';
  line(x, way.pts, `rgba(0,0,0,${0.55 * power})`, width + 5);
  line(x, way.pts, rgba(color, 0.55 * power), width);
  line(x, way.pts, `rgba(4,8,20,${0.75 * power})`, width - 3);
  x.restore();
}
/** Light that falls off like light: a wide faint one, a near one, the body, the hot core. The head runs a little ahead, brighter. */
export function drawWire(x, way, { from = 0, to = way.length, color, power = 1, width = 6, head = 0, bare = 0, edge = null }: { from?: number; to?: any; color?: any; power?: number; width?: number; head?: number; bare?: number; edge?: any } = {}) {
  if (to - from < 1 || power < 0.01) return;
  const pts = way.cut(from, to), hot = color.map((c) => c + (255 - c) * 0.72);
  x.save(); x.lineCap = x.lineJoin = 'round';
  x.globalCompositeOperation = 'lighter';
  const lit = bare ? Math.min(to, way.length - bare) : to; if (bare) x.lineCap = 'butt';
  if (lit - from > 1) for (const [w, a] of [[width * 7, 0.035], [width * 4.4, 0.055], [width * 2.6, 0.12]]) line(x, bare ? way.cut(from, lit) : pts, rgba(color, a * power), w);
  x.lineCap = 'round';
  x.globalCompositeOperation = 'source-over';
  if (edge && to > lit + 1) line(x, way.cut(Math.max(from, lit), to), rgba(edge, 0.7 * power), width + 2.4);
  line(x, pts, rgba(color.map((c) => c * 0.86), power), width);
  line(x, pts, rgba(hot, 0.85 * power), width * 0.36);
  if (head > 0.01) {
    const n = 14, tail = 170;
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const b = to - (tail * i) / n, a = Math.max(from, b - tail / n); if (b <= from) break; line(x, way.cut(a, b), rgba(hot, head * power * 0.5 * (1 - i / n) ** 2), width * 0.9); }
    const p = way.at(to); glow(x, p, 46, hot, 0.5 * head * power);
  }
  x.restore();
}
export function glow(x, [px, py], r, color, a) {
  const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rgba(color, a)); g.addColorStop(0.35, rgba(color, a * 0.42)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
}
/** ring: 1 wide open and unseen .. 0 closed on the spot. */
export function drawLanding(x, p, { color, power = 1, ring = 0, r = 13, bare = false }: { color?: any; power?: number; ring?: number; r?: number; bare?: boolean } = {}) {
  if (power < 0.01) return;
  const hot = color.map((c) => c + (255 - c) * 0.8);
  x.save(); x.globalCompositeOperation = 'lighter'; if (!bare) glow(x, p, 120, color, 0.3 * power);
  if (ring > 0.01) { x.strokeStyle = rgba(color, 0.9 * (1 - ring) * power); x.lineWidth = 3; x.beginPath(); x.arc(...p, r + 46 * ring, 0, 7); x.stroke(); }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = `rgba(4,8,20,${0.9 * power})`; x.beginPath(); x.arc(...p, r + 3, 0, 7); x.fill();
  x.fillStyle = rgba(color, power); x.beginPath(); x.arc(...p, r, 0, 7); x.fill();
  x.fillStyle = rgba(hot, power); x.beginPath(); x.arc(...p, r * 0.45, 0, 7); x.fill();
  x.restore();
}
