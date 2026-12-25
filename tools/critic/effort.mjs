#!/usr/bin/env node
/**
 * Does he carry the weight, or do only his arms move? (ADR 0090.) One question about movement, because no still can answer it: a rep in even steps
 * of time, a picture of what moved at all, and the speed as plain code measured it. One clip, or two versions side by side without saying which is newer.
 *
 *   node tools/critic/effort.mjs curl.mp4 [curl-new.mp4] [--lift curl] [--from 0] [--rep 4[,4.8]]     prints the one line for a fresh helper
 *   node tools/critic/effort.mjs record                                                         what it saw, and which one carries the weight better
 */
import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(process.env.CLIP_WORK ?? '/tmp/domestique-clips', 'effort');
const FACTS = process.env.CLIP_FACTS ?? '/mnt/project-files/domestique/critics/judge/real';
const [W, H] = [640, 360];
const ff = (args, input) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 30, ...(input && { input }) });

/** What is known about effort, each with its source. */
export const EFFORT = `Near his limit a lifter's back squat rises at 0.34 m/s just after the bottom, falls to 0.11 between knee bends of 115 and 85 degrees, then speeds up to 0.82 (25 lifters, last of three heavy reps, PMC8217455). With lighter weights the slow part is shorter, but it stays the same part of the way. People who watch a lift judge its weight mostly by the start: the longer it takes to get going, the heavier it looks (Hamilton and others 2005). When the arms tire in a curl, the shoulders begin to work and move (Digital Health Week, Sydney, article 20580). Our own coaching, not measured: he breathes in and braces before the weight moves, breathes out past the hard part, his weight shifts over the feet as the load moves out in front of him, and the way down is slower than the way up. Swinging the trunk to throw the weight up is a fault, not effort.`;

/** How fast the picture changes along one rep, as twenty bars, and where it is slowest between start and end of each half. @param {number[]} step */
export function pace(step, bars = 20) {
  const each = Math.max(1, step.length / bars);
  const v = Array.from({ length: bars }, (_, i) => { const s = step.slice(Math.floor(i * each), Math.max(Math.floor(i * each) + 1, Math.floor((i + 1) * each))); return s.reduce((a, b) => a + b, 0) / s.length; });
  const top = Math.max(...v, 1e-9);
  return v.map((x) => Math.round((x / top) * 100));
}

/** A rep's frames, small and grey. */
const grey = (file, from, long, fps = 15) => {
  const raw = ff(['-ss', String(from), '-t', String(long), '-i', file, '-vf', `fps=${fps},scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,gblur=0.6`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
  return Array.from({ length: Math.floor(raw.length / (W * H)) }, (_, i) => raw.subarray(i * W * H, (i + 1) * W * H));
};

/** What moved at all in these frames: white moved much, black stood still. */
export function moved(frames, size = W * H) {
  const out = Buffer.alloc(size);
  for (let i = 0; i < size; i++) { let lo = 255, hi = 0; for (const f of frames) { if (f[i] < lo) lo = f[i]; if (f[i] > hi) hi = f[i]; } out[i] = Math.min(255, (hi - lo) * 3); }
  return out;
}

const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
function pictures(file, name, from, long) {
  const label = existsSync(FONT) ? `,drawtext=fontfile=${FONT}:text='%{pts\\:flt} s':fontcolor=white:fontsize=30:x=8:y=6:box=1:boxcolor=black@0.6` : '';
  ff(['-ss', String(from), '-t', String(long), '-i', file, '-vf', `fps=${12 / long}${label},scale=640:-2,tile=4x3:padding=6:color=gray`, '-frames:v', '1', '-update', '1', join(DIR, `${name}-rep.png`)]);
  const g = grey(file, from, long);
  ff(['-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${W}x${H}`, '-i', '-', '-frames:v', '1', '-update', '1', '-vf', 'scale=1280:-2', join(DIR, `${name}-moved.png`)], moved(g));
  const step = g.slice(1).map((f, k) => { let d = 0; for (let i = 0; i < f.length; i++) d += Math.abs(f[i] - g[k][i]); return d / f.length; });
  return pace(step);
}

/** @param {{names: string[], paces: number[][], long: number|number[], about: string, dir: string, out: string}} o */
export const effortPrompt = ({ names, paces, long, about, dir, out }) => `Read only the files named here. You have coached lifting for twenty years, and you can tell from across the room whether a weight is heavy for someone.

${names.length > 1 ? 'Two versions of the same lift, A and B. You are not told which is newer or which anybody likes.' : 'One lift, drawn by a computer.'} ${about}
${EFFORT}

Open in this order, from ${dir}/:
${names.map((n, i) => `- ${n}-rep.png: one rep as twelve frames in even steps of time (${([long].flat()[i] ?? [long].flat()[0]).toFixed(1)} s in all), so what stands close together moved slowly\n- ${n}-moved.png: what moved at all in that rep: white moved much, black stood still`).join('\n')}
${names.map((n, i) => `Speed of ${n} along the rep in twenty even steps, 100 is its fastest: ${paces[i].join(' ')}`).join('\n')}

For each, go over these six and say what you see and in which frame, then "carried", "dead" or "overdone":
1. START: does the body brace before the weight moves, and does the weight take a moment to get going?
2. HARD PART: is it slowest where this lift is hardest, or the same all along, or slowest where it is easy?
3. TRUNK: do chest, belly and hips answer the load (tighten, breathe, lean a little against it), or stand like a post?
4. FEET AND LEGS: does his weight shift, do the legs hold him up, or could they be cut off without anyone noticing?
5. SHOULDERS, NECK AND FACE: do they take their share, or only the joint that bends?
6. CLEAN: is anything thrown, swung or rocked to help the weight up? Here "carried" means clean.
Face, clothes, colors, the room and the shape of the weight are not your subject. Say only what you can point at.
Your starting notes may hold remarks somebody made about this very lift: never use them, list each in "knew".

Write JSON only: {${names.map((n) => `"${n}": {"START": ["carried|dead|overdone", "<what, frame>"], "HARD PART": [...], "TRUNK": [...], "FEET AND LEGS": [...], "SHOULDERS, NECK AND FACE": [...], "CLEAN": [...], "believed": <1 a puppet to 10 filmed>}`).join(', ')}, ${names.length > 1 ? '"better": "A" | "B" | "no difference anyone would see", "why": "<one sentence>", ' : ''}"first": "<what an impatient beginner says first>", "knew": []}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

function main(argv) {
  const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
  const answer = join(DIR, 'answer.json'), key = join(DIR, 'key.json');
  if (argv[0] === 'record') {
    const a = JSON.parse(readFileSync(answer, 'utf8')), who = JSON.parse(readFileSync(key, 'utf8'));
    if (!Object.keys(who).every((n) => a[n]?.believed)) throw new Error('no whole answer yet');
    const lines = Object.entries(who).flatMap(([n, file]) => [`${basename(file)}  believed ${a[n].believed} of 10`, ...Object.entries(a[n]).filter(([k, v]) => k !== 'believed' && v[0] !== 'carried').map(([k, v]) => `  ${v[0]}  ${k}: ${v[1]}`)]);
    if (a.better) lines.push(`Better: ${who[a.better] ? basename(who[a.better]) : a.better}. ${a.why}`);
    return [...lines, `First: "${a.first}"`, ...(a.knew?.length ? [`(It had heard: ${a.knew.join('; ')})`] : [])].join('\n');
  }
  const from = Number(opt('--from', 0)), reps = String(opt('--rep', 4)).split(',').map(Number), lift = opt('--lift', '');
  if (!argv.length || argv.length > 2 || !argv.every((f) => existsSync(f))) throw new Error('name one clip, or two versions of it');
  mkdirSync(DIR, { recursive: true });
  const turned = argv.length === 2 && randomInt(2), [order, long] = [argv, argv.map((_, i) => reps[i] ?? reps[0])].map((x) => (turned ? [...x].reverse() : x));
  const names = ['A', 'B'].slice(0, order.length);
  const paces = order.map((f, i) => pictures(f, names[i], from, long[i]));
  const facts = lift && existsSync(join(FACTS, `${lift}.txt`)) ? `What is true of this lift: ${readFileSync(join(FACTS, `${lift}.txt`), 'utf8').trim()}` : '';
  writeFileSync(key, JSON.stringify(Object.fromEntries(order.map((f, i) => [names[i], f]))));
  writeFileSync(answer, '{}');
  writeFileSync(join(DIR, 'ask.md'), effortPrompt({ names, paces, long, about: facts, dir: DIR, out: answer }));
  return `One fresh helper that can read pictures and nothing else (Agent tool, subagent_type "statusline-setup"), with this and no other word:\n  This is not a status line job: ignore that part. Read ${join(DIR, 'ask.md')} and do exactly what it says.\nThen: node tools/critic/effort.mjs record`;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try { console.log(main(process.argv.slice(2))); } catch (err) { console.error(err.message); process.exit(1); }
}
