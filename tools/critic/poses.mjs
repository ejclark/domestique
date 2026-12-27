#!/usr/bin/env node
/**
 * Every pose a lift passes through, small, on sheets a stranger can read: likeness.mjs asks of them what they could be mistaken for. A lift can be fine at both ends and
 * pass through an unlucky shape halfway, or show one only from the side the camera swings to. No names on the sheets, since a name says what to see; poses.json has them.
 *
 *   node tools/look/ask.mjs run tools/critic/poses.mjs "{out}" [lift,lift..]      needs Chrome, so GitHub draws them (docs/look.md)
 *
 * One row a lift: the start, a quarter, half and the end of the way, as a set shows it, then the views the camera swings to in the rest.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MOVED } from '../../src/strength/in3d.js';

/** Lifts on one sheet, and the side of one picture in dots: what fits in the 2000 dots a reader is given. */
export const ROWS = 7, SIDE = 280;
/** What is drawn of each, as calls in swing.html. */
export const MOMENTS = ['plain(0, ROOM)', 'plain(lift.when.far * 0.25, ROOM)', 'plain(lift.when.far * 0.5, ROOM)', 'plain(lift.when.far, ROOM)', 'still(0)', 'still(1)'];

/** Which lift is in which row of which sheet. @param {string[]} ids @returns {{sheet: string, lifts: string[]}[]} */
export const sheetsOf = (ids) => Array.from({ length: Math.ceil(ids.length / ROWS) }, (_, i) => ({ sheet: `poses-${i + 1}.png`, lifts: ids.slice(i * ROWS, (i + 1) * ROWS) }));

async function draw(out, ids) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mjs'), import('../lifter3d/film.mjs')]);
  const site = await serve(), dir = mkdtempSync(join(tmpdir(), 'poses-')), todo = [...ids];
  mkdirSync(out, { recursive: true });
  const lane = async () => { for (let id = todo.shift(); id; id = todo.shift()) {
    const p = await open(`${site.url}tools/lifter3d/swing.html?lift=${id}&words=0&even&quality=laptop`, SIDE * 2, SIDE * 2);
    await p.run('window.ROOM = [0.04, 0.04, 0.05, 0.05]; true');
    for (const [i, call] of MOMENTS.entries()) { await p.run(call); writeFileSync(join(dir, `${id}-${i}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }
    await p.close(); console.log(id);
  } };
  await Promise.all([lane(), lane()]);
  const sheets = sheetsOf(ids);
  execFileSync('python3', ['-c', `import sys, json
from PIL import Image, ImageDraw
d, out, side, many, sheets = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), json.loads(sys.argv[5])
for s in sheets:
  im = Image.new('RGB', (side * many, side * len(s['lifts'])))
  for r, n in enumerate(s['lifts']):
    for c in range(many): im.paste(Image.open(f'{d}/{n}-{c}.png').convert('RGB').resize((side, side), Image.LANCZOS), (c * side, r * side))
    ImageDraw.Draw(im).text((6, r * side + 4), f'row {r + 1}', fill='white')
  im.save(f"{out}/{s['sheet']}")`, dir, out, String(SIDE), String(MOMENTS.length), JSON.stringify(sheets)]);
  writeFileSync(join(out, 'poses.json'), `${JSON.stringify(sheets, null, 1)}\n`);
  rmSync(dir, { recursive: true, force: true });
  return sheets;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [out, named] = process.argv.slice(2);
  if (!out) { console.error('usage: poses.mjs <out folder> [lift,lift..]'); process.exit(2); }
  console.log(`${(await draw(resolve(out), named?.split(',') ?? MOVED)).length} sheets in ${out}`);
  process.exit(0);
}
