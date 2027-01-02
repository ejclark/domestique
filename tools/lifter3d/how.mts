#!/usr/bin/env node
/**
 * The pictures of the how-to pages: every step of a lift on the 3D lifter, and its rep as a short film. One command redoes them all when he changes:
 *   node tools/lifter3d/how.mts [ids] --out <dir> [--films | --stills] [--outfit <name>]   the pictures, on GitHub's machine: node tools/look/ask.mts run tools/lifter3d/how.mts db-squat,rdl --out "{out}"
 *   node tools/lifter3d/how.mts [ids] --from <dir> [--outfit bare]       here, out of the pictures in <dir>: src/lifter3d/how/*.webp, *.mp4 and index.ts
 *   node tools/lifter3d/how.mts --boxes                                  measures again where he stands in the pictures there are (keep does it for the ones it makes)
 *   node tools/lifter3d/how.mts --check                                  names the lifts whose pictures no longer show what he does (a test asks the same)
 * What each step shows: how/scenes.ts. No ids: the ones that are out of date; --all: every lift there is.
 * There is a set for each thing he can have on top (outfits.ts TOPS), and a phone only fetches the one that was chosen: the tank's lie in how/, the bare ones in how/bare/.
 * A lift in PAIRS (how/pair.ts) is filmed twice, right and with its one mistake, in step, into <dir>/<lift> and <dir>/<lift>-wrong (and <lift>-right, where the two are seen from another side than the lift: PAIRS seat): --from joins the two in one film, <lift>-pair, with its lines in <lift>-pair.json.
 * --pairs: his good rep is as it was, so of a lift whose pair is seen from another side only the pair is filmed, and the film of its rep stays.
 * The two lifts whose round from two sides has chalk on it (loops.mts DRAWN) have no film of their rep alone. The others keep theirs: the first lifting screen plays it.
 * --man film: the film man before the app shows him (who.ts). --side 480: smaller films, for a quick look.
 * --outfit takes any other name in outfits.ts too, for a look only.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readBody } from './body.mts';
import { PAIRS, pairOf } from './how/pair.ts';
import { momentsOf, shownOf, viewOf } from './how/scenes.ts';
import { SPOTS, PLAIN } from '../../src/lifter3d/spots.ts';
import { moveFor } from '../../src/strength/technique.ts';
import { outfit as dress, TOPS } from '../../src/lifter3d/outfits.ts';
import { MOVED } from '../../src/strength/in3d.ts';
import { DRAWN } from './loops.mts';
import { SMALL, worn } from './stills.mts';

const DIR = fileURLToPath(new URL('../../src/lifter3d/how/', import.meta.url)), INDEX = join(DIR, 'index.ts'), dirOf = (outfit) => (outfit === 'tank' ? DIR : join(DIR, outfit));
/** Side of a picture and of a film, dots; how hard a picture is squeezed; pictures a second. */
export const SIZE = 640, FILM = 1080, QUALITY = 76, FPS = 30;
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8' });

/** What a lift's page shows and where from, as one short name: another name, other pictures. To the half centimetre, as stills.mts has it. */
export async function namesOf(ids = MOVED, outfit = 'tank') {
  const body = await readBody(), near = (v) => Math.round(v * 200) / 200 + 0, out: Loose = {};
  for (const id of ids) {
    const all = await momentsOf(id, body), points = (s) => [...Object.values(s.joints), ...Object.values(s.hinge)].flatMap((j) => (Array.isArray(j) ? j : Object.values(j).flat())).filter(Number.isFinite).map(near);
    const each = Object.entries(all).map(([card, m]) => [card, m.empty ? null : points(m.solved), viewOf(m, (SPOTS[id] ?? PLAIN).main), m.bench, m.gear.map((g) => g.kind), (m.stands ?? []).length]);
    out[id] = createHash('sha256').update(JSON.stringify([each, moveFor(id).tempo, SMALL[id] ?? null, SIZE, FILM, dress(outfit), ...worn(outfit)])).digest('hex').slice(0, 12);
  }
  return out;
}
const made = async () => (existsSync(INDEX) ? (await import(`${pathToFileURL(INDEX).href}?${Date.now()}`)).HOW : {});
/** The lifts that have pictures which show something else by now, or lack one. */
export async function stale(outfit = 'tank') { const then = await made(), ids = Object.keys(then), now = await namesOf(ids, outfit), has = (f) => existsSync(join(dirOf(outfit), f)); return ids.filter((id) => now[id] !== then[id].shows[outfit] || Object.values(then[id].steps).some((f) => !has(`${f}.webp`)) || (then[id].film && !has(`${id}.mp4`)) || (then[id].pair && !['mp4', 'webp'].every((e) => has(`${id}-pair.${e}`)))); }

async function shoot(ids, out, { films = true, stills = true, pairs = false, outfit, side = FILM, man }) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mts'), import('./film.mts')]), site = await serve(), todo = ids.flatMap((id) => [...(stills ? [[id, false]] : []), ...(films ? [...(pairs && PAIRS[id]?.seat ? [] : [[id, true]]), ...(PAIRS[id] ? [[id, true, 'wrong'], ...(PAIRS[id].seat ? [[id, true, 'right']] : [])] : [])] : [])]);
  mkdirSync(out, { recursive: true });
  const lane = async () => { for (let job = todo.shift(); job; job = todo.shift()) {
    const [id, film, half = null] = job, to = half ? `${id}-${half}` : id, big = film ? side : SIZE * 2, t = Date.now(), p = await open(`${site.url}tools/lifter3d/how.html?lift=${id}&quality=${film ? 'film' : 'laptop'}${SMALL[id] ? `&lb=${SMALL[id]}&bells=fixed` : ''}&outfit=${outfit}${man ? `&man=${man}` : ''}`, big, big);
    const save = async (file, how) => writeFileSync(join(out, file), Buffer.from((await p.send('Page.captureScreenshot', how)).result.data, 'base64'));
    try {
      if (film) { const n = Math.round((await p.run('secs')) * FPS); mkdirSync(join(out, to), { recursive: true }); for (let i = 0; i < n; i++) { await p.run(`rep(${i / FPS}, ${half === 'wrong'}, ${Boolean(half)})`); await save(`${to}/${String(i).padStart(4, '0')}.jpg`, { format: 'jpeg', quality: 93 }); } } else for (const card of JSON.parse(await p.run('JSON.stringify(cards)'))) { await p.run(`picture('${card}')`); await save(`${id}-${card}.png`, { format: 'png' }); }
    } finally { await p.close(); }
    console.log(`${to}${film ? ' film' : ''}: ${Math.round((Date.now() - t) / 1000)} s`);
  } };
  try { await Promise.all([lane(), lane()]); } finally { site.close?.(); }
}
/**
 * Where he and his weights are in all of a lift's pictures together: the middle across and down, how wide and how high, shares of the picture. One box a lift, so he has one size
 * from step to step where a page looks at him closer (how-pics.css). Out of the pictures themselves: the room behind him is dark, and he, his gear and his white soles are not.
 */
const ACROSS = { 'db-bench': [0.1, 0.9], 'seated-ohp': [0.23, 0.79], triceps: [0.22, 0.73], 'leg-extension': [0.26, 0.97], 'incline-curl': [0.15, 0.82] }; // by eye: what he sits on may go out of the picture, he and what he holds may not
function boxOf(id, dir, files) {
  let [l, t, r, b] = run('python3', '-c', `import sys\nfrom PIL import Image\nu=[1,1,0,0]\nfor f in sys.argv[1:]:\n    i=Image.open(f).convert('RGB').resize((160,160),Image.BOX); p=i.load()\n    on=[(x,y) for y in range(1,160) for x in range(160) if max(p[x,y])>95]\n    u=[min([u[0]]+[x/160 for x,_ in on]),min([u[1]]+[y/160 for _,y in on]),max([u[2]]+[(x+1)/160 for x,_ in on]),max([u[3]]+[(y+1)/160 for _,y in on])]\nprint(*u)`, ...files.map((f) => join(dir, `${f}.webp`))).trim().split(' ').map(Number); if (ACROSS[id]) [l, r] = ACROSS[id];
  const [x0, y0, x1, y1] = [Math.max(0, l - 0.03), Math.max(0, t - 0.045), Math.min(1, r + 0.03), Math.min(1, b + 0.03)], two = (v) => Math.round(v * 1000) / 1000; // over his head a little more: his hair is dark
  return [two((x0 + x1) / 2), two((y0 + y1) / 2), two(x1 - x0), two(y1 - y0)];
}
/** The right rep's pictures and the wrong one's, side by side in one film from the far end round to it again, and its first picture as the still. */
function twice(right, wrong, start, to) {
  const all = readdirSync(right).filter((f) => f.endsWith('.jpg')).sort(), from = Math.round(start * FPS);
  const list = (dir) => { const round = mkdtempSync(join(tmpdir(), 'round-')); [...all.slice(from), ...all.slice(0, from)].forEach((n, i) => symlinkSync(resolve(dir, n), join(round, `${String(i + 1).padStart(4, '0')}.jpg`))); return ['-framerate', `${FPS}`, '-i', join(round, '%04d.jpg')]; };
  const both = ['-v', 'error', '-y', ...list(right), ...list(wrong), '-filter_complex', `[0]scale=${FILM}:-1[a];[1]scale=${FILM}:-1[b];[a][b]hstack`];
  run('ffmpeg', ...both, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '28', '-x264-params', 'aq-mode=3:aq-strength=1.1:deblock=1,1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}.mp4`);
  run('ffmpeg', '-v', 'error', '-y', '-i', `${to}.mp4`, '-frames:v', '1', '-vf', 'scale=iw/2:-1', `${to}.png`); run('python3', '-c', `import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=${QUALITY}, method=6)`, `${to}.png`, `${to}.webp`); rmSync(`${to}.png`);
}
/** Made small, the rep's pictures put into a film, and written down what each lift shows now. */
async function keep(ids, from, outfit) {
  const DIR = dirOf(outfit), body = await readBody(), all = await made(), now = await namesOf(ids, outfit); mkdirSync(DIR, { recursive: true });
  for (const id of ids) {
    const steps = await shownOf(id, body), pngs = readdirSync(from).filter((f) => f.endsWith('.png') && f.startsWith(`${id}-`)), mine = new Set(Object.values(steps)), frames = join(from, id);
    for (const f of pngs.map((x) => x.slice(0, -4)).filter((x) => mine.has(x))) run('python3', '-c', `import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').resize((${SIZE}, ${SIZE}), Image.LANCZOS).save(sys.argv[2], quality=${QUALITY}, method=6)`, join(from, `${f}.png`), join(DIR, `${f}.webp`));
    const has = (dir) => existsSync(dir) && readdirSync(dir).length > 0, film = has(frames) || has(`${frames}-wrong`), alone = has(frames) && !DRAWN.includes(id); if (alone) run('ffmpeg', '-v', 'error', '-y', '-framerate', `${FPS}`, '-i', join(frames, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27', '-x264-params', 'aq-mode=3:aq-strength=1.1:deblock=1,1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(DIR, `${id}.mp4`));
    const wrong = `${frames}-wrong`, right = PAIRS[id]?.seat ? `${frames}-right` : frames, { start, sec, box, check, ...lines } = PAIRS[id] ? await pairOf(id, body) : {}; if (film && box && !(existsSync(wrong) && existsSync(right))) throw new Error(`${id}: his rep was filmed, the pair was not (${wrong}, ${right}): its lines would be newer than its film`); if (film && box) twice(right, wrong, start, join(DIR, `${id}-pair`));
    if (box) writeFileSync(join(dirOf('tank'), `${id}-pair.json`), `${JSON.stringify({ sec, ...lines })}\n`); const pair = box && existsSync(join(DIR, `${id}-pair.mp4`)) && { box, says: PAIRS[id].says };
    const missing = [...mine].filter((f) => !existsSync(join(DIR, `${f}.webp`))); if (missing.length) throw new Error(`${id}: no picture of ${missing.join(', ')}`);
    all[id] = { steps, film: alone || existsSync(join(DIR, `${id}.mp4`)), ...(pair && { pair }), box: boxOf(id, dirOf('tank'), [...mine]), shows: { ...all[id]?.shows, [outfit]: now[id] } };
  }
  const kept = Object.fromEntries(MOVED.filter((id) => all[id]).map((id) => [id, all[id]])), names = new Set(Object.entries(kept).flatMap(([id, l]) => [...Object.values(l.steps), ...(l.pair ? [`${id}-pair`] : [])])); for (const f of readdirSync(DIR)) if (f.endsWith('.webp') && !names.has(f.slice(0, -5))) rmSync(join(DIR, f)); // a step nobody shows any more
  write(kept);
}
function write(kept) {
  writeFileSync(INDEX, `/** Written by tools/lifter3d/how.mts: the picture each step of a how-to page shows, whether its rep has a film, where he is in them (box), and what they were made of. */\nexport const HOW = ${JSON.stringify(kept, null, 1)};\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), folder = (flag) => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : null), man = folder('--man'), out = folder('--out'), from = folder('--from'), side = +(folder('--side') ?? FILM), outfit = folder('--outfit') ?? 'tank', named = args.find((a) => !a.startsWith('--'))?.split(',');
  if (args.includes('--check')) { const old = (await Promise.all(Object.keys(TOPS).map(async (o) => (await stale(o)).map((id) => `${id} (${o})`)))).flat(); console.log(old.length ? `out of date: ${old.join(', ')}` : 'every how-to picture shows what he does'); process.exit(old.length ? 1 : 0); }
  if (args.includes('--boxes')) { const all = await made(); for (const [id, l] of Object.entries<{ steps: Record<string, string>, box: number[] }>(all)) l.box = boxOf(id, DIR, [...new Set(Object.values(l.steps))]); write(all); process.exit(0); }
  const ids = named ?? (args.includes('--all') ? MOVED : await stale(outfit));
  if (out) await shoot(ids, out, { films: !args.includes('--stills'), stills: !args.includes('--films'), pairs: args.includes('--pairs'), outfit, side, man }); else if (from) await keep(ids, from, outfit);
  console.log(`${ids.length} lifts`); process.exit(0);
}
