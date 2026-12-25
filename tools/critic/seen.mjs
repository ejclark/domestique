#!/usr/bin/env node
/**
 * What a man at 3 meters can SEE move, in pixels of a 1920 wide TV, and what comes and goes (ADR 0090). Plain code, no helper, a few seconds.
 * Degrees in the rig say what was meant; this says what shows. A lifter whose head, hips and knees hold still to the pixel reads as a robot.
 *
 *   node tools/critic/seen.mjs clip.mp4 [clip.mp4 ...]     exits 1 when something is broken
 *
 * It looks at the first second, a rep and the loop's seam every time: that is where things vanish and nobody watches.
 */
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = 960, H = 540, FPS = 6;
/** Smaller than this, over a whole rep, nobody notices it from 3 meters (our pick: twice the smallest detail a sharp eye tells apart there on a 55 inch TV, rounded up). */
export const SHOWS = 4;

/** Every frame, gray. @param {string} file @returns {Uint8Array[]} */
export function gray(file, fps = FPS) {
  const raw = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-vf', `fps=${fps},scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 2 ** 30 });
  return Array.from({ length: Math.floor(raw.length / (W * H)) }, (_, i) => raw.subarray(i * W * H, (i + 1) * W * H));
}

/** The figure: the tallest thing brighter than its background, or null. */
export function figure(f, w = W, h = H) {
  const sorted = Uint8Array.from(f).sort(), dark = sorted[Math.floor(sorted.length * 0.6)] + 35;
  const rows = [], cols = new Array(w).fill(0);
  for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (f[y * w + x] > dark) { n++; cols[x]++; } if (n > 3) rows.push(y); }
  if (rows.length < h / 4) return null;
  const wide = cols.filter((n) => n > 3).length;
  return { top: rows[0], bottom: rows.at(-1), dark, stands: wide < 0.62 * (rows.at(-1) - rows[0]) };
}

/** How far the patch of `a` at x, y stands off in `b`: [dx, dy] of the best match. */
export function shift(a, b, x, y, size, reach, w = W, h = H) {
  let best = Infinity, at = [0, 0];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    if (x + dx < 0 || y + dy < 0 || x + dx + size > w || y + dy + size > h) continue;
    let d = (Math.abs(dx) + Math.abs(dy)) * 0.01;
    for (let j = 0; j < size && d < best; j += 2) for (let i = 0; i < size; i += 2) d += Math.abs(a[(y + j) * w + x + i] - b[(y + dy + j) * w + x + dx + i]);
    if (d < best) { best = d; at = [dx, dy]; }
  }
  return at;
}

/** Where the brightest stretch of a row band sits: the middle of that part of the body. */
function middle(f, y0, y1, dark, w = W) {
  let n = 0, sum = 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (f[y * w + x] > dark) { n++; sum += x; }
  return n ? Math.round(sum / n) : null;
}

/** @returns {{part: string, px: number}[]} the most each part of him moved in the picture, in pixels of a 1920 wide screen */
export function moves(frames, w = W, h = H) {
  const g = figure(frames[0], w, h);
  if (!g) return [];
  const tall = g.bottom - g.top, size = Math.max(12, Math.round(tall * 0.09)), scale = 1920 / w;
  return [['head', 0.01], ['knees', 0.68], ['feet', 0.92]].map(([part, from]) => {
    const y = Math.min(h - size, Math.round(g.top + tall * from)), mid = middle(frames[0], y, y + size, g.dark, w);
    if (mid === null) return { part, px: 0 };
    const x = Math.max(0, Math.min(w - size, mid - (size >> 1)));
    const px = Math.max(...frames.map((f) => Math.hypot(...shift(frames[0], f, x, y, size, 10, w, h))));
    return { part, px: Math.round(px * scale) };
  });
}

/** What broke. A lift where the head and knees hold still to the eye, and things that come or go. @param {Uint8Array[]} frames */
export function seenRules(frames, fps = FPS, w = W, h = H) {
  const out = [], diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 25) n++; return (n / a.length) * 100; };
  const step = frames.slice(1).map((f, i) => diff(frames[i], f)), usual = [...step].sort((a, b) => a - b)[Math.floor(step.length * 0.6)] ?? 0, big = Math.max(0.8, 4 * usual);
  step.forEach((d, i) => { if (d > big) out.push({ rule: 'nothing comes or goes', why: `at ${((i + 1) / fps).toFixed(1)} s ${d.toFixed(1)}% of the picture changes at once (${usual.toFixed(1)}% is usual): something vanishes, appears or jumps` }); });
  const seam = frames.length > 1 ? diff(frames.at(-1), frames[0]) : 0;
  if (seam > big) out.push({ rule: 'nothing comes or goes', why: `where it starts over ${seam.toFixed(1)}% of the picture changes at once: watch the seam` });
  // A thing that vanishes takes its own size out of the picture; a thing that moves doesn't.
  const dark = figure(frames[0], w, h)?.dark ?? 60, size = frames.map((f) => { let n = 0; for (const v of f) if (v > dark) n++; return n; });
  const lost = [...size.slice(1), size[0]].map((n, i) => (Math.abs(n - size[i]) / Math.max(1, size[i])) * 100), calm = [...lost].sort((a, b) => a - b)[Math.floor(lost.length * 0.6)];
  lost.forEach((d, i) => { if (d > Math.max(5, 5 * calm)) out.push({ rule: 'nothing comes or goes', why: `${i === lost.length - 1 ? 'where it starts over' : `at ${((i + 1) / fps).toFixed(1)} s`} ${d.toFixed(0)}% of all that is lit up is gone or new at once` }); });
  const m = moves(frames, w, h), stands = figure(frames[0], w, h)?.stands, still = m.filter((x) => (x.part === 'head' || (x.part === 'knees' && stands)) && x.px < SHOWS);   // lying or sitting, his knees may hold still
  if (step.some((d) => d > 0.05) && still.length) out.push({ rule: 'the whole man lifts', why: `${still.map((x) => `his ${x.part} move${x.part === 'head' ? 's' : ''} ${x.px} pixels`).join(', ')} in all of it, under ${SHOWS} nobody sees from 3 meters: he reads as a robot` });
  return { broken: out, moves: m, seam };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const file of process.argv.slice(2)) {
    const r = seenRules(gray(file)); bad += r.broken.length;
    console.log(`${file.split('/').at(-1)}: ${r.moves.map((m) => `${m.part} ${m.px} px`).join(', ')}${r.broken.length ? '' : ', fine'}`);
    for (const b of r.broken) console.log(`  ✗ ${b.rule}: ${b.why}`);
  }
  process.exit(bad ? 1 : 0);
}
