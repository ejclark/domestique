#!/usr/bin/env node
/**
 * Is he built and bent like a person where the lift goes deepest? (ADR 0090.) The owner saw a squat's hips sit wrong and its trunk move as one block;
 * ten questions about the picture had not. Most of that needs no eyes: the 3D lifter knows where its joints are, so plain code holds them to measured people.
 * What needs eyes gets the centers of the joints and the line of the spine drawn over the picture.
 *
 *   node tools/critic/joints.mjs goblet-squat --root <checkout with src/lifter3d> [--look]     what code finds; --look also draws, and prints the line for a fresh helper
 *   node tools/critic/joints.mjs record                                                        what the helper saw
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = join(process.env.CLIP_WORK ?? '/tmp/domestique-clips', 'joints');

/** Measured people. mean and sd in degrees or millimeters. */
export const PEOPLE = {
  lowBack: { mean: 18.1, sd: 4.7, says: 'the low back, L2 to S2, bends 18 degrees along a squat (23 lifters, IJSPT 2023, article 83942)' },
  midBack: { mean: 9.7, sd: 3.1, says: 'the back above it, T11 to L2, bends 10 (same lifters)' },
  hipBack: { mean: 58, sd: 6.5, says: 'it lies 44 mm behind the bony point at the front of the hip, 58 with the pelvis tipped 10 degrees as he stands (same adults); allow a centimeter for skin' },
  hipOut: { mean: 86.7, sd: 5.3, says: 'the middle of the hip joint lies 87 mm out from the middle of the body (11 adults, 918 mm legs, PMC4893978)' },
};
const DEEP = 60; // both hips and both knees fold further than this: a squat, which is what those lifters did
const SKIN = 10;

const lean = (up) => (Math.atan2(-up[0], up[1]) * 180) / Math.PI;
/**
 * What the joints say against people. leans: the lean of S2, L2 and T11 in degrees at even steps of the way. hips: the middles of both hip joints, front: how far the skin over
 * the front of the hip bone lies ahead of the joint, both in meters, the body standing at rest. fold: how far hips and knees both fold at the deepest frame.
 * @param {{leans: number[][], hips: number[][], front: number, fold: number, stands: boolean}} o
 */
export function against({ leans, hips, front, fold, stands }) {
  const out = [], bend = (a, b) => { const v = leans.map((l) => l[a] - l[b]); return Math.max(...v) - Math.min(...v); }, few = (v, p) => v < p.mean - 2 * p.sd;
  if (stands && fold > DEEP) {
    const low = bend(0, 1), mid = bend(1, 2);
    if (few(low, PEOPLE.lowBack)) out.push(`The trunk goes down as one block: the low back bends ${low.toFixed(0)} degrees in all. Real: ${PEOPLE.lowBack.says}.`);
    if (few(mid, PEOPLE.midBack)) out.push(`The back above the waist bends ${mid.toFixed(0)} degrees. Real: ${PEOPLE.midBack.says}.`);
  }
  const wide = Math.hypot(...hips[0].map((v, i) => v - hips[1][i])) * 500;
  if (Math.abs(wide - PEOPLE.hipOut.mean) > 2 * PEOPLE.hipOut.sd) out.push(`The hip joints sit ${wide.toFixed(0)} mm out from the middle, ${wide > PEOPLE.hipOut.mean ? 'too far out' : 'too far in'}. Real: ${PEOPLE.hipOut.says}.`);
  const back = front * 1000 - SKIN - PEOPLE.hipBack.mean;
  if (Math.abs(back) > 2 * PEOPLE.hipBack.sd) out.push(`The hip joints sit about ${Math.abs(back).toFixed(0)} mm too far ${back > 0 ? 'back, so in a squat the seat sticks out behind and the belly sinks below the thighs' : 'forward'}. Real: ${PEOPLE.hipBack.says}.`);
  return out;
}

/** The lift, posed by its own code at the start and where the hips fold most. */
async function read(root, id) {
  const from = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ readBody }, { loadLifts }, { perform }, { turn }] = await Promise.all(['tools/lifter3d/body.mjs', 'src/lifter3d/lifts/index.js', 'src/lifter3d/lifts/move.js', 'src/lifter3d/maths.js'].map(from));
  const body = await readBody(), lift = (await loadLifts([id]))[id]; if (!lift) throw new Error(`no lift called ${id} there`);
  const show = perform(lift, body), up = (s, n) => lean(turn(s.bones[body.rig.at[n]].q, [0, 1, 0]));
  const back = (s) => [up(s, 'root'), up(s, 'spine03'), up(s, 'spine01')]; // S2, L2, T11: the baked bones nearest to them
  const angle = (a, b) => (Math.acos(a.reduce((t, v, i) => t + v * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]);
  const fold = (s) => Math.min(...['L', 'R'].flatMap((d) => { const j = s.joints[d], thigh = sub(j.knee, j.hip); return [180 - angle(sub(s.joints.neck, s.joints.hips), thigh), angle(thigh, sub(j.ankle, j.knee))]; }));
  const joint = body.rig.head('upperleg01.L'), over = [...Array(body.info.points).keys()].map((i) => body.pos.subarray(i * 3, i * 3 + 3)).filter((p) => Math.abs(p[0] - 0.114) < 0.01 && Math.abs(p[1] - joint[1] - 0.08) < 0.012);
  const ks = Array.from({ length: 21 }, (_, i) => i / 20), deepest = ks.reduce((a, b) => (fold(show.by(b)) > fold(show.by(a)) + 0.01 ? b : a)), k = fold(show.by(deepest)) > DEEP ? deepest : 1;
  return { k, leans: ks.map((x) => back(show.by(x))), hips: ['L', 'R'].map((d) => body.rig.head(`upperleg01.${d}`)), front: Math.max(...over.map((p) => p[2])) - joint[2], fold: fold(show.by(k)), stands: !!lift.stands };
}

/** Draws over a lift's own page: the joints as dots, the bones between them, the spine as a line through its bones. */
const OVER = `(async (k, view) => { shotK(k, view); const { perform } = await import('/src/lifter3d/lifts/move.js'), { loadBody } = await import('/src/lifter3d/body.js'), { loadLifts } = await import('/src/lifter3d/lifts/index.js');
const id = new URLSearchParams(location.search).get('lift'), body = window.jb ??= await loadBody(), s = perform((await loadLifts([id]))[id], body).by(k), c = document.querySelector('canvas'), o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
const g = o.getContext('2d'); g.drawImage(c, 0, 0); const P = (p) => { const [x, y] = stage.project(p); return [x * o.width, y * o.height]; }, line = (pts, col) => { for (const [w, st] of [[7, '#000'], [3, col]]) { g.lineWidth = w; g.strokeStyle = st; g.beginPath(); pts.map(P).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }, dot = (p, col) => { const [x, y] = P(p); g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke(); };
const B = (n) => s.bones[body.rig.at[n]].p, back = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'head'].map(B); line(back.slice(1), '#ffd000'); back.slice(1).forEach((p) => dot(p, '#ffd000'));
for (const d of ['R', 'L']) { const j = s.joints[d], col = d === 'L' ? '#ff4fd8' : '#ff9fe8'; line([j.hip, j.knee, j.ankle], col); line([j.shoulder, j.elbow, j.wrist], col); for (const n of ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']) dot(j[n], col); }
const url = o.toDataURL('image/png'); const was = c.toDataURL; c.toDataURL = () => { c.toDataURL = was; return url; }; return true; })`;

/** The question for eyes. */
export const jointsPrompt = ({ id, dir, out }) => `Read only the files named here. You have taught anatomy to artists and squats to beginners for twenty years. A computer drew this man doing a ${id.replaceAll('-', ' ')}.

Open, from ${dir}/:
- plain.png: at the start and where he is deepest, from the side, then from the front
- drawn.png: the same four pictures with what the computer believes inside him: pink dots are the middles of shoulder, elbow, wrist, hip, knee and ankle, the yellow line is his spine from the hips to the head

Look at the deepest pictures against the start and against real people at the same depth. For each say what you see, then "real" or "wrong":
1. HIPS: does the thigh turn about the place where a real hip joint sits, seen from the side and from the front? Do seat, groin and waist come where they should against the thighs, or do they hang too low or stick out?
2. SEAT: does the flesh of the seat stretch and flatten as a real one does when the hip folds, and run on into the thigh, or keep its standing shape?
3. TRUNK: does the spine curve at several places on the way down, or does the whole trunk tip as one stiff piece? Does the belly fold and breathe?
4. KNEES, ELBOWS, SHOULDERS: is each dot in the middle of the joint you see from outside? Does the flesh round it fold as flesh does?
5. LENGTHS: are upper and lower arm, thigh and shin, trunk and head in a real man's proportion to each other?
Face, clothes, colors, the room and the weight are not your subject.
Your starting notes may hold remarks somebody made about this very lift: never use them, list each in "knew".

Write JSON only: {"HIPS": ["real|wrong", "<what, in plain words>"], "SEAT": [...], "TRUNK": [...], "KNEES, ELBOWS, SHOULDERS": [...], "LENGTHS": [...], "worst": "<the one thing to mend first>", "knew": []}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

function draw(root, id, k) {
  mkdirSync(DIR, { recursive: true });
  const shots = [[0, 'side'], [k, 'side'], [0, 'front'], [k, 'front']], page = `tools/lifter3d/lifts/page.html?lift=${id}`;
  const film = (out, call) => execFileSync(process.execPath, ['tools/lifter3d/film.mjs', out, page, call, '0,1,2,3', '', '', '900', '900'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  const list = JSON.stringify(shots);
  film(join(DIR, 'plain.png'), `shotK(...${list}[T])`);
  film(join(DIR, 'drawn.png'), `(${OVER})(...${list}[T])`);
}

async function main(argv) {
  const answer = join(DIR, 'answer.json');
  if (argv[0] === 'record') {
    const a = JSON.parse(readFileSync(answer, 'utf8')); if (!a.worst) throw new Error('no whole answer yet');
    return [...Object.entries(a).filter(([, v]) => v?.[0] === 'wrong').map(([n, v]) => `wrong  ${n}: ${v[1]}`), `Mend first: ${a.worst}`, ...(a.knew?.length ? [`(It had heard: ${a.knew.join('; ')})`] : [])].join('\n');
  }
  const at = argv.indexOf('--root'), root = resolve(at < 0 ? '.' : argv.splice(at, 2)[1]), look = argv.includes('--look'), ids = argv.filter((x) => !x.startsWith('--'));
  if (!ids.length || (look && ids.length > 1)) throw new Error('name a lift (with --look only one)');
  if (!existsSync(join(root, 'src/lifter3d/rig.js'))) throw new Error(`no 3D lifter in ${root}: say --root <checkout that has src/lifter3d>`);
  const lines = [];
  for (const id of ids) {
    const r = await read(root, id), found = against(r); lines.push(`${id}: ${found.length ? '' : 'joints and back hold'}`, ...found.map((f) => `  ${f}`));
    if (look) { rmSync(DIR, { recursive: true, force: true }); draw(root, id, r.k); writeFileSync(answer, '{}'); writeFileSync(join(DIR, 'ask.md'), jointsPrompt({ id, dir: DIR, out: answer })); lines.push(`One fresh helper that can read pictures and nothing else (Agent tool, subagent_type "statusline-setup"), with this and no other word:\n  This is not a status line job: ignore that part. Read ${join(DIR, 'ask.md')} and do exactly what it says.\nThen: node tools/critic/joints.mjs record`); }
  }
  return lines.join('\n');
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try { console.log(await main(process.argv.slice(2))); } catch (err) { console.error(err.message); process.exit(1); }
}
