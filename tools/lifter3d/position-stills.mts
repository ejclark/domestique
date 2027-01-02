#!/usr/bin/env node
/**
 * The stills of "Practice the position": him at the end of every step, for a page without 3D (src/strength/position-pics.ts). As how.mts, in two halves:
 *   node tools/lifter3d/position-stills.mts --out <dir>    draws them, on GitHub's machine: node tools/look/ask.mts run tools/lifter3d/position-stills.mts --out "{out}"
 *   node tools/lifter3d/position-stills.mts --from <dir>   here: src/lifter3d/way-in/stills/*.webp, bare/ and index.ts
 *   node tools/lifter3d/position-stills.mts --check        names those that show something he no longer does (a test asks the same)
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readBody } from './body.mts';
import { whom, worn } from './stills.mts';
import { LESSONS } from '../../src/strength/position.ts';
import { stepFile } from '../../src/strength/position-pics.ts';
import { WAYS } from '../../src/lifter3d/way-in/scene.ts';
import { lessonOf } from '../../src/lifter3d/way-in/lesson.ts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { LIGHT, LIGHTS } from '../../src/lifter3d/light-line.ts';
import { outfit as dress, TOPS } from '../../src/lifter3d/outfits.ts';

const DIR = fileURLToPath(new URL('../../src/lifter3d/way-in/stills/', import.meta.url)), INDEX = fileURLToPath(new URL('way-in-stills.ts', import.meta.url)), SIZE = 860, dirOf = (outfit) => (outfit === 'tank' ? DIR : join(DIR, outfit)), OUTFITS = Object.keys(TOPS);
/** Every picture there has to be: { file: { lift, part, bells } }. */
const ALL: Record<string, { lift: string, part: string, bells: boolean }> = Object.fromEntries(Object.entries(LESSONS).flatMap(([lift, l]) => l.rounds.flatMap((r, round) => l.steps(r).map(({ part }, step) => [stepFile({ lift, round, step }), { lift, part, bells: r.bells }]))));

/** What each one shows, as a short name: another name, another picture. To the half centimeter. */
async function shows() {
  const body = await readBody(), lifts = await loadLifts(Object.keys(LESSONS)), ways = Object.fromEntries(Object.keys(LESSONS).map((id) => [id, WAYS[id].make(body, lifts[id])])), near = (k, v) => (typeof v === 'number' ? Math.round(v * 200) / 200 + 0 : v);
  return Object.fromEntries(Object.entries(ALL).map(([file, { lift, part, bells }]) => {
    const l = lessonOf(ways[lift], part), m = l.at(l.sec, { empty: !bells });
    return [file, createHash('sha256').update(JSON.stringify([m.solved.joints, bells && m.bells, m.solid, LIGHT, LIGHTS[lift], SIZE, OUTFITS.map((o) => [dress(o), ...worn(o)])], near)).digest('hex').slice(0, 12)];
  }));
}
/** Those that are missing or show something else by now. */
export async function stale() { const then = existsSync(INDEX) ? (await import(pathToFileURL(INDEX).href)).SHOWS : {}, now = await shows(); return Object.keys(ALL).filter((f) => then[f] !== now[f] || OUTFITS.some((o) => !existsSync(join(dirOf(o), `${f}.webp`)))); }

async function shoot(out) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mts'), import('./film.mts')]), site = await serve();
  try { await Promise.all(OUTFITS.map(async (outfit) => { for (const lift of Object.keys(LESSONS)) {
    mkdirSync(join(out, outfit), { recursive: true }); const p = await open(`${site.url}tools/lifter3d/position-still.html?lift=${lift}&outfit=${outfit}${whom()}`, SIZE * 2, SIZE * 2);
    try { for (const [file, a] of Object.entries(ALL)) if (a.lift === lift) { await p.run(`still('${a.part}', ${a.bells})`); writeFileSync(join(out, outfit, `${file}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); console.log(outfit, file); } } finally { await p.close(); }
  } })); } finally { site.close?.(); }
}
async function keep(from) {
  for (const o of OUTFITS) { mkdirSync(dirOf(o), { recursive: true }); for (const f of Object.keys(ALL)) execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').resize((${SIZE}, ${SIZE}), Image.LANCZOS).save(sys.argv[2], quality=76, method=6)`, join(from, o, `${f}.png`), join(dirOf(o), `${f}.webp`)]); }
  writeFileSync(INDEX, `/** Written by tools/lifter3d/position-stills.mts: what each still was made of. */\nexport const SHOWS = ${JSON.stringify(await shows(), null, 1)};\n`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), of = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
  if (of('--out')) await shoot(of('--out')); else if (of('--from')) await keep(of('--from'));
  else { const old = await stale(); console.log(old.length ? `out of date: ${old.join(', ')}` : 'every still shows its step'); process.exitCode = old.length ? 1 : 0; }
}
