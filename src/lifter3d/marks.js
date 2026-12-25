/** The light drawn over the picture while the camera waits at a spot: thin lines on the thing that is named, and its name beside it. Plain canvas, so it stays sharp at any size. */
export const LIGHT = '#5fd4ff'; // the plan's color: what to do, never how well it went

/**
 * project: a point in the room -> where it is on the canvas, in shares. mark: see spots.js. show: 0..1, the lines grow and the words come up.
 * The words sit beside the thing they name with a short thread to it, and move in when they would run off the picture.
 */
export function drawMark(x, W, H, project, mark, line, show) {
  if (show < 0.01) return; const k = H / 720, on = (p) => { const [a, b] = project(p); return [a * W, b * H]; };
  x.save(); x.globalAlpha = Math.min(show * 1.6, 1); x.strokeStyle = x.fillStyle = LIGHT; x.lineCap = x.lineJoin = 'round'; x.shadowColor = '#000a'; x.shadowBlur = 8 * k;
  const stroke = (a, b, w) => { x.lineWidth = w * k; x.beginPath(); x.moveTo(...a); x.lineTo(a[0] + (b[0] - a[0]) * show, a[1] + (b[1] - a[1]) * show); x.stroke(); };
  for (const [a, b] of mark?.lines ?? []) stroke(on(a), on(b), 5);
  for (const [a, b] of mark?.arrows ?? []) { const p = on(a), q = on(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], h = 20 * k; stroke(p, q, 8); if (show > 0.7) { x.beginPath(); x.moveTo(q[0] + u[0] * h * 0.6, q[1] + u[1] * h * 0.6); x.lineTo(q[0] - u[0] * h * 0.5 - u[1] * h * 0.75, q[1] - u[1] * h * 0.5 + u[0] * h * 0.75); x.lineTo(q[0] - u[0] * h * 0.5 + u[1] * h * 0.75, q[1] - u[1] * h * 0.5 - u[0] * h * 0.75); x.closePath(); x.fill(); } }
  for (const p of mark?.dots ?? []) { x.beginPath(); x.arc(...on(p), 9 * k * show, 0, 7); x.fill(); }
  if (line) {
    x.font = `750 ${42 * k}px system-ui, "Liberation Sans", sans-serif`; const w = x.measureText(line).width + 56 * k, h = 72 * k, edge = 24 * k, side = mark?.side === 'left' ? -1 : 1, at = mark?.label ? on(mark.label) : [W / 2, H - 80 * k];
    const l = Math.min(Math.max(mark?.label ? (side > 0 ? at[0] + 46 * k : at[0] - 46 * k - w) : at[0] - w / 2, edge), W - edge - w), t = Math.min(Math.max(at[1] - h / 2, edge), H - edge - h);
    if (mark?.label) stroke(at, [side > 0 ? l : l + w, t + h / 2], 4);
    x.shadowBlur = 0; x.fillStyle = '#04070eeb'; x.beginPath(); x.roundRect(l, t, w, h, h / 2); x.fill(); x.lineWidth = 3 * k; x.stroke(); x.fillStyle = '#f2f7ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(line, l + w / 2, t + h / 2 + 2 * k);
  }
  x.restore();
}
