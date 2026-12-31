// One lifter who is the lesson: he does the rep well, then the mistake comes in, then well again. After a few rounds he just lifts. No button. A tap holds him still, a swipe goes on to the next part.
// One film holds both men (src/lift-pair.js). They are alike at the start of the rep, so that is where one becomes two and two become one: nothing is cut.
import { lineAt, sourceOf } from '../../../src/lift-pair.js';
import { file } from '../../../src/lift-loop.js';

const FOLD = 0.7, IN = 2.8, GAP = 8, ROOM = '#04070e', GOOD = '#6bcb5e', BAD = '#ff5a76', LIGHT = '#fffaf0';
const ease = (v) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
const mix = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
/** him, all of him, in the pair's own film */
const WHOLE = [0.03, 0.02, 0.97, 0.98];

/** A close box in a wide frame: moved toward the middle of him as far as the frame has room beside it, so the place that matters stays in and he isn't pushed to a side. */
const centred = (box, w, h) => { const [sx, , sw] = sourceOf(box, w, h), room = Math.max(0, (sw - (box[2] - box[0])) / 2), by = Math.max(-room, Math.min(room, 0.5 - (sx + sw / 2))); return [box[0] + by, box[1], box[2] + by, box[3]]; };

/** How far the mistake is in, c seconds into the round, from a moment the two are alike. A round is a good rep, then one with the mistake, then getting in, where a lift has that. @param {boolean} clean he comes from a clean rep or is just opened, nothing to fold away @returns {number} 1 all of it, 0 none */
export const splitAt = (c, sec, clean) => (c < sec ? (clean ? 0 : 1 - ease(c / FOLD)) : ease((c - sec) / FOLD));

/** @param {object} l a lift @param {{box: number[], say: (part: string) => void, still?: boolean, after?: boolean, times?: number}} o after: the mistake takes his place instead of coming in beside him; times: how many rounds show the mistake before he just lifts; box: what the pair shows close */
export function technique(l, { box, say, still = false, after = false, times = Infinity }) {
  const node = document.createElement('div'), canvas = document.createElement('canvas'), film = document.createElement('video'); node.className = 'tech'; node.append(film, canvas);
  Object.assign(film, { muted: true, playsInline: true, loop: true }); film.setAttribute('aria-hidden', 'true');
  const way = l.way ? document.createElement('div') : null;
  if (way) { way.className = 'way'; for (const n of [1, 2]) way.append(Object.assign(new Image(), { src: `../../../src/lifter3d/how/${l.id}-setup-${n}.webp`, alt: '' })); node.append(way); }
  const x = canvas.getContext('2d'); let lines = null, alike = 0, rounds = 0, was = 0, held = false, dead = false, inAt = 0, clean = true, split = 0, part = '', skip = 0, left = times;

  const pane = (kind, side, px, w, h, show, edge) => {
    if (w < 2) return; const [sx, sy, sw, sh] = sourceOf(show, w, h), k = w / sw, one = film.videoWidth / 2, FH = film.videoHeight, t = film.currentTime;
    x.save(); x.beginPath(); x.roundRect(px, 0, w, h, 12 * dpr); x.clip(); x.fillStyle = ROOM; x.fillRect(px, 0, w, h);
    const [a, b, c, d] = [Math.max(sx, 0), Math.max(sy, 0), Math.min(sx + sw, 1), Math.min(sy + sh, 1)];
    x.drawImage(film, (side + a) * one, b * FH, (c - a) * one, (d - b) * FH, px + (a - sx) * k, (b - sy) * k, (c - a) * k, (d - b) * k);
    for (const [e, into] of [[0, 1], [1, -1]]) if (e ? sy + sh > 1 : sy < 0) { const y = (e - sy) * k, f = x.createLinearGradient(0, y, 0, y + into * 0.14 * k); f.addColorStop(0, ROOM); f.addColorStop(1, `${ROOM}00`); x.fillStyle = f; x.fillRect(px, Math.min(y - into, y + into * 0.14 * k), w, 0.14 * k + 1); }
    for (const [e, into] of [[0, 1], [1, -1]]) if (e ? sx + sw > 1 : sx < 0) { const at = px + (e - sx) * k, f = x.createLinearGradient(at, 0, at + into * 0.14 * k, 0); f.addColorStop(0, ROOM); f.addColorStop(1, `${ROOM}00`); x.fillStyle = f; x.fillRect(Math.min(at - into, at + into * 0.14 * k), 0, 0.14 * k + 1, h); }
    if (lines) {
      const u = t / lines.sec, dots = (q) => q.map((v, i) => (i % 2 ? (v / 1000 - sy) * k : px + (v / 1000 - sx) * k)), bad = kind === 'right' ? 0 : lineAt(lines.fold.map((v) => [[v]]), u)[0][0] / 100, thick = Math.max(4, k * 0.0115);
      if (edge > 0.02) for (const s of (lines.slices && lineAt(lines.slices[kind], u)) ?? []) { const [tx, ty, ax, ay, mx, my, bx, by] = dots(s.slice(0, 8)), ok = s[8] / 100; x.beginPath(); x.moveTo(tx, ty); x.lineTo(ax, ay); x.quadraticCurveTo(2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2, bx, by); x.closePath(); x.fillStyle = LIGHT; x.globalAlpha = 0.24 * (1 - ok) * edge; x.fill(); x.fillStyle = '#9be15d'; x.globalAlpha = 0.45 * ok * edge; x.fill(); }
      if (edge > 0.02) for (const q of lineAt(lines[kind], u)) for (const [much, color, dashed] of [[1 - bad, LIGHT, false], [bad, BAD, true]]) if (much > 0.02) { const p = dots(q); x.beginPath(); for (let i = 0; i < p.length; i += 2) { if (!i) x.moveTo(p[0], p[1]); else if (i + 2 >= p.length) x.lineTo(p[i], p[i + 1]); else x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); } x.globalAlpha = much * edge; x.lineCap = x.lineJoin = 'round'; x.setLineDash(dashed ? [thick * 2.2, thick * 2.2] : []); x.strokeStyle = color; x.shadowColor = color; x.shadowBlur = thick * 1.6; x.lineWidth = thick; x.stroke(); x.setLineDash([]); x.shadowBlur = 0; }
    }
    x.globalAlpha = edge; const color = kind === 'right' ? GOOD : BAD, r = Math.min(16 * dpr, h * 0.055), z = r / 16, cx = px + r + 9 * dpr, cy = r + 9 * dpr;
    x.strokeStyle = color; x.lineWidth = 2 * dpr; x.beginPath(); x.roundRect(px + dpr, dpr, w - 2 * dpr, h - 2 * dpr, 11 * dpr); x.stroke();
    x.fillStyle = '#04070eeb'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.lineWidth = 3 * dpr; x.stroke(); x.strokeStyle = '#f2f7ff'; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    if (kind === 'right') { x.moveTo(cx - 7 * z, cy + z); x.lineTo(cx - 2 * z, cy + 6 * z); x.lineTo(cx + 7 * z, cy - 5 * z); } else { x.moveTo(cx - 5.5 * z, cy - 5.5 * z); x.lineTo(cx + 5.5 * z, cy + 5.5 * z); x.moveTo(cx + 5.5 * z, cy - 5.5 * z); x.lineTo(cx - 5.5 * z, cy + 5.5 * z); }
    x.stroke(); x.restore(); x.globalAlpha = 1;
  };
  let dpr = 2;
  function draw(split) {
    dpr = Math.min(devicePixelRatio || 1, 2); const W = Math.round(node.clientWidth * dpr), H = Math.round(node.clientHeight * dpr); if (!W || !film.videoWidth) return; if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
    x.clearRect(0, 0, W, H); const gap = GAP * dpr * split, half = (W - GAP * dpr) / 2, w = W - (half + GAP * dpr) * split, show = mix(WHOLE, after ? centred(box, W, H) : box, split);
    if (after) return pane(split > 0.001 ? 'wrong' : 'right', split > 0.001 ? 1 : 0, 0, W, H, show, split);
    if (split > 0.001) pane('wrong', 1, w + gap, half, H, box, split); pane('right', 0, 0, w, H, show, split);
  }
  const tell = (p) => { if (p !== part) { part = p; node.dataset.part = p; say(p); } };
  const clock = () => rounds * film.duration + film.currentTime - alike, wind = (n) => { rounds = n; film.currentTime = was = alike; };
  /** where the round is, for the check that watches it */
  node.where = () => ({ part, held, split, c: film.duration ? clock() : 0, inAt });
  function begin() { inAt = performance.now(); film.pause(); wind(0); tell('in'); way.dataset.on = 'true'; }
  function frame(now) {
    if (dead || !node.isConnected) return; requestAnimationFrame(frame); if (held && !skip) return draw(split);
    if (inAt) { split = now - inAt < 600 ? 1 : 0; if (!skip && now - inAt < IN * 1000) return draw(split); skip = inAt = 0; way.dataset.on = 'false'; clean = true; if (!held) film.play().catch(() => {}); }
    if (film.currentTime < was - 1) rounds += 1; was = film.currentTime; const sec = film.duration;
    if (skip) { if (left <= 0) left = 1; wind(clock() < sec ? 1 : 2); skip = 0; }
    if (clock() >= 2 * sec) { rounds = 0; left -= 1; clean = false; if (way) return begin(); }
    if (left <= 0 && clock() >= sec) { rounds = 0; clean = true; }
    const c = Math.max(0, clock()); split = splitAt(c, sec, clean); tell(c >= sec ? 'pair' : left <= 0 ? 'calm' : 'rep'); draw(split);
  }
  const url = file(`${l.id}-pair`, 'mp4'); film.addEventListener('error', () => { film.src = url; }, { once: true });
  fetch(url).then((r) => r.blob()).then((b) => { film.src = URL.createObjectURL(b); }, () => { film.src = url; });
  fetch(file(`${l.id}-pair`, 'json')).then((r) => r.json()).then((j) => { lines = j; const n = j.fold.length, i = j.fold.findIndex((v, k) => v === 0 && j.fold[(k + n - 1) % n] !== 0); let m = 0; while (m < n && j.fold[(i + m) % n] === 0) m += 1; alike = ((((i + m / 2) / n) % 1) * j.sec); /* the middle of it: he stands at the start of the rep */ const go = () => { film.currentTime = was = alike + 0.4; if (still) { film.currentTime = 0; tell('pair'); return void film.addEventListener('seeked', () => { draw(1); }, { once: true }); } film.play().catch(() => {}); requestAnimationFrame(frame); }; if (film.readyState > 1) go(); else film.addEventListener('loadeddata', go, { once: true }); });
  node.hold = (on = !held) => { held = on; node.dataset.held = String(held); if (held) film.pause(); else if (inAt) inAt = performance.now(); else film.play().catch(() => {}); };
  node.next = () => { skip = 1; };
  node.stop = () => { dead = true; film.pause(); URL.revokeObjectURL(film.src); };
  return node;
}
