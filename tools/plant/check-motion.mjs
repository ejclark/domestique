#!/usr/bin/env node
/**
 * What plain code can say about a movement: no model, no tokens. Two ways in:
 *   checkTrack(list, about)   from the joints of our own figure (clips.mjs track)
 *   standsStill(frames, w, h) from the pixels of any clip or sheet, our figure or a filmed or rendered one
 *
 * Readers of frames do see a lifter who jumps or slides (8 of 8 once it was really planted); these say it for free, on every clip,
 * so that a reader is paid for what code can't see.
 *
 *   node tools/plant/check-motion.mjs clip.mp4 [...]
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const range = (l) => Math.max(...l) - Math.min(...l);
const angle = (a, b) => { const c = (a[0] * b[0] + a[1] * b[1]) / (len(a) * len(b) || 1); return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI; };
const FLOOR = 182;

/**
 * @param {{sec: number, hip: number[], mid: number[], shoulder: number[], head: number[], face: number, near: object, far: object, view?: string}[]} list
 * @param {{tempo: {down: number, up: number}, starts?: string, lying?: boolean, full?: number, front?: boolean, sides?: boolean}} about full: how far the hand or hip goes in a whole rep
 * @returns {{rule: string, why: string}[]}
 */
export function checkTrack(list, about) {
  const out = [];
  const add = (rule, why) => { if (!out.some((o) => o.rule === rule)) out.push({ rule, why }); };
  const on = (f) => list.map(f);
  if (!about.front) {
    for (const s of ['near', 'far']) {
      const y0 = list[0][s].ankle[1];
      if (y0 > 172 && Math.max(range(on((j) => j[s].ankle[0])), range(on((j) => j[s].ankle[1]))) > 2.5 && !about.steps) add('what stands on the floor stays', `the ${s} foot moves ${Math.round(Math.max(range(on((j) => j[s].ankle[0])), range(on((j) => j[s].ankle[1]))))} units while it stands on the floor`);
      const fore = on((j) => len(sub(j[s].wrist, j[s].elbow)));
      const free = list[0][s].z !== undefined; // solved in depth: it may look shorter
      if (range(fore) > (free ? 14 : 5)) add('a limb keeps its length', `the ${s} forearm goes from ${Math.round(Math.min(...fore))} to ${Math.round(Math.max(...fore))}`);
      if (Math.max(...fore) > 33) add('a limb keeps its length', `the ${s} forearm is ${Math.round(Math.max(...fore))} long (27 is an arm's)`);
      const bent = (a, m, b, want) => { const u = sub(b, a), v = sub(m, a); const c = (u[0] * v[1] - u[1] * v[0]) / (len(u) || 1); return Math.abs(c) > 3 && Math.sign(c) !== want; };
      if (!list[0][s].free && list.filter((j) => bent(j.hip, j[s].knee, j[s].ankle, -j.face)).length > list.length * 0.2) add('a joint bends its own way', `the ${s} knee bends backwards`);
    }
    const toe = Math.max(...on((j) => Math.max(j.near.toe[1], j.far.toe[1], j.near.ankle[1])));
    if (toe > FLOOR + 1) add('the floor is solid', `a foot goes ${Math.round(toe - FLOOR)} units under the floor`);
    const low = Math.max(...on((j) => Math.max(j.near.toe[1], j.near.heel[1], j.far.toe[1], j.hip[1] + 12)));
    if (low < 173) add('somebody stands on it', `the lowest point is ${Math.round(FLOOR - low)} units above the floor`);
    const neck = Math.max(...on((j) => angle(sub(j.head, j.shoulder), sub(j.shoulder, j.mid))));
    if (neck > 48) add('the head sits on the neck', `the head is turned ${Math.round(neck)} degrees off the back`);
    const back = Math.max(...on((j) => angle(sub(j.shoulder, j.mid), sub(j.mid, j.hip))));
    if (back > 32) add('the back is flat', `the back bends ${Math.round(back)} degrees in the middle`);
    if (about.press) {
      const top = list.reduce((a, j) => (j.near.wrist[1] < a.near.wrist[1] ? j : a));
      const off = Math.abs(top.near.wrist[0] - top.shoulder[0]);
      if (off > 9) add('over the shoulder', `at the top the hand is ${Math.round(off)} units off the shoulder`);
    }
  }
  // how the load goes: the hand or the hip, whichever moves more, along its own line
  const along = (f) => { const p = on(f); const [dx, dy] = [range(p.map((q) => q[0])), range(p.map((q) => q[1]))]; return { size: Math.hypot(dx, dy), v: p.map((q) => (dx > dy ? q[0] : q[1])) }; };
  const hand = along((j) => j.near.wrist), hip = along((j) => j.hip), foot = along((j) => j.near.ankle);
  const best = [hand, hip, foot].sort((a, b) => b.size - a.size)[0];
  if (about.full && best.size < about.full * 0.7) add('the whole way', `it goes ${Math.round((100 * best.size) / about.full)}% of the way`);
  if (!about.sides && !about.front) { const other = along((j) => j.far.wrist); if (hand.size > 15 && other.size < hand.size * 0.4) add('both sides work', `one hand goes ${Math.round(hand.size)} units, the other ${Math.round(other.size)}`); }
  const dt = list[1].sec - list[0].sec;
  const from = best.v[0], far = best.v.reduce((a, x) => (Math.abs(x - from) > Math.abs(a - from) ? x : a), from);
  const k = best.v.map((x) => (far === from ? 0 : (x - from) / (far - from))); // 0 at the start, 1 at the other end
  const runs = [];
  k.forEach((x, i) => { const dir = i ? Math.sign(Math.round((x - k[i - 1]) * 300)) : 0; const last = runs.at(-1); if (last?.dir === dir) last.n += 1; else runs.push({ dir, n: 1 }); });
  const long = runs.filter((r) => r.n * dt > 0.12);
  const whole = long.slice(1, -1); // the first and the last may be cut
  const go = whole.filter((r) => r.dir === 1).map((r) => r.n * dt), come = whole.filter((r) => r.dir === -1).map((r) => r.n * dt);
  const [want1, want2] = about.starts === 'bottom' ? [about.tempo.up, about.tempo.down] : [about.tempo.down, about.tempo.up];
  for (const [got, want, word] of [[go, want1, 'out'], [come, want2, 'back']]) for (const g of got) if (g < want * 0.6 || g > want * 1.6) add('the tempo it teaches', `the way ${word} takes ${g.toFixed(1)} s, it should take ${want}`);
  if (long.at(-1)?.dir === 0 && long.at(-1).n * dt > 1.6) add('it goes on', `it stands still for the last ${(long.at(-1).n * dt).toFixed(1)} s`);
  if (runs.filter((r) => r.dir && r.n * dt > 0.06).length > (list.length * dt) / 0.8) add('no bouncing', 'it changes direction again and again');
  return out;
}

/**
 * Does what holds the figure up stay where it is? Looks only at the lowest part of what is drawn (feet, bench legs, floor
 * pads), frame against frame. A camera that moves sets it off too: then it says so for nothing.
 * @param {Uint8Array[]} frames gray, w by h each
 */
export function standsStill(frames, w, h, { dark = 70 } = {}) {
  const ink = frames.map((f) => { const cols = []; const rows = new Array(h).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f[y * w + x] > dark) rows[y] += 1; return { f, rows, cols }; });
  // the floor line runs across nearly everything: leave it and what is under it out
  const floor = ink[0].rows.reduce((a, n, y) => (n > w * 0.55 ? y : a), -1);
  const bottom = floor > 0 ? floor - Math.ceil(h * 0.012) : Math.max(...ink.map(({ rows }) => rows.reduce((a, n, y) => (n > 1 ? y : a), 0)));
  const band = [Math.round(bottom - h * 0.07), bottom];
  const at = ink.map(({ f }) => { let n = 0, sum = 0, l = w, r = 0; for (let y = band[0]; y < band[1]; y++) for (let x = 2; x < w - 2; x++) if (f[y * w + x] > dark) { n += 1; sum += x; l = Math.min(l, x); r = Math.max(r, x); } return n > 3 ? { mid: sum / n, l, r } : null; });
  const seen = at.filter(Boolean);
  if (seen.length < frames.length * 0.7) return null;
  const [move, edge] = [range(seen.map((a) => a.mid)), Math.min(range(seen.map((a) => a.l)), range(seen.map((a) => a.r)))];
  const share = Math.round((1000 * Math.min(move, edge)) / w) / 10;
  return share > 1.6 ? { rule: 'what stands on the floor stays', why: `the feet or the bench move sideways by ${share}% of the picture` } : null;
}

const gray = (args, w, h) => { const raw = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }); return Array.from({ length: Math.floor(raw.length / (w * h)) }, (_, i) => raw.subarray(i * w * h, (i + 1) * w * h)); };
/** A clip's frames, six a second. */
export const clipFrames = (file, w = 640, h = 360) => [gray(['-i', file, '-vf', `fps=6,scale=${w}:${h}`], w, h), w, h];
/** The cells of one sheet (clips.mjs: 4 by 4, 1600 by 1200), without their edges and the seconds in the corner. */
export const sheetFrames = (file) => { const [w, h] = [380, 262]; return [Array.from({ length: 16 }, (_, i) => gray(['-i', file, '-vf', `crop=${w}:${h}:${4 + (i % 4) * 399 + 8}:${4 + Math.floor(i / 4) * 299 + 24}`, '-frames:v', '1'], w, h)[0]), w, h]; };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let bad = 0;
  for (const f of process.argv.slice(2)) { const got = standsStill(...(f.endsWith('.png') ? sheetFrames(f) : clipFrames(f))); if (got) bad += 1; console.log(`${f}: ${got ? `✗ ${got.rule}: ${got.why}` : 'stands still'}`); }
  process.exitCode = bad ? 1 : 0;
}
