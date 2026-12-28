#!/usr/bin/env node
/**
 * The 3D lifter as still pictures, for the pages where nothing moves: the lift cards on the start page and the body page
 * (src/strength/stills.js puts them there). One a lift, from the very angle a set shows it: `far`, the other end of the rep.
 * No number on the weights: the page says his own beside the picture.
 *   node tools/lifter3d/stills.mjs [lift,lift..]     draws the ones whose pose or angle has changed (all of them: --all), about 4 s a lift; needs Chrome and Pillow
 *   ... --out <folder>     only the big pictures, for a browser on GitHub (docs/look.md); then here: ... --from <folder>     makes them small and writes them down
 *   ... --stance '{"front":0.092}'  the split squat as it would stand, before that is written down (a pose and its picture go up in one commit)
 *   node tools/lifter3d/stills.mjs --check           names the ones that no longer show what he does; nothing is drawn (a test asks the same)
 * Writes src/lifter3d/stills/<lift>-<which>.webp, the same with twice the dots in stills/big/, and stills.json: what each lift looked like when it was drawn.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readBody } from './body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { dialCup } from '../../src/lifter3d/dial-cup.js';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { MOVED } from '../../src/strength/in3d.js';

const DIR = fileURLToPath(new URL('../../src/lifter3d/stills/', import.meta.url)), LIST = join(DIR, 'stills.json');
/** Side of a picture, dots, and how hard it is squeezed (0..100). */
const SIZE = 480, QUALITY = 78;
/** The same picture with all its dots, for where it stands large on a laptop or a TV (stills.js nearPic). */
const BIG = join(DIR, 'big'), BIG_QUALITY = 72;
/** The weight he holds in a picture where the lift's usual one would look odd: pounds, and a pair with no dial. */
export const SMALL = { triceps: 8, 'lateral-raise': 5, 'rear-delt-fly': 5, kickback: 5, 'lean-lateral-raise': 5 };

export const KINDS = ['far'];

/** What he does and where it is seen from, as one short name a lift: another name, another picture. To the half centimetre, so rounding never asks for new ones. */
export async function names(ids = MOVED) {
  const body = await readBody(), lifts = await loadLifts(ids), out = {};
  for (const id of ids) {
    const lift = dialCup(onLegPiece(lifts[id])), show = perform(lift, body), near = (v) => Math.round(v * 200) / 200 + 0;
    const at = [0, 0.5, 1].map((k) => Object.values(show.by(k).joints).flatMap((j) => (Array.isArray(j) ? j : Object.values(j).flat())).filter(Number.isFinite).map(near));
    out[id] = createHash('sha256').update(JSON.stringify([at, SPOTS[id]?.main, lift.bench ?? null, lift.gear?.map((g) => g.kind) ?? [], SMALL[id] ?? null, SIZE])).digest('hex').slice(0, 12);
  }
  return out;
}
export const drawn = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {});
/** The lifts whose pictures are missing or show something he no longer does. */
export async function stale() { const now = await names(), then = drawn(); return MOVED.filter((id) => now[id] !== then[id] || KINDS.some((k) => [DIR, BIG].some((d) => !existsSync(join(d, `${id}-${k}.webp`))))); }

/** The big pictures, from the browser. */
async function shoot(ids, dir, stance) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mjs'), import('./film.mjs')]);
  const site = await serve(), todo = [...ids], big = SIZE * 2; // drawn twice as big, then made small: smooth edges
  mkdirSync(dir, { recursive: true });
  const lane = async () => { for (let id = todo.shift(); id; id = todo.shift()) {
    const p = await open(`${site.url}tools/lifter3d/swing.html?lift=${id}&words=0&even&quality=laptop${SMALL[id] ? `&lb=${SMALL[id]}&bells=fixed` : ''}`, big, big);
    if (stance) await p.run(`import('/src/lifter3d/lifts/split-squat.js').then((m) => { Object.assign(m.STANCE, ${stance}); return true; })`);
    await p.run(`import('/tools/lifter3d/still-page.js').then((m) => { m.ready(); return true; })`);
    for (const k of KINDS) { await p.run(`stillOf('${k}')`); writeFileSync(join(dir, `${id}-${k}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }
    await p.close(); console.log(id);
  } };
  await Promise.all([lane(), lane()]);
}

/** Made small, and written down as what each lift looks like now. */
async function small(ids, dir) {
  mkdirSync(DIR, { recursive: true });
  execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nfor n in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').resize((${SIZE}, ${SIZE}), Image.LANCZOS).save(f'{sys.argv[2]}/{n}.webp', quality=${QUALITY}, method=6)`, dir, DIR, ...ids.flatMap((id) => KINDS.map((k) => `${id}-${k}`))]);
  mkdirSync(BIG, { recursive: true });
  execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nfor n in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').save(f'{sys.argv[2]}/{n}.webp', quality=${BIG_QUALITY}, method=6)`, dir, BIG, ...ids.flatMap((id) => KINDS.map((k) => `${id}-${k}`))]);
  const now = await names(), kept = { ...drawn(), ...Object.fromEntries(ids.map((id) => [id, now[id]])) };
  writeFileSync(LIST, `${JSON.stringify(Object.fromEntries(MOVED.filter((id) => kept[id]).map((id) => [id, kept[id]])), null, 1)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), folder = (flag) => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : null), out = folder('--out'), from = folder('--from'), stance = folder('--stance'), named = args.find((a) => !a.startsWith('--'))?.split(',');
  const old = await stale();
  if (args.includes('--check')) { console.log(old.length ? `out of date: ${old.join(', ')}` : 'every still shows what he does'); process.exit(old.length ? 1 : 0); }
  const ids = named ?? (args.includes('--all') ? MOVED : old); if (out && ids.length) await shoot(ids, out, stance);
  else if (from && ids.length) await small(ids, from);
  else if (ids.length) { const dir = mkdtempSync(join(tmpdir(), 'stills-')); await shoot(ids, dir); await small(ids, dir); rmSync(dir, { recursive: true, force: true }); }
  console.log(`${ids.length} lifts drawn`); process.exit(0);
}
