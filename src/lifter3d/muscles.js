/**
 * The muscles that can light up. Each is one or more heads, a head being a closed curve drawn on the body at rest, seen
 * from its front or its back, on the lifter's left (the right is its mirror): [x from the middle, y from the floor], metres.
 * `run` is the line its fibres follow, `root` the point they fan out from. The gap between two heads is the groove
 * between them, so the light stops where the muscle does. Names are the app's own (src/strength/areas.js).
 */
export const MUSCLES = {
  chest: { front: [{ edge: [[0.012, 1.386], [0.07, 1.396], [0.142, 1.393], [0.19, 1.365], [0.205, 1.334], [0.186, 1.292], [0.158, 1.262], [0.117, 1.244], [0.06, 1.242], [0.013, 1.252]], root: [0.225, 1.35] }] },
  shoulders: {
    front: [{ edge: [[0.158, 1.408], [0.19, 1.434], [0.25, 1.442], [0.3, 1.414], [0.332, 1.365], [0.348, 1.316], [0.336, 1.293], [0.306, 1.305], [0.27, 1.327], [0.236, 1.34], [0.2, 1.362]], root: [0.35, 1.285] }],
    back: [{ edge: [[0.245, 1.442], [0.3, 1.414], [0.332, 1.365], [0.348, 1.316], [0.326, 1.325], [0.302, 1.355], [0.272, 1.396]], root: [0.35, 1.285] }],
  },
  // the side of the shoulder alone, down to where it ties into the arm
  'side-delts': {
    front: [{ edge: [[0.214, 1.434], [0.25, 1.442], [0.3, 1.414], [0.332, 1.365], [0.348, 1.316], [0.336, 1.293], [0.31, 1.305], [0.285, 1.342], [0.25, 1.392]], root: [0.35, 1.285] }],
    back: [{ edge: [[0.232, 1.442], [0.3, 1.414], [0.332, 1.365], [0.348, 1.316], [0.326, 1.325], [0.302, 1.355], [0.265, 1.4]], root: [0.35, 1.285] }],
  },
  'rear-delts': { back: [{ edge: [[0.148, 1.405], [0.2, 1.43], [0.252, 1.428], [0.288, 1.392], [0.313, 1.348], [0.326, 1.316], [0.292, 1.332], [0.25, 1.348], [0.21, 1.36], [0.174, 1.38]], root: [0.35, 1.29] }] },
  biceps: { front: [{ edge: [[0.24, 1.303], [0.264, 1.319], [0.298, 1.3], [0.332, 1.276], [0.354, 1.24], [0.362, 1.205], [0.343, 1.192], [0.313, 1.211], [0.277, 1.243], [0.25, 1.274]], run: [[0.23, 1.34], [0.358, 1.19]] }] },
  triceps: { back: [
    { edge: [[0.226, 1.325], [0.25, 1.33], [0.285, 1.3], [0.316, 1.264], [0.332, 1.23], [0.322, 1.2], [0.29, 1.208], [0.25, 1.242], [0.226, 1.285]], run: [[0.225, 1.33], [0.335, 1.205]] },
    { edge: [[0.262, 1.362], [0.297, 1.36], [0.324, 1.325], [0.35, 1.275], [0.36, 1.238], [0.345, 1.225], [0.327, 1.262], [0.292, 1.312], [0.262, 1.338]], run: [[0.265, 1.365], [0.355, 1.225]] }] },
  forearms: { front: [{ edge: [[0.358, 1.2], [0.4, 1.218], [0.45, 1.188], [0.492, 1.132], [0.476, 1.112], [0.43, 1.115], [0.385, 1.14], [0.358, 1.172]], run: [[0.36, 1.2], [0.49, 1.11]] }] },
  back: { back: [
    { edge: [[0.05, 1.09], [0.1, 1.125], [0.142, 1.18], [0.177, 1.24], [0.203, 1.3], [0.196, 1.333], [0.165, 1.316], [0.12, 1.286], [0.07, 1.254], [0.026, 1.232], [0.02, 1.16], [0.026, 1.1]], root: [0.225, 1.345] },
    { edge: [[0.01, 1.44], [0.045, 1.468], [0.1, 1.45], [0.158, 1.428], [0.142, 1.395], [0.112, 1.36], [0.1, 1.312], [0.062, 1.273], [0.022, 1.247], [0.01, 1.3]], root: [0.2, 1.42] }] },
  core: { front: [
    ...[[1.208, 1.168], [1.16, 1.117], [1.109, 1.05]].map(([a, b]) => ({ edge: [[0.007, a - 0.003], [0.035, a], [0.062, a - 0.004], [0.066, (a + b) / 2], [0.061, b + 0.004], [0.035, b], [0.007, b + 0.003], [0.005, (a + b) / 2]], run: [[0.035, a], [0.035, b]] })),
    { edge: [[0.088, 1.165], [0.116, 1.142], [0.133, 1.1], [0.14, 1.065], [0.125, 1.046], [0.1, 1.044], [0.084, 1.06], [0.079, 1.11]], run: [[0.13, 1.17], [0.085, 1.04]], less: 0.65 }] },
  glutes: { back: [{ edge: [[0.014, 0.945], [0.05, 0.97], [0.105, 0.966], [0.15, 0.935], [0.176, 0.882], [0.166, 0.834], [0.125, 0.81], [0.072, 0.812], [0.032, 0.83], [0.013, 0.875]], run: [[0.02, 0.96], [0.17, 0.82]] }] },
  quads: { front: [
    { edge: [[0.103, 0.905], [0.126, 0.86], [0.136, 0.78], [0.137, 0.69], [0.135, 0.61], [0.132, 0.562], [0.12, 0.565], [0.102, 0.62], [0.091, 0.7], [0.085, 0.78], [0.088, 0.855]], run: [[0.108, 0.92], [0.128, 0.55]] },
    { edge: [[0.152, 0.845], [0.176, 0.81], [0.195, 0.74], [0.197, 0.655], [0.187, 0.59], [0.167, 0.552], [0.152, 0.572], [0.151, 0.66], [0.15, 0.76]], run: [[0.165, 0.87], [0.162, 0.55]] },
    { edge: [[0.065, 0.735], [0.074, 0.69], [0.085, 0.632], [0.104, 0.575], [0.114, 0.543], [0.103, 0.513], [0.083, 0.527], [0.063, 0.58], [0.051, 0.64], [0.053, 0.7]], run: [[0.06, 0.78], [0.116, 0.51]] }] },
  hamstrings: { back: [
    { edge: [[0.122, 0.798], [0.162, 0.8], [0.188, 0.72], [0.19, 0.62], [0.183, 0.545], [0.19, 0.495], [0.176, 0.49], [0.16, 0.555], [0.143, 0.64], [0.126, 0.705]], run: [[0.13, 0.79], [0.182, 0.49]] },
    { edge: [[0.05, 0.795], [0.11, 0.798], [0.118, 0.7], [0.134, 0.62], [0.127, 0.545], [0.117, 0.488], [0.1, 0.498], [0.083, 0.56], [0.055, 0.63], [0.038, 0.71]], run: [[0.08, 0.79], [0.112, 0.485]] }] },
  calves: { back: [
    { edge: [[0.186, 0.47], [0.217, 0.452], [0.244, 0.39], [0.245, 0.33], [0.228, 0.268], [0.206, 0.25], [0.194, 0.3], [0.188, 0.38]], run: [[0.2, 0.47], [0.212, 0.25]] },
    { edge: [[0.176, 0.472], [0.179, 0.38], [0.184, 0.29], [0.173, 0.235], [0.15, 0.265], [0.124, 0.33], [0.11, 0.385], [0.118, 0.44], [0.145, 0.476]], run: [[0.15, 0.475], [0.176, 0.235]] }] },
};

/** Shape only: parts no lift lights by name, drawn into the relief so his skin has them too. */
export const MORE = {
  ribs: { front: [[1.205, 0.112], [1.168, 0.112], [1.132, 0.114]].map(([y, x]) => ({ edge: [[x, y], [x + 0.022, y + 0.012], [x + 0.044, y + 0.034], [x + 0.05, y + 0.024], [x + 0.034, y - 0.006], [x + 0.01, y - 0.016]], run: [[x, y], [x + 0.05, y + 0.03]] })) },
  'forearm backs': { back: [{ edge: [[0.366, 1.215], [0.405, 1.222], [0.452, 1.19], [0.49, 1.135], [0.474, 1.128], [0.43, 1.158], [0.385, 1.185]], run: [[0.37, 1.21], [0.485, 1.13]] }] },
  shins: { front: [{ edge: [[0.188, 0.455], [0.215, 0.44], [0.232, 0.37], [0.226, 0.29], [0.21, 0.2], [0.202, 0.2], [0.202, 0.3], [0.192, 0.39]], run: [[0.2, 0.46], [0.207, 0.2]] }] },
};
/**
 * The relief of every muscle at once, lit or not: how high each stands, front in red, back in green. lifter.js turns it
 * into light and shade on the skin, so each one a lift can call out has its own edge to begin with.
 */
export function paintRelief(make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })) {
  const { wide, high, dots } = SHEET, w = Math.round(wide * dots), h = Math.round(high * dots), sheet = make(w, h), g = sheet.getContext('2d', { willReadFrequently: true }), put = ([x, y]) => [x * dots, (high - y) * dots];
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  for (const [view, color] of [['front', '#f00'], ['back', '#0f0']]) for (const [name, m] of Object.entries({ ...MUSCLES, ...MORE })) if (name !== 'side-delts') for (const head of m[view] ?? []) { g.globalAlpha = name === 'core' ? 0.6 : 1; g.fillStyle = color; curve(g, head.edge.map(put)); g.fill(); }
  const pic = g.getImageData(0, 0, w, h);
  for (const c of [0, 1]) {
    const flat = Float32Array.from({ length: w * h }, (_, i) => pic.data[i * 4 + c]), near = soften(flat, w, h, 3), far = soften(flat, w, h, 9);
    for (let i = 0; i < flat.length; i++) pic.data[i * 4 + c] = near[i] * 0.5 + far[i] * 0.5; // a clear edge on a round belly
  }
  g.putImageData(pic, 0, 0); return sheet;
}
/** Blur a picture by about `r` dots: three passes of a running mean each way, which comes close to a bell curve. */
function soften(from, w, h, r) {
  let a = from; const line = (src, step, n, at, out) => { let sum = 0; for (let k = -r; k <= r; k++) sum += src[at + Math.min(Math.max(k, 0), n - 1) * step]; for (let k = 0; k < n; k++) { out[at + k * step] = sum / (2 * r + 1); sum += src[at + Math.min(k + r + 1, n - 1) * step] - src[at + Math.max(k - r, 0) * step]; } };
  for (let pass = 0; pass < 3; pass++) { const b = new Float32Array(a.length), c = new Float32Array(a.length); for (let y = 0; y < h; y++) line(a, 1, w, y * w, b); for (let x = 0; x < w; x++) line(b, w, h, x, c); a = c; }
  return a;
}

/** The picture the muscles are painted in: this much of the body at rest, front in red, back in green. */
export const SHEET = { wide: 0.64, high: 1.64, dots: 800 };

/** A closed smooth curve through these points, as a path. */
function curve(g, pts) {
  const n = pts.length, at = (i) => pts[(i + n) % n];
  g.beginPath(); g.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
  g.closePath();
}
/**
 * Paint these muscles: { name: how much of the light it gets, 0..1 }. Bright in the belly, softer to its edge, faint threads
 * along its fibres. make(w, h) gives a canvas, so a test can hand in its own.
 */
export function paintMuscles(want, make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })) {
  const { wide, high, dots } = SHEET, w = Math.round(wide * dots), h = Math.round(high * dots), sheet = make(w, h), out = sheet.getContext('2d'), put = ([x, y]) => [x * dots, (high - y) * dots];
  out.fillStyle = '#000'; out.fillRect(0, 0, w, h); out.globalCompositeOperation = 'lighter';
  for (const [view, rgb] of [['front', '255,0,0'], ['back', '0,255,0']]) for (const [name, much] of Object.entries(want)) for (const head of MUSCLES[name]?.[view] ?? []) {
    const c = make(w, h), g = c.getContext('2d'), pts = head.edge.map(put), top = much * (head.less ?? 1);
    curve(g, pts); g.lineJoin = 'round';
    g.save(); g.clip(); g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, w, h);
    // threads, then the soft edge: dark strokes laid along the outline from inside, each a little narrower
    const box = [0, 1].map((a) => [Math.min(...pts.map((p) => p[a])), Math.max(...pts.map((p) => p[a]))]), far = Math.hypot(box[0][1] - box[0][0], box[1][1] - box[1][0]);
    g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.6; const gap = 5.5;
    if (head.root) { const [x, y] = put(head.root), turns = Math.round((Math.PI * 2 * far * 0.6) / gap); for (let i = 0; i < turns; i++) { const a = (i / turns) * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * far * 3, y + Math.sin(a) * far * 3); g.stroke(); } }
    else { const [a, b] = head.run.map(put), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (let s = -far; s < far; s += gap) { g.beginPath(); g.moveTo(a[0] - d[1] * s - d[0] * far, a[1] + d[0] * s - d[1] * far); g.lineTo(a[0] - d[1] * s + d[0] * far * 2, a[1] + d[0] * s + d[1] * far * 2); g.stroke(); } }
    curve(g, pts); g.strokeStyle = 'rgba(0,0,0,0.15)'; for (const wide2 of [54, 40, 28, 18, 10, 4]) { g.lineWidth = wide2; g.stroke(); }
    g.restore(); out.globalAlpha = top; out.drawImage(c, 0, 0);
  }
  return sheet;
}
