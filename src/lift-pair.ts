/**
 * Right beside wrong: the same rep twice, at the same second, with the one line that shows what differs (picked Dec 29). It is how <lift-loop view="pair">
 * draws: one film holds both, left the right one, so the two can't drift apart; this cuts each out of it, as big as its place lets him be, and draws the line over it. The two start alike, then
 * the wrong one folds into the mistake and back: his line goes from white and whole to red and dashed with him. A check and a cross say which is which without color. Where a line goes was worked out from his own body in every picture (tools/lifter3d/how/pair.ts).
 *
 *   makePair(host, { box }) -> { draw(from, t), lines, sizes() }     from: the film or its still; lines: set once they have come: { sec, fold, right, wrong, slices }
 *   paintHalf(x, {...})   one of the two alone: the lesson (lift-lesson.ts) shows him well first, then with the mistake
 *   sourceOf(box, w, h)      the part of the whole picture that fills a place of w by h with all of box in it, [x, y, wide, high], shares of the whole picture: more than there is where the place is tall, and there the picture fades into the room
 *   lineAt(times, u)              a line between two of its written moments, u: 0..1 of the round
 */
const DOTS = 2; // the canvas has at most this many dots for one of the page's: the film has no more to give
const LIGHT = '#fffaf0', GOOD = '#9be15d', ROOM = '#04070e', FADE = 0.14; // FADE: over so much of the picture's height it goes into the room, where a place is taller than it is
const SIGN = { right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.6l4.3 4.3 8.7-9.4"/></svg>', wrong: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>' };

export function sourceOf([l, t, r, b], w, h) {
  const wide = Math.max(r - l, ((b - t) * w) / h), high = (wide * h) / w, within = (middle, size) => (size >= 1 ? (1 - size) / 2 : Math.min(Math.max(middle - size / 2, 0), 1 - size));
  return [within((l + r) / 2, wide), high > 1 ? (t + b - high) / 2 : within((t + b) / 2, high), wide, high];
}
export function lineAt(times, u) {
  const n = times.length, at = (((u % 1) + 1) % 1) * n, i = Math.floor(at) % n, k = at - Math.floor(at), next = times[(i + 1) % n];
  return times[i].map((line, a) => line.map((v, c) => v + (next[a][c] - v) * k));
}
/** One line on the picture. pts: [x, y, x, y, ..] in dots. */
function stroke(x, pts, wide, color, dashed) {
  x.beginPath(); for (let i = 0; i < pts.length; i += 2) { // a curve through its points: halfway from each to the next, bent at the point
    if (!i) x.moveTo(pts[0], pts[1]); else if (i + 2 >= pts.length) x.lineTo(pts[i], pts[i + 1]); else x.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[i + 2]) / 2, (pts[i + 1] + pts[i + 3]) / 2);
  }
  x.lineCap = x.lineJoin = 'round'; x.setLineDash(dashed ? [wide * 2.2, wide * 2.2] : []); x.strokeStyle = color; x.shadowColor = color; x.shadowBlur = wide * 1.6; x.lineWidth = wide; x.stroke();
}

/** The range that is good, from its tip out: pale while he is outside it, green once he is in it. pts: tip, edge, middle, edge, in dots. */
function wedge(x, [tx, ty, ax, ay, mx, my, bx, by], within, marks = 1) {
  x.beginPath(); x.moveTo(tx, ty); x.lineTo(ax, ay); x.quadraticCurveTo(2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2, bx, by); x.closePath();
  x.fillStyle = LIGHT; x.globalAlpha = 0.24 * (1 - within) * marks; x.fill(); x.fillStyle = GOOD; x.globalAlpha = 0.45 * within * marks; x.fill(); x.globalAlpha = 1;
}

/**
 * One of the two, drawn on x as large as w by h lets him be with all of box in it. from: the film or its still, one: how wide a half of it is, side: 0 the right one, 1 the wrong one; t: its second.
 * marks: how much of the line and the good range shows, 0..1
 */
export function paintHalf(x, { from, one, FH, side, kind, box, w, h, t, lines, red, marks = 1 }) {
  const [sx, sy, sw, sh] = sourceOf(box, w, h), k = w / sw;
  x.setLineDash([]); x.shadowBlur = 0; x.globalAlpha = 1; x.fillStyle = ROOM; x.fillRect(0, 0, w, h);
  const [a, b, c, d] = [Math.max(sx, 0), Math.max(sy, 0), Math.min(sx + sw, 1), Math.min(sy + sh, 1)]; // no farther than there is a picture
  x.drawImage(from, (side + a) * one, b * FH, (c - a) * one, (d - b) * FH, (a - sx) * k, (b - sy) * k, (c - a) * k, (d - b) * k);
  const dark = (x0, y0, x1, y1, ...at) => { const f = x.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, ROOM); f.addColorStop(1, `${ROOM}00`); x.fillStyle = f; x.fillRect(...at); }, far = FADE * k;
  for (const [edge, into] of [[0, 1], [1, -1]]) if (edge ? sy + sh > 1 : sy < 0) { const y = (edge - sy) * k; dark(0, y, 0, y + into * far, 0, Math.min(y - into, y + into * far), w, far + 1); }
  for (const [edge, into] of [[0, 1], [1, -1]]) if (edge ? sx + sw > 1 : sx < 0) { const at = (edge - sx) * k; dark(at, 0, at + into * far, 0, Math.min(at - into, at + into * far), 0, far + 1, h); }
  if (!lines || marks < 0.02) return; const u = t / lines.sec, dots = (line) => line.map((v, i) => (v / 1000 - (i % 2 ? sy : sx)) * k), slices = lines.slices && lineAt(lines.slices[kind], u);
  for (const s of slices ?? []) wedge(x, dots(s.slice(0, 8)), s[8] / 100, marks);
  const fold = kind === 'right' ? 0 : lineAt(lines.fold.map((v) => [[v]]), u)[0][0] / 100, wide = Math.max(4, k * 0.0115);
  for (const line of lineAt(lines[kind], u)) for (const [much, color, dashed] of [[1 - fold, LIGHT, false], [fold, red, true]]) if (much > 0.02) { x.globalAlpha = much * marks; stroke(x, dots(line), wide, color, dashed); }
  x.globalAlpha = 1;
}

export function makePair(host, { box }) {
  const halves = ['right', 'wrong'].map((kind) => {
    const node = document.createElement('div'), canvas = document.createElement('canvas'), sign = document.createElement('i'); node.className = 'lift-half'; node.dataset.kind = kind; sign.innerHTML = SIGN[kind]; node.append(canvas, sign); return { kind, node, canvas };
  });
  host.append(...halves.map((h) => h.node)); const red = getComputedStyle(host).getPropertyValue('--warn').trim() || '#ff5a76'; let last: [from: HTMLVideoElement & HTMLImageElement, t: number]|null = null;
  const pair = {
    lines: null,
    sizes() { for (const { node, canvas } of halves) { const k = Math.min(devicePixelRatio || 1, DOTS), w = Math.round(node.clientWidth * k), h = Math.round(node.clientHeight * k); if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h }); } if (last) pair.draw(...last); },
    draw(from, t) {
      last = [from, t]; const FW = from.videoWidth || from.naturalWidth, FH = from.videoHeight || from.naturalHeight; if (!FW) return;
      const one = FW / 2;
      halves.forEach(({ kind, canvas: { width: w, height: h }, canvas }, side) => { if (w && h) paintHalf(canvas.getContext('2d'), { from, one, FH, side, kind, box, w, h, t, lines: pair.lines, red }); });
    },
  };
  return pair;
}
