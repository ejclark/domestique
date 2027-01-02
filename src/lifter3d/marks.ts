/** The light drawn over the picture while the camera waits at a spot: thin lines on the thing that is named, and its name beside it. Plain canvas, so it stays sharp at any size. */
export const LIGHT = '#ffffff'; // white, --cue in the garage (theme.css): what to do, never how well it went
export const TONE = { good: '#6bcb5e', bad: '#ff5a76', plan: LIGHT };

/**
 * project: a point in the room -> where it is on the canvas, in shares. mark: see spots.ts. show: 0..1, the lines grow and the words come up.
 * stay: 0..1 the mark alone, when it outlasts its words. bad: the words get a red rim. body: points on his outline, so the words never lie on him. The words sit beside the thing they name with a short thread to it, and move in when they would run off the picture.
 */
export function drawMark(x, W, H, project, mark, line, show, body = [], { stay = show, bad = false }: { stay?: any; bad?: boolean } = {}) {
  if (bad && mark?.far) mark = { ...mark, ...mark.far };
  if (Math.max(show, stay) < 0.01) return; const words = show; show = stay; const k = H / 720, on = (p) => { const [a, b] = project(p); return [a * W, b * H]; };
  x.save(); x.globalAlpha = Math.min(show * 1.6, 1); x.strokeStyle = x.fillStyle = LIGHT; x.lineCap = x.lineJoin = 'round'; x.shadowColor = '#000a'; x.shadowBlur = 8 * k;
  const stroke = (a, b, w) => { x.lineWidth = w * k; x.beginPath(); x.moveTo(...a); x.lineTo(a[0] + (b[0] - a[0]) * show, a[1] + (b[1] - a[1]) * show); x.stroke(); };
  for (const { pts, tone } of mark?.fills ?? []) { x.save(); x.globalAlpha = 0.42 * show; x.fillStyle = TONE[tone]; x.beginPath(); pts.map(on).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.closePath(); x.fill(); x.restore(); }
  if (mark?.faint) { x.save(); x.globalAlpha = 0.5 * show; x.strokeStyle = '#dfe7f5'; for (const [a, b] of mark.faint) stroke(on(a), on(b), 2.5); x.restore(); }
  for (const [a, b] of mark?.bright ?? []) stroke(on(a), on(b), 6);
  for (const pts of mark?.slices ?? []) { const p = pts.slice(0, Math.max(3, Math.ceil(pts.length * show))).map(on); x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.closePath(); x.lineWidth = 4 * k; x.stroke(); } // the angle as a line: a filled one would color the body under it
  for (const [a, b] of mark?.lines ?? []) stroke(on(a), on(b), 5);
  x.setLineDash([0.1, 14 * k]); for (const [a, b] of mark?.holds ?? []) stroke(on(a), on(b), 7); x.setLineDash([]); // round dots
  if (mark?.edges?.length) { x.save(); x.strokeStyle = TONE.bad; x.setLineDash([16 * k, 13 * k]); for (const [a, b] of mark.edges) stroke(on(a), on(b), 6); x.restore(); } // dashes: where too far begins to be seen without the red
  for (const { at, ok } of mark?.signs ?? []) sign(x, on(at), 21 * k * show, ok);
  for (const [a, b] of mark?.arrows ?? []) { const p = on(a), q = on(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], h = 20 * k; stroke(p, q, 8); if (show > 0.7) { x.beginPath(); x.moveTo(q[0] + u[0] * h * 0.6, q[1] + u[1] * h * 0.6); x.lineTo(q[0] - u[0] * h * 0.5 - u[1] * h * 0.75, q[1] - u[1] * h * 0.5 + u[0] * h * 0.75); x.lineTo(q[0] - u[0] * h * 0.5 + u[1] * h * 0.75, q[1] - u[1] * h * 0.5 - u[0] * h * 0.75); x.closePath(); x.fill(); } }
  for (const p of mark?.dots ?? []) { x.beginPath(); x.arc(...on(p), 9 * k * show, 0, 7); x.fill(); }
  if (line && words > 0.01) {
    x.globalAlpha = Math.min(words * 1.6, 1); if (bad) x.strokeStyle = TONE.bad;
    x.font = `750 ${42 * k}px system-ui, "Liberation Sans", sans-serif`; const icon = bad || mark?.signs ? 50 * k : 0, w = x.measureText(line).width + 56 * k + icon, h = 72 * k, edge = 24 * k, at = !mark?.label ? [W / 2, H - 80 * k] : Array.isArray(mark.label[0]) ? mark.label.map(on).reduce((a, b) => (b[0] > a[0] ? b : a)) : on(mark.label);
    const out = body.map((p) => on(p)[0]), clear = Math.max(at[0] + 46 * k, ...out.map((v) => v + 40 * k));
    const put = mark?.words ? [at[0] + mark.words[0] * H, at[1] + mark.words[1] * H] : [mark?.label ? clear : at[0] - w / 2, at[1] - h / 2];
    const l = Math.min(Math.max(put[0], edge), W - edge - w), t = Math.min(Math.max(put[1], edge), H - edge - h);
    if (mark?.words) { const beside = at[1] > t && at[1] < t + h; stroke([beside ? (at[0] < l ? l : l + w) : Math.min(Math.max(at[0], l + h / 2), l + w - h / 2), beside ? at[1] : at[1] < t ? t : t + h], at, 4); } else if (mark?.label) stroke(at, [l, t + h / 2], 4);
    x.shadowBlur = 0; x.fillStyle = '#04070eeb'; x.beginPath(); x.roundRect(l, t, w, h, h / 2); x.fill(); x.lineWidth = 3 * k; x.stroke(); x.fillStyle = '#f2f7ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(line, l + (w + icon) / 2, t + h / 2 + 2 * k); if (icon) sign(x, [l + 42 * k, t + h / 2], 19 * k, !bad);
  }
  x.restore();
}

/** A check for right or a cross for too far, in a disc: the shape says it to someone who can't tell the red from the green. */
function sign(x, [a, b]: number[], r, ok) {
  if (r < 1) return; x.save(); x.setLineDash([]); x.fillStyle = '#04070eeb'; x.strokeStyle = ok ? TONE.good : TONE.bad; x.lineWidth = r * 0.16; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.stroke();
  x.strokeStyle = '#f2f7ff'; x.lineWidth = r * 0.26; x.beginPath(); for (const line of ok ? [[[-0.45, 0.05], [-0.12, 0.4], [0.48, -0.36]]] : [[[-0.38, -0.38], [0.38, 0.38]], [[0.38, -0.38], [-0.38, 0.38]]]) line.forEach(([u, v], i) => (i ? x.lineTo(a + u * r, b + v * r) : x.moveTo(a + u * r, b + v * r))); x.stroke(); x.restore();
}
/** The lift's name, small, always in the same corner clear of him: top left. name: the app's own (strength/library.ts). sub: the weight in words, under it (dial-stack.ts weightWords). */
export function drawName(x, W, H, name, sub = '') {
  if (!name) return; const k = H / 720; x.save(); x.font = `700 ${26 * k}px system-ui, "Liberation Sans", sans-serif`; x.textAlign = 'left'; x.textBaseline = 'top'; x.shadowColor = '#000c'; x.shadowBlur = 8 * k; x.fillStyle = '#dfe7f5'; x.fillText(name.replace(/ \([^)]*\)$/, ''), 28 * k, 26 * k); /* without its note in brackets */ if (sub) { x.font = `700 ${28 * k}px system-ui, "Liberation Sans", sans-serif`; x.fillStyle = '#ffffff'; x.fillText(sub, 28 * k, 60 * k); } x.restore();
}
