/**
 * His face and hair. The features are painted once, as strokes, into one small picture wrapped round his head: brows hair by hair,
 * lashes, lids, lips, stubble, the fade of his haircut. The skin shader lays it on (lifter.ts calls in here), so it costs one look-up,
 * only on his head, and softens by itself when he is far away. Where his features are comes from the bake (body.json, wear.face).
 * An original face: nobody's likeness.
 */
import * as T from './vendor/three.js';

/** The picture: half way round him (his nose to the back of his head, the other half is its mirror) by this many metres below and above the middle of his skull. */
const WRAP = { dots: 1024, below: 0.19, above: 0.13 };

/**
 * Paint it. Red: how much hair (or deep shade) lies here. Green: over half is redder skin, under half is paler. Blue: over half stands out, under half sinks in.
 * make(w, h) gives a canvas.
 */
export function paintFace({ hair, face }, make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })) {
  const N = WRAP.dots, [, cy, cz] = hair.from, tall = WRAP.below + WRAP.above, mm = N / tall / 1000, AWAY = 4000;
  let seed = 5; const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647, some = (a, b) => a + (b - a) * roll();
  const put = ([x, y, z]: number[]) => [(Math.atan2(x, z - cz) / Math.PI) * N, ((cy + WRAP.above - y) / tall) * N], step = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
  const layer = (v) => { const g = make(N, N).getContext('2d', { willReadFrequently: true }); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round'; return g; }, dark = layer(0), warm = layer(128), high = layer(128);
  const ink = (v, a) => `rgba(${v},${v},${v},${a})`;
  /** Fill or draw a shape with its edge blurred by `blur` millimetres. trace(g, dx) lays the path, moved dx sideways. */
  const soft = (g, trace, { v = 255, a = 1, blur = 0, wide = 0 }) => { g.save(); const off = blur ? AWAY : 0; if (blur) { g.shadowColor = ink(v, a); g.shadowBlur = blur * mm * 2; g.shadowOffsetX = off; } g.fillStyle = g.strokeStyle = blur ? '#000' : ink(v, a); g.lineWidth = wide * mm; g.beginPath(); trace(g, -off); if (wide) g.stroke(); else g.fill(); g.restore(); };
  const curve = (pts, close = false) => (g, dx) => { pts.forEach(([x, y], i) => { if (!i) g.moveTo(x + dx, y); else if (i < pts.length - 1) { const n = pts[i + 1]; g.quadraticCurveTo(x + dx, y, (x + n[0]) / 2 + dx, (y + n[1]) / 2); } else g.lineTo(x + dx, y); }); if (close) g.closePath(); };
  const oval = (p, rx, ry, turn = 0) => (g, dx) => { const [x, y] = put(p); g.ellipse(x + dx, y, rx * mm, ry * mm, turn, 0, 7); };
  /** Points along a line, moved by [across, up] millimetres. */
  const moved = (pts, x, y) => pts.map((p, i) => { const k = i / (pts.length - 1), [a, b] = put(p); return [a + (typeof x === 'function' ? x(k) : x) * mm, b - (typeof y === 'function' ? y(k) : y) * mm]; });
  const along = (pts, u) => { const f = Math.min(Math.max(u, 0), 0.9999) * (pts.length - 1), i = Math.floor(f), k = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; };
  const hairAt = (g, [x, y]: number[], turn, long, wide, v, a) => { const r = (turn * Math.PI) / 180, l = long * mm; g.strokeStyle = ink(v, a); g.lineWidth = wide * mm; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(r) * l * 0.5 + Math.sin(r) * l * 0.08, y - Math.sin(r) * l * 0.5 + Math.cos(r) * l * 0.08, x + Math.cos(r) * l, y - Math.sin(r) * l); g.stroke(); };
  const { up, low, lips, brow, tip, base, chin, wing, cheek, bridge, forehead } = face, corner = lips.part.at(-1);

  // ---- the color of living skin: blood near the surface at cheeks, nose and ears, paler over bone
  soft(warm, oval([cheek[0] - 0.004, cheek[1] - 0.004, cheek[2]], 17, 12), { v: 255, a: 0.24, blur: 9 }); soft(warm, oval(tip, 9, 8), { v: 255, a: 0.26, blur: 6 });
  { const x = N * 0.54, y = put([0, cy - 0.035, 1])[1]; soft(warm, (g, dx) => g.ellipse(x + dx, y, 22 * mm, 34 * mm, 0, 0, 7), { v: 255, a: 0.3, blur: 6 }); }
  soft(warm, oval([0.018, forehead[1], forehead[2]], 32, 13), { v: 60, a: 0.22, blur: 9 }); soft(warm, oval([0.05, cheek[1] + 0.009, cheek[2]], 11, 4, -0.35), { v: 0, a: 0.25, blur: 4 }); // the light catches forehead and cheekbone
  soft(warm, oval(bridge, 3, 14), { v: 30, a: 0.25, blur: 3 }); soft(warm, oval(chin, 10, 7), { v: 255, a: 0.1, blur: 6 });

  // ---- no skin is one flat color: soft blotches, and pores
  { const w = warm.getImageData(0, 0, N, N), h = high.getImageData(0, 0, N, N), sheet = (n) => { const g = Float32Array.from({ length: (n + 1) * (n + 1) }, () => roll() - 0.5); return (x, y) => { const u = (x / N) * n, v = (y / N) * n, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), k = j * (n + 1) + i; return (g[k] * (1 - s) + g[k + 1] * s) * (1 - t) + (g[k + n + 1] * (1 - s) + g[k + n + 2] * s) * t; }; }, big = sheet(28), mid = sheet(90), small = sheet(340);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; w.data[i] += 17 * big(x, y) + 15 * mid(x, y) + 13 * small(x, y); h.data[i] += 6 * small(x, y) + 3 * (roll() - 0.5); }
    warm.putImageData(w, 0, 0); high.putImageData(h, 0, 0); }

  // ---- stubble: a soft shade of dots over the lip, the chin and the jaw, up to the sideburns
  { const im = dark.getImageData(0, 0, N, N), deg = (p) => (put(p)[0] / N) * 180, aMouth = deg(corner), yOf = (y) => ((cy + WRAP.above - y) / tall) * N, top = Math.floor(yOf(cy + 0.0)), foot = Math.ceil(yOf(cy - 0.185));
    for (let y = top; y < Math.min(foot, N); y++) for (let x = 0; x < N * 0.62; x++) { const a = (x / N) * 180, at = cy + WRAP.above - (y / N) * tall;
      const cheekLine = base[1] - 0.004 - 0.009 * step(aMouth - 4, aMouth + 22, a) + 0.05 * step(aMouth + 16, 84, a), jaw = step(0.007, -0.02, at - cheekLine) * step(chin[1] - 0.055, chin[1] - 0.012, at) * (1 - step(80, 94, a)); // the top of the beard
      const k = jaw * (1 - 0.35 * step(lips.low[0][1] - 0.006, lips.low[0][1] + 0.004, at) * (1 - step(aMouth + 2, aMouth + 14, a)) * (1 - step(corner[1], corner[1] + 0.008, at)));
      if (k > 0) { const n = roll(); im.data[(y * N + x) * 4] = Math.min(255 * k * (0.2 + 0.29 * n * n + (n > 0.965 ? 0.16 : 0)), 255); } }
    dark.putImageData(im, 0, 0); }

  // ---- the haircut: skin at the nape and temples, fading up to thick on top, a natural broken front edge
  { const im = dark.getImageData(0, 0, N, N), knots = face.hair, yLine = (a) => { const i = Math.max(knots.findIndex(([u]) => u >= a), 1), [p, q] = [knots[i - 1], knots[i]]; return p[1] + (q[1] - p[1]) * ((a - p[0]) / (q[0] - p[0])); };
    const deep = (a) => 0.0085 + 0.034 * step(60, 80, a) + 0.012 * step(95, 140, a), thick = (a, at) => { const u = (at - yLine(a)) / deep(a); return u <= 0 ? 0 : Math.min(u, 1) ** 1.15; };
    for (let x = 0; x < N; x++) { const a = (x / N) * 180, lineY = yLine(a), d = deep(a); for (let y = 0; y < N; y++) { const at = cy + WRAP.above - (y / N) * tall; if (at < lineY) break; const k = Math.min((at - lineY) / d, 1) ** 1.15, i = (y * N + x) * 4; im.data[i] = Math.max(im.data[i], 255 * k * (0.9 + 0.1 * roll())); } }
    dark.putImageData(im, 0, 0);
    for (let n = 0; n < 5200; n++) { const a = some(52, 180), l = yLine(a), at = l + some(-0.002, 0.05), k = thick(a, at); if (k > 0.97 || roll() > k * 1.6 + 0.12) continue; const p = [(a / 180) * N, ((cy + WRAP.above - at) / tall) * N]; hairAt(dark, p, some(-105, -70) - (a > 95 ? 12 : -8), some(1.6, 3.4), 0.34, 255, some(0.2, 0.5)); }
    for (let n = 0; n < 1300; n++) { const a = some(0, 74), l = yLine(a), thin = 1 - 0.75 * step(52, 72, a), p = [(a / 180) * N, ((cy + WRAP.above - l - some(-0.0022, 0.005) + 0.0011 * Math.sin(a * 0.83) * Math.sin(a * 0.31 + 1)) / tall) * N]; hairAt(dark, p, some(40, 140), some(3, 6.5), some(0.22, 0.45), 255, some(0.2, 0.75) * thin); } }

  // ---- brows: a soft bed, then every hair: upright at the nose, lying over toward the temple
  { const mid = brow.map(put), half = (u) => (u < 0.2 ? 3.5 + u * 8 : 5.1 - 2.5 * step(0.55, 1, u)); soft(dark, curve([...moved(brow, 0, (u) => half(u) * 0.62), ...moved(brow, 0, (u) => -half(u) * 0.62).reverse()], true), { a: 0.42, blur: 1.6 });
    for (let n = 0; n < 640; n++) { const u = roll() ** 0.92, [x, y] = along(mid, u), s = some(-1, 1), lean = u < 0.1 ? some(48, 84) : 50 - 58 * step(0.08, 0.6, u) + some(-12, 12) - s * 20 * step(0.12, 0.4, u); hairAt(dark, [x, y - s * half(u) * 0.72 * mm + 1.2 * mm], lean, some(3.6, 6.6) * (1 - 0.3 * u), some(0.24, 0.42), 255, some(0.25, 0.62)); hairAt(high, [x, y - s * half(u) * 0.72 * mm], lean, 5, 0.6, 255, 0.03); }
    soft(high, curve(mid), { v: 255, a: 0.1, blur: 2.6, wide: 4 }); }

  // ---- eyes: the shade the upper lid throws, the lash line, the fold above it, a faint lower lash line
  { const U = up.map(put), L = low.map(put), [ix, iy] = U[0], [ox, oy] = U.at(-1), rim = [[ix - 1.6 * mm, iy + 1.6 * mm], ...U, [ox + 1.6 * mm, oy + 1.4 * mm]], under = [[ix - 1.2 * mm, iy + 1.8 * mm], ...L, [ox + 1.2 * mm, oy + 1.4 * mm]];
    soft(dark, curve(rim.map(([x, y]) => [x, y + 0.9 * mm])), { a: 0.55, blur: 1.5, wide: 2.4 }); // lies on the eyeball and the lid's edge alike
    soft(dark, curve(under.map(([x, y]) => [x, y - 0.5 * mm])), { a: 0.35, blur: 0.5, wide: 0.9 }); soft(warm, curve(under.map(([x, y]) => [x, y + 0.6 * mm])), { v: 255, a: 0.35, blur: 0.6, wide: 1.4 });
    soft(dark, curve(rim.map(([x, y]) => [x, y - 0.2 * mm])), { a: 0.85, blur: 0.35, wide: 1.05 });
    for (let n = 0; n < 60; n++) { const u = n / 59, p = along(rim, 0.06 + 0.94 * u); hairAt(dark, [p[0], p[1] - 0.2 * mm], 100 - 62 * u + some(-8, 8), some(1.3, 2.2) * (0.7 + 0.6 * u), 0.22, 255, 0.55); }
    for (let n = 0; n < 34; n++) { const u = n / 33, p = along(under, 0.2 + 0.78 * u); hairAt(dark, p, -100 + 55 * u, some(0.8, 1.4), 0.2, 255, 0.35); }
    const fold = moved(up, (u) => -1.5 + 4 * u, (u) => 2.2 + 2.4 * Math.sin(Math.min(u * 1.15, 1) * Math.PI * 0.8)); soft(dark, curve(fold), { a: 0.42, blur: 0.6, wide: 0.9 }); soft(high, curve(fold), { v: 0, a: 0.45, blur: 0.6, wide: 1.2 });
    const bag = moved(low, (u) => -2 + 3 * u, (u) => -4.2 - 2 * Math.sin(u * Math.PI)); soft(high, curve(bag), { v: 0, a: 0.13, blur: 1.2, wide: 1.6 }); soft(dark, curve(moved(low, 0, -3)), { a: 0.1, blur: 2.2, wide: 4 }); }

  // ---- nose: nostrils, the crease round each wing, the fold from there to the mouth
  soft(dark, oval([0.0074, base[1] + 0.0078, 0.158], 3, 1.5, 0.25), { a: 0.6, blur: 1 }); soft(dark, curve([put([wing[0] - 0.001, wing[1] + 0.006, wing[2]]), put([wing[0] + 0.0022, wing[1] + 0.001, wing[2]]), put([wing[0] + 0.0005, wing[1] - 0.006, wing[2]])]), { a: 0.26, blur: 0.8, wide: 1 });
  { const fold = [[wing[0] + 0.003, wing[1] + 0.002], [corner[0] + 0.001, wing[1] - 0.012], [corner[0] + 0.0075, corner[1] + 0.007], [corner[0] + 0.009, corner[1] - 0.004]].map(([x, y]) => put([x, y, 0.143])); soft(high, curve(fold), { v: 0, a: 0.32, blur: 1.6, wide: 2 }); soft(dark, curve(fold), { a: 0.08, blur: 1.6, wide: 2 }); }
  soft(high, curve([put([0.0032, base[1] - 0.001, 0.157]), put([0.0044, lips.top[1][1] + 0.001, 0.16])]), { v: 255, a: 0.3, blur: 0.9, wide: 1 });

  // ---- mouth: two soft shapes, a dark line where they meet, a shade under the lower one
  { const z = (p) => [p[0], p[1], p[2] > 0 ? p[2] : 0.152], part = lips.part.map((p) => put(z(p))), topEdge = lips.top.map(put), lowEdge = lips.low.map(put), shape = (edge) => (g, dx) => { curve([...edge, ...[...part].reverse()], true)(g, dx); };
    soft(warm, shape(topEdge), { v: 255, a: 0.5, blur: 1.1 }); soft(warm, shape(lowEdge), { v: 255, a: 0.42, blur: 1.2 }); soft(dark, shape(topEdge), { a: 0.05, blur: 1 });
    soft(dark, curve(part), { a: 0.5, blur: 0.7, wide: 1.5 }); soft(dark, curve(part), { a: 0.8, blur: 0.2, wide: 0.7 }); soft(dark, oval([corner[0] + 0.0004, corner[1], corner[2]], 2.4, 1.5), { a: 0.6, blur: 1 });
    soft(dark, curve(moved(lips.low.slice(0, 4), 0, -2.4)), { a: 0.16, blur: 1.8, wide: 3 }); soft(warm, oval([0.004, lips.low[0][1] + 0.006, 0.156], 6, 1.6), { v: 40, a: 0.3, blur: 1.4 });
    for (let n = 0; n < 26; n++) { const p = along(part, n / 26 * 0.9); hairAt(high, [p[0] + some(-1, 1), p[1] + some(1.5, 3.5) * mm], -90 + some(-12, 12), some(3, 5), 0.5, 0, 0.05); hairAt(high, [p[0] + some(-1, 1), p[1] - 1.5 * mm], 90 + some(-12, 12), some(2, 4), 0.5, 0, 0.04); } }

  // ---- two faint lines across the forehead: he is not twenty
  for (const [up2, a] of [[0.004, 0.1], [0.0135, 0.08]]) soft(high, curve([[0, -0.001], [0.018, 0.0005], [0.034, -0.0005], [0.043, -0.004]].map(([x, y]) => put([x, forehead[1] + up2 + y, forehead[2] - x * x * 12]))), { v: 0, a, blur: 0.8, wide: 1 });

  const out = make(N, N), g = out.getContext('2d'), pic = g.createImageData(N, N), [R, G, B] = [dark, warm, high].map((l) => l.getImageData(0, 0, N, N).data);
  for (let i = 0; i < pic.data.length; i += 4) { pic.data[i] = R[i]; pic.data[i + 1] = G[i]; pic.data[i + 2] = B[i]; pic.data[i + 3] = 255; }
  g.putImageData(pic, 0, 0); return out;
}

let kept; // the lifter and his shadow of before share one picture
function pictureOf(wear) { if (kept?.wear !== wear) { const t = new T.CanvasTexture(paintFace(wear)); t.anisotropy = 4; kept = { wear, t }; } return kept.t; }

/** What the skin's shader needs: { uniforms, declare, color, shine, glow }, GLSL to go where lifter.ts puts it. It uses noise(), at, diffuse, hairColor, worn and tall from there. */
export function makeFace(wear) {
  const { from } = wear.hair, f = (x) => x.toFixed(5), neck = wear.face.chin[1] - 0.04;
  const eye = wear.eye, uniforms = { faceMap: { value: typeof document === 'undefined' ? null : pictureOf(wear) } };
  return {
    uniforms,
    declare: 'uniform sampler2D faceMap; float eyeball = 0.0; float bare = 0.0; vec3 spark = vec3(0.0);',
    color: `
vec3 stepX = dFdx(vRest), stepY = dFdy(vRest);
if (at.y > ${f(neck)}) { float onHead = smoothstep(${f(neck)}, ${f(neck + 0.03)}, at.y), side = vRest.x < 0.0 ? -1.0 : 1.0;
vec2 r = vec2(at.x, at.z - ${f(from[2])}); float rr = max(dot(r, r), 1e-5); vec2 turnX = vec2(stepX.x * side, stepX.z), turnY = vec2(stepY.x * side, stepY.z);
vec2 uv = vec2(atan(r.x, r.y) / 3.14159265, (at.y - ${f(from[1] - WRAP.below)}) / ${f(WRAP.below + WRAP.above)});
vec4 paint = texture2DGradEXT(faceMap, uv, vec2((turnX.x * r.y - turnX.y * r.x) / (rr * 3.14159265), stepX.y / ${f(WRAP.below + WRAP.above)}), vec2((turnY.x * r.y - turnY.y * r.x) / (rr * 3.14159265), stepY.y / ${f(WRAP.below + WRAP.above)}));
float blood = paint.g * 2.0 - 1.0; vec3 c = diffuse * vec3(1.13, 1.06, 1.04) * (blood > 0.0 ? mix(vec3(1.0), vec3(1.08, 0.62, 0.55), blood) : vec3(1.0 - 0.3 * blood)) * mix(vec3(1.0), vec3(0.5, 0.36, 0.32), max(-vTone, 0.0) * mix(0.35, 1.0, smoothstep(0.066, 0.074, at.x))), hairs = hairColor;
float rise = (paint.b - 0.5) * 0.003, top = smoothstep(0.35, 0.95, paint.r), size = length(stepX) + length(stepY);
if (at.y > ${f(from[1] + 0.012)} && paint.r > 0.3) { top *= smoothstep(${f(from[1] + 0.012)}, ${f(from[1] + 0.04)}, at.y); float fine = 1.0 - smoothstep(0.0006, 0.0025, size); // short hair lies forward: long thin cells along his head, front to back; too small to see from afar, so it fades
vec3 comb = vec3(vRest.x * 900.0 + sin(at.z * 90.0 + at.y * 40.0) * 3.0, at.y * 260.0, at.z * 170.0); float strand = noise(comb) * 0.5 + noise(comb * vec3(2.3, 1.7, 1.7)) * 0.5, lock = noise(vec3(vRest.x * 230.0 + sin(at.z * 60.0) * 1.5, at.y * 90.0, at.z * 80.0));
hairs *= mix(1.0, mix(0.9, mix(0.1, 2.6, strand * strand), fine) * mix(0.55, 1.45, lock), top); rise += top * lock * 0.0017 * (1.0 - smoothstep(0.0012, 0.0036, size)) * smoothstep(${f(from[1] + 0.055)}, ${f(from[1] + 0.085)}, at.y); }
c = mix(c, hairs, paint.r); worn = max(worn, paint.r);
vec3 e = at - vec3(${eye.at.map(f).join(', ')}); float ball = at.z > ${f(eye.at[2])} ? 1.0 - smoothstep(${f(eye.r + 0.00025)}, ${f(eye.r + 0.0006)}, length(e)) : 0.0;
if (ball > 0.0) { vec2 g = e.xy - vec2(-0.0006, -0.0008); float far = length(g), spin = atan(g.y, g.x); vec3 white = mix(1.0, 0.72, smoothstep(0.0008, 0.003, size)) * mix(vec3(0.56, 0.52, 0.49), vec3(0.42, 0.22, 0.18), smoothstep(-0.006, -0.0105, e.x) * 0.8 + 0.75 * smoothstep(0.004, 0.012, e.x));
vec3 iris = mix(vec3(0.30, 0.17, 0.075), vec3(0.13, 0.07, 0.035), smoothstep(0.0026, 0.0056, far)) * (0.8 + 0.3 * sin(spin * 23.0) * sin(spin * 9.0 + 1.0)) * (1.0 - 0.35 * g.y / 0.006); iris = mix(iris, vec3(0.018, 0.012, 0.01), smoothstep(0.0046, 0.0057, far)); iris = mix(vec3(0.004), iris, smoothstep(0.0021, 0.0026, far));
c = mix(c, mix(iris, white, smoothstep(0.0057, 0.0064, far)) * (1.0 - paint.r * 0.9), ball); eyeball = ball * onHead; worn *= 1.0 - ball; rise *= 1.0 - ball;
spark += vec3(0.85, 0.9, 1.0) * eyeball * (1.0 - smoothstep(0.0006, 0.0011, length(vec2(e.x * side, e.y) - vec2(-0.0024 + side * -0.0006, 0.0014)))) * (1.0 - smoothstep(0.3, 0.8, paint.r)); }
spark += c * vec3(0.05, 0.046, 0.045) * onHead; diffuseColor.rgb = mix(diffuseColor.rgb, c, onHead); tall = mix(tall, rise / RISE_M, onHead); bare = onHead * (1.0 - worn) * (1.0 - paint.r) * (0.75 - blood * 1.5); }`,
    shine: 'roughnessFactor = mix(roughnessFactor, 0.5, clamp(bare, 0.0, 1.0)); roughnessFactor = mix(roughnessFactor, 0.42, eyeball);',
    glow: 'totalEmissiveRadiance += spark;',
  };
}
