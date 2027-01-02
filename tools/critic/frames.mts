/**
 * A clip made ready to be judged without playing it (ADR 0090): sheets of frames in time order, a few big ones, close-ups, the
 * fastest moment frame by frame, and what plain code can measure: cuts, freezes, how each color comes and goes. Needs ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';
const LETTERS = 'ACDEFHJKLMNPRTUVWXY';
const W = 160, H = 90;
const run = (bin, args, opts = {}) => execFileSync(bin, args, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
const ff = (args) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
/** What is kept of a code, so that nobody can read it off the receipt. */
export const codeHash = (name, code) => createHash('sha256').update(`${name.replace(/\.png$/, '')} ${String(code).trim().toUpperCase()}`).digest('hex').slice(0, 12);

/** JSON.parse takes what a program printed as it comes, too. */
type Reads = { parse(text: string | Buffer): { streams: { width: number, height: number, avg_frame_rate?: string }[], format: { duration: string } } };
export function probe(file: string): {w: number, h: number, seconds: number, fps: number} {
  const s = (JSON as Reads).parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,avg_frame_rate:format=duration', '-of', 'json', file]));
  const [a, b] = (s.streams[0].avg_frame_rate ?? '0/1').split('/').map(Number);
  return { w: s.streams[0].width, h: s.streams[0].height, seconds: Number(s.format.duration) || 0, fps: b ? a / b : 0 };
}

/** Every frame, small, as raw color; without fps, as they come (a still). */
export function small(file, fps) {
  const raw = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-vf', `${fps ? `fps=${fps},` : ''}scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const size = W * H * 3;
  return Array.from({ length: Math.floor(raw.length / size) }, (_, i) => raw.subarray(i * size, (i + 1) * size));
}

/** How far two frames differ, 0 to 255. */
export function apart(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
}

const FAMILIES = { red: [345, 20], orange: [20, 45], yellow: [45, 70], green: [70, 165], cyan: [165, 200], blue: [200, 260], purple: [260, 345] };
/** For each color that shows, how much of the picture it fills and how bright it is. */
export function colors(frame) {
  const got = Object.fromEntries(Object.keys(FAMILIES).map((k) => [k, { n: 0, v: 0 }]));
  for (let i = 0; i < frame.length; i += 3) {
    const [r, g, b] = [frame[i], frame[i + 1], frame[i + 2]];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    if (hi < 60 || (hi - lo) / hi < 0.35) continue;
    const d = hi - lo;
    const h = (60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360;
    const k = Object.keys(FAMILIES).find((f) => { const [a, z] = FAMILIES[f]; return a > z ? h >= a || h < z : h >= a && h < z; });
    got[k].n++; got[k].v += hi;
  }
  return Object.fromEntries(Object.entries(got).map(([k, x]) => [k, { part: x.n / (W * H), bright: x.n ? x.v / x.n / 255 : 0 }]));
}

/** What plain code sees in the frames. */
export function measure(list: Uint8Array[], fps: number) {
  const at = (i) => Math.round((i / fps) * 100) / 100;
  const step = list.slice(1).map((f, i) => apart(list[i], f));
  const moving = step.filter((d) => d > 0.05).sort((a, b) => a - b);
  const usual = moving[Math.floor(moving.length / 2)] ?? 0;
  const cuts = step.flatMap((d, i) => (d > 2.5 && d > 6 * usual && d > 2.5 * Math.max(step[i - 1] ?? 0, step[i + 1] ?? 0) ? [at(i + 1)] : []));
  const freezes = [];
  for (let i = 0, from = null; i <= step.length; i++) {
    if (i < step.length && step[i] < 0.02) from ??= i;
    else if (from !== null) { if (i - from >= 0.8 * fps) freezes.push([at(from), at(i)]); from = null; }
  }
  const tone = list.map(colors);
  const shown = Object.keys(FAMILIES).filter((k) => tone.some((t) => t[k].part > 0.002));
  const table = Object.fromEntries(shown.map((k) => [k, tone.map((t) => t[k])]));
  return { fps, cuts, freezes, seam: list.length > 1 ? Math.round(apart(list.at(-1), list[0]) * 10) / 10 : 0, usual: Math.round(usual * 100) / 100, table, step };
}

/** The measurements as a page of text a reader can use. */
export function numbersText(m, fps, seconds) {
  const every = Math.max(1, Math.round((seconds > 20 ? 0.5 : 0.25) * fps));
  const keys = Object.keys(m.table);
  const n = m.table[keys[0]]?.length ?? 0;
  const rows = [];
  for (let i = 0; i < n; i += every) rows.push(`${(i / fps).toFixed(2).padStart(6)}  ${(m.step.slice(i, i + every).reduce((a, b) => a + b, 0)).toFixed(1).padStart(6)}  ${keys.map((k) => `${(m.table[k][i].part * 100).toFixed(1).padStart(5)}% ${String(Math.round(m.table[k][i].bright * 100)).padStart(3)}`).join('  ')}`);
  return [`MEASURED BY PLAIN CODE. Length ${seconds.toFixed(1)} s.`,
    `Hard cuts or sudden jumps at: ${m.cuts.join(', ') || 'none'} s.`,
    `Nothing moves at all from: ${m.freezes.map(([a, b]) => `${a} to ${b}`).join(', ') || 'never'} s.`,
    `If it plays in a loop, the last picture differs from the first by ${m.seam} (${m.seam > 3 ? 'a visible jump back' : 'hardly to be seen'}).`,
    '', `second  motion  ${keys.map((k) => k.padEnd(10)).join('  ')}   (each color: how much of the picture it fills, how bright 0 to 100)`, ...rows].join('\n');
}

/** Is there hardly anything to see in this ninth of the picture? */
export function empty(frame, x, y) {
  const v = [];
  for (let j = Math.floor((y * H) / 3); j < ((y + 1) * H) / 3; j++) for (let i = Math.floor((x * W) / 3); i < ((x + 1) * W) / 3; i++) { const o = (j * W + i) * 3; v.push(frame[o] + frame[o + 1] + frame[o + 2]); }
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return v.filter((q) => Math.abs(q - mean) > 60).length / v.length < 0.06;
}

/** Frames as unlike each other as can be, first one early on. @returns indexes in time order */
export function unlike(list: Uint8Array[], n): number[] {
  const got = [Math.min(list.length - 1, Math.round(list.length * 0.04))];
  while (got.length < Math.min(n, list.length)) {
    let best = 0, far = -1;
    list.forEach((f, i) => { const d = Math.min(...got.map((g) => apart(list[g], f))); if (d > far) { far = d; best = i; } });
    got.push(best);
  }
  return got.sort((a, b) => a - b);
}

/**
 * One picture of a whole movement: seven moments of it laid over each other, each point showing whichever moment differs most from what
 * usually stands there. So the way a weight goes can be seen at once, which single frames never show.
 */
export function traced(file, out, from, seconds, moments = 7) {
  const w = 1280, h = 720, size = w * h * 3;
  const raw = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', from.toFixed(3), '-t', (seconds + 0.05).toFixed(3), '-i', file, '-vf', `fps=${(moments - 1) / seconds},scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const got = Array.from({ length: Math.floor(raw.length / size) }, (_, i) => raw.subarray(i * size, (i + 1) * size));
  const sheet = Buffer.alloc(size);
  const mid = Math.floor(got.length / 2);
  const v = new Array(got.length);
  for (let i = 0; i < size; i += 3) {
    for (let k = 0; k < got.length; k++) v[k] = got[k][i] + got[k][i + 1] + got[k][i + 2];
    const usual = [...v].sort((a, b) => a - b)[mid];
    let best = 0;
    for (let k = 1; k < v.length; k++) if (Math.abs(v[k] - usual) > Math.abs(v[best] - usual)) best = k;
    sheet[i] = got[best][i]; sheet[i + 1] = got[best][i + 1]; sheet[i + 2] = got[best][i + 2];
  }
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', out], { input: sheet, stdio: ['pipe', 'pipe', 'pipe'] });
}

/**
 * Write the pictures. @param file a clip or a still @param out folder
 * */
export function prepare(file: string, out: string, { sheets = 4, bigs = 3, closeups = 1, slow = 0, path = 1, spoil = true }: { sheets?: number; bigs?: number; closeups?: number; slow?: number; path?: number; spoil?: boolean } = {}): {pictures: {name: string, what: string, code: string}[], control: string|null, measured: Loose, seconds: number, numbers: string} {
  mkdirSync(out, { recursive: true });
  const p = probe(file);
  const still = !p.seconds || p.seconds < 0.3;
  const pictures = [];
  const mark = (code, h) => `drawbox=x=0:y=ih-${Math.round(h * 1.5)}:w=${Math.round(h * 5)}:h=${Math.round(h * 1.5)}:color=black@0.75:t=fill,drawtext=fontfile=${FONT}:text='${code}':fontcolor=white:fontsize=${h}:x=${Math.round(h * 0.6)}:y=h-${Math.round(h * 1.25)}`;
  const save = (name, what, args, filter) => { const code = newCode(); ff([...args, '-vf', `${filter},${mark(code, 26)}`, '-frames:v', '1', '-update', '1', join(out, name)]); pictures.push({ name, what, code }); };
  if (still) {
    save('big-1.png', 'the whole picture', ['-i', file], 'scale=1600:-2');
    if (closeups) [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y], q) => save(`near-1${'abcd'[q]}.png`, 'a quarter of it, enlarged', ['-i', file], `crop=iw/2:ih/2:${x}*iw/2:${y}*ih/2,scale=1280:-2:flags=lanczos`));
    return { pictures, control: null, measured: null, seconds: 0, numbers: '' };
  }
  const fps = Math.min(30, Math.round(p.fps) || 25);
  const list = small(file, fps);
  const seconds = list.length / fps;
  const m = measure(list, fps);
  if (seconds > 24) sheets = Math.min(8, Math.ceil(seconds / 6)); // a second or so between frames is as far as it may go
  const gap = Math.max(0.2, seconds / (sheets * 6));
  const label = (size) => `drawtext=fontfile=${FONT}:text='%{pts\\:flt} s':fontcolor=white:fontsize=${size}:x=8:y=6:box=1:boxcolor=black@0.6:boxborderw=4`;
  const count = Math.min(sheets, Math.max(1, Math.ceil(seconds / gap / 6)));
  const bad = spoil ? randomInt(count) : -1;
  for (let s = 0; s < count; s++) {
    // The spoilt one: a frame of this sheet stands on its head. Whoever really looked says so.
    const flip = s === bad ? `,vflip=enable='between(n,3,3)'` : '';
    save(`sheet-${s + 1}.png`, `six frames, ${gap.toFixed(2)} s apart`, ['-ss', (s * gap * 6).toFixed(3), '-copyts', '-i', file], `fps=1/${gap},${label(30)},scale=640:-2${flip ? `,select='1',split[a][b];[b]vflip[c];[a][c]overlay=enable='eq(n,3)'` : ''},tile=3x2:padding=6:color=gray`);
  }
  const picked = unlike(list, bigs);
  picked.forEach((i, k) => save(`big-${k + 1}.png`, `the frame at ${(i / fps).toFixed(1)} s, whole`, ['-ss', String(i / fps), '-i', file], 'scale=1280:-2'));
  // Close-ups: a ninth of the picture each, three times as big, empty ones left out: eyes, hands and ankles are lost in anything smaller.
  const third = ['top', 'middle', 'bottom'], side = ['left', 'middle', 'right'];
  picked.filter((_, k) => closeups && k % Math.ceil(picked.length / closeups) === Math.ceil(picked.length / closeups) - 1).slice(0, closeups).forEach((i, k) => {
    for (let q = 0; q < 9; q++) {
      const [x, y] = [q % 3, Math.floor(q / 3)];
      if (empty(list[i], x, y)) continue;
      save(`near-${k + 1}${'abcdefghi'[q]}.png`, `${(i / fps).toFixed(1)} s, ${third[y]} ${side[x]}, three times as big`, ['-ss', String(i / fps), '-i', file], `crop=iw*0.36:ih*0.36:${x}*iw*0.32:${y}*ih*0.32,scale=1100:-2:flags=lanczos`);
    }
  });
  // The busiest second that isn't a cut, frame by frame.
  const span = Math.round(1.2 * fps);
  const busy = m.step.map((_, i) => (m.cuts.some((c) => c * fps >= i && c * fps <= i + span) ? -1 : m.step.slice(i, i + span).reduce((a, b) => a + b, 0)));
  if (slow) { const from = busy.indexOf(Math.max(...busy)) / fps; save('slow-1.png', `twelve frames, 0.1 s apart, from ${from.toFixed(1)} s: where most moves`, ['-ss', from.toFixed(3), '-copyts', '-i', file], `fps=10,${label(34)},scale=480:-2,tile=4x3:padding=4:color=gray`); }
  if (path) { // one rep, as near as can be told: much moves, no cut, and it ends where it began
    let best = { score: -1, i: 0, long: fps };
    for (const long of [2, 3, 4].map((x) => Math.round(x * fps)).filter((x) => x < list.length)) {
      for (let i = 0; i + long < list.length; i += Math.round(fps / 5)) {
        if (m.cuts.some((c) => c * fps >= i && c * fps <= i + long)) continue;
        const score = m.step.slice(i, i + long).reduce((a, b) => a + b, 0) / long / (0.3 + apart(list[i], list[i + long]));
        if (score > best.score) best = { score, i, long };
      }
    }
    const from = best.i / fps, long = best.long, raw = join(out, 'path-raw.png');
    traced(file, raw, from, long / fps);
    save('path-1.png', `the way of the movement: seven moments from ${from.toFixed(1)} to ${(from + long / fps).toFixed(1)} s laid over each other`, ['-i', raw], 'null');
  }
  return { pictures, control: spoil ? `sheet-${bad + 1}.png` : null, measured: m, seconds, numbers: numbersText(m, fps, seconds) };
}
