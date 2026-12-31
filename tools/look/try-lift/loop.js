// One lifter who is the lesson: he gets in, does the rep, then folds into two, right beside wrong, and back into one. No button. A tap holds him still, a swipe goes on to the next part.
// One film holds both men (src/lift-pair.js). They are alike at the start of the rep, so that is where one becomes two and two become one: nothing is cut.
import { lineAt, sourceOf } from '../../../src/lift-pair.js';
import { file } from '../../../src/lift-loop.js';

const FOLD = 0.7, IN = 2.8, GAP = 8, ROOM = '#04070e', GOOD = '#6bcb5e', BAD = '#ff5a76', LIGHT = '#fffaf0';
const ease = (v) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
const mix = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
/** him, all of him, in the pair's own film */
const WHOLE = [0.03, 0.02, 0.97, 0.98];

/** What stands when. c: seconds into the round, from the moment they are alike. twice: how many reps they stay two. @returns {{split: number, part: 'rep'|'pair'}} */
export function partAt(c, sec, twice, first) {
  if (c < sec) return { part: 'rep', split: first ? 0 : 1 - ease(c / FOLD) };
  return { part: 'pair', split: ease((c - sec) / FOLD) };
}
/** Seconds of one round, all parts. */
export const roundOf = (sec, twice, way) => (way ? IN : 0) + sec * (1 + twice);

/** @param {object} l a lift @param {{box: number[], twice?: number, cut?: boolean, say: (part: string) => void, still?: boolean}} o box: what the pair shows close; cut: the rep from its own camera */
export function technique(l, { box, twice = 1, cut = false, say, still = false }) {
  const node = document.createElement('div'), canvas = document.createElement('canvas'), film = document.createElement('video'); node.className = 'tech'; node.append(film, canvas);
  Object.assign(film, { muted: true, playsInline: true, loop: true, src: file(`${l.id}-pair`, 'mp4') }); film.setAttribute('aria-hidden', 'true');
  const own = cut ? Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, src: file(`${l.id}-rep`, 'mp4') }) : null; if (own) node.prepend(own);
  const way = l.way ? document.createElement('div') : null;
  if (way) { way.className = 'way'; for (const n of [1, 2]) way.append(Object.assign(new Image(), { src: `../../../src/lifter3d/how/${l.id}-setup-${n}.webp`, alt: '' })); node.append(way); }
  const x = canvas.getContext('2d'); let lines = null, alike = 0, rounds = 0, was = 0, held = false, dead = false, inAt = 0, first = true, part = '', skip = 0;

  const pane = (kind, side, px, w, h, show, edge) => {
    if (w < 2) return; const [sx, sy, sw, sh] = sourceOf(show, w, h), k = w / sw, one = film.videoWidth / 2, FH = film.videoHeight, t = film.currentTime;
    x.save(); x.beginPath(); x.roundRect(px, 0, w, h, 12 * dpr); x.clip(); x.fillStyle = ROOM; x.fillRect(px, 0, w, h);
    const [a, b, c, d] = [Math.max(sx, 0), Math.max(sy, 0), Math.min(sx + sw, 1), Math.min(sy + sh, 1)];
    x.drawImage(film, (side + a) * one, b * FH, (c - a) * one, (d - b) * FH, px + (a - sx) * k, (b - sy) * k, (c - a) * k, (d - b) * k);
    for (const [e, into] of [[0, 1], [1, -1]]) if (e ? sy + sh > 1 : sy < 0) { const y = (e - sy) * k, f = x.createLinearGradient(0, y, 0, y + into * 0.14 * k); f.addColorStop(0, ROOM); f.addColorStop(1, `${ROOM}00`); x.fillStyle = f; x.fillRect(px, Math.min(y - into, y + into * 0.14 * k), w, 0.14 * k + 1); }
    if (lines) {
      const u = t / lines.sec, dots = (q) => q.map((v, i) => (i % 2 ? (v / 1000 - sy) * k : px + (v / 1000 - sx) * k)), bad = kind === 'right' ? 0 : lineAt(lines.fold.map((v) => [[v]]), u)[0][0] / 100, thick = Math.max(4, k * 0.0115);
      if (edge > 0.02) for (const s of (lines.slices && lineAt(lines.slices[kind], u)) ?? []) { const [tx, ty, ax, ay, mx, my, bx, by] = dots(s.slice(0, 8)), ok = s[8] / 100; x.beginPath(); x.moveTo(tx, ty); x.lineTo(ax, ay); x.quadraticCurveTo(2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2, bx, by); x.closePath(); x.fillStyle = LIGHT; x.globalAlpha = 0.24 * (1 - ok) * edge; x.fill(); x.fillStyle = '#9be15d'; x.globalAlpha = 0.45 * ok * edge; x.fill(); }
      for (const q of lineAt(lines[kind], u)) for (const [much, color, dashed] of [[1 - bad, LIGHT, false], [bad, BAD, true]]) if (much > 0.02) { const p = dots(q); x.beginPath(); for (let i = 0; i < p.length; i += 2) { if (!i) x.moveTo(p[0], p[1]); else if (i + 2 >= p.length) x.lineTo(p[i], p[i + 1]); else x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); } x.globalAlpha = much; x.lineCap = x.lineJoin = 'round'; x.setLineDash(dashed ? [thick * 2.2, thick * 2.2] : []); x.strokeStyle = color; x.shadowColor = color; x.shadowBlur = thick * 1.6; x.lineWidth = thick; x.stroke(); x.setLineDash([]); x.shadowBlur = 0; }
    }
    x.globalAlpha = edge; const color = kind === 'right' ? GOOD : BAD, r = 16 * dpr, cx = px + 25 * dpr, cy = 25 * dpr;
    x.strokeStyle = color; x.lineWidth = 2 * dpr; x.beginPath(); x.roundRect(px + dpr, dpr, w - 2 * dpr, h - 2 * dpr, 11 * dpr); x.stroke();
    x.fillStyle = '#04070eeb'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.lineWidth = 3 * dpr; x.stroke(); x.strokeStyle = '#f2f7ff'; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    if (kind === 'right') { x.moveTo(cx - 7 * dpr, cy + dpr); x.lineTo(cx - 2 * dpr, cy + 6 * dpr); x.lineTo(cx + 7 * dpr, cy - 5 * dpr); } else { x.moveTo(cx - 5.5 * dpr, cy - 5.5 * dpr); x.lineTo(cx + 5.5 * dpr, cy + 5.5 * dpr); x.moveTo(cx + 5.5 * dpr, cy - 5.5 * dpr); x.lineTo(cx - 5.5 * dpr, cy + 5.5 * dpr); }
    x.stroke(); x.restore(); x.globalAlpha = 1;
  };
  let dpr = 2;
  function draw(split) {
    dpr = Math.min(devicePixelRatio || 1, 2); const W = Math.round(node.clientWidth * dpr), H = Math.round(node.clientHeight * dpr); if (!W || !film.videoWidth) return; if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
    x.clearRect(0, 0, W, H); const gap = GAP * dpr * split, half = (W - GAP * dpr) / 2, w = W - (half + GAP * dpr) * split, show = mix(WHOLE, box, split);
    if (split > 0.001) pane('wrong', 1, w + gap, half, H, box, split); pane('right', 0, 0, w, H, show, split);
    if (own && split < 0.999 && own.videoWidth) { const [a, b, c, d] = l.box, s = Math.min(W / (c - a), H / (d - b)); x.save(); x.globalAlpha = 1 - split; x.beginPath(); x.roundRect(0, 0, w, H, 12 * dpr); x.clip(); x.fillStyle = ROOM; x.fillRect(0, 0, w, H); x.drawImage(own, w / 2 - (s * (a + c)) / 2, H / 2 - (s * (b + d)) / 2, s, s); x.restore(); }
  }
  const tell = (p) => { if (p !== part) { part = p; node.dataset.part = p; say(p); } };
  const clock = () => rounds * film.duration + film.currentTime - alike;
  /** where the round is, for the check that watches it: seconds, and how much he is two */
  node.where = () => ({ part, held, c: film.duration ? clock() : 0, inAt });
  function begin() { first = false; if (way) { inAt = performance.now(); film.pause(); film.currentTime = alike; tell('in'); way.dataset.on = 'true'; } }
  function frame(now) {
    if (dead || !node.isConnected) return; requestAnimationFrame(frame); if (!film.duration || !lines) return;
    if (held && !skip) return draw(node.split ?? 0);
    if (inAt) { if (!skip && now - inAt < IN * 1000) { draw(0); return; } skip = 0; inAt = 0; way.dataset.on = 'false'; rounds = 0; was = alike; film.currentTime = alike; if (!held) film.play().catch(() => {}); first = true; node.fresh = true; }
    if (film.currentTime < was - 1) rounds += 1; was = film.currentTime;
    const sec = film.duration, whole = sec * (1 + twice); let c = clock(); if (c < 0) c += 0;
    if (skip) { skip = 0; const to = c < sec ? sec : whole; if (to === sec) { rounds = 1; film.currentTime = was = alike; } else c = whole; }
    if (c >= whole) { rounds = 0; if (alike && film.currentTime < alike) rounds = 0; node.fresh = false; if (way) return begin(); c = 0; }
    const at = partAt(Math.max(0, clock() >= whole ? 0 : clock()), sec, twice, node.fresh !== false); node.split = at.split; tell(at.part); if (own && at.part === 'rep' && own.dataset.on !== 'true') { own.dataset.on = 'true'; own.currentTime = 0; own.play().catch(() => {}); } if (own && at.part === 'pair') own.dataset.on = 'false'; draw(at.split);
  }
  fetch(file(`${l.id}-pair`, 'json')).then((r) => r.json()).then((j) => { lines = j; const n = j.fold.length, i = j.fold.findIndex((v, k) => v === 0 && j.fold[(k + n - 1) % n] !== 0); let m = 0; while (m < n && j.fold[(i + m) % n] === 0) m += 1; alike = ((((i + m / 2) / n) % 1) * j.sec); /* the middle of it: he stands at the start of the rep */ const go = () => { film.currentTime = was = alike; node.fresh = true; if (still) { film.currentTime = 0; tell('pair'); return void film.addEventListener('seeked', () => { node.split = 1; draw(1); }, { once: true }); } if (way) begin(); else film.play().catch(() => {}); requestAnimationFrame(frame); }; if (film.readyState > 1) go(); else film.addEventListener('loadeddata', go, { once: true }); });
  node.hold = (on = !held) => { held = on; node.dataset.held = String(held); if (held) film.pause(); else if (inAt) inAt = performance.now(); else film.play().catch(() => {}); };
  node.next = () => { skip = 1; };
  node.stop = () => { dead = true; film.pause(); };
  return node;
}
