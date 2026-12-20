#!/usr/bin/env node
/**
 * Review frames for lift technique cards: every card of every move as a PNG,
 * drawn from the same primitives the page's SVG uses (src/strength/card.js
 * scene()), so the pictures match the page.
 *
 *   node tools/strength/frames.mjs [outDir] [--gear] [--morph] [--thumb] [--getin] [--only <id>] [--move <file.mjs>] [--start "Start: 25 lb each hand"]
 *
 * --move draws a move file that isn't registered yet (its default export,
 * or an array of moves), e.g. to try an engine option before a lift uses it.
 * --start draws a lifter's starting weight on the Set up card and the rep frames.
 * --gear draws the "Your gear" cards instead (src/strength/gear.js): gear-<n>-<id>.png (badge first, so they list in order),
 * by default into /mnt/project-files/domestique/technique/gear.
 * Writes <lift>-<card>.png (full cards), with --thumb <lift>-<card>-thumb.png,
 * with --morph <lift>-m<t>.png frames of the rep, and with --getin
 * <lift>-in<NNN>.png frames of the way-in loop (getin.js; NNN = the loop
 * point x 100, every quarter step from step 1 to Start). Needs python3 with PIL
 * (tools/strength/draw.py).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MOVES } from '../../src/strength/technique.js';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { cardsOf, farCard, fullH, FULL_H, PIC, scene } from '../../src/strength/card.js';
import { PALETTE } from '../../src/strength/figure.js';
import { GEAR, gearScene, gearStem } from '../../src/strength/gear.js';
import { wayIn, wayScene } from '../../src/strength/getin.js';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const start = args.includes('--start') ? args[args.indexOf('--start') + 1] : null;
const extra = args.includes('--move') ? [(await import(pathToFileURL(resolve(args[args.indexOf('--move') + 1])).href)).default].flat() : [];
const out = args.find((a, i) => !a.startsWith('--') && !['--only', '--move', '--start'].includes(args[i - 1])) ?? (args.includes('--gear') ? '/mnt/project-files/domestique/technique/gear' : '/mnt/project-files/domestique/technique/v4');
mkdirSync(out, { recursive: true });
const frames = [];
if (args.includes('--gear')) for (const g of GEAR) if (!only || g.id === only) frames.push({ file: join(out, `${gearStem(g)}.png`), h: FULL_H, prims: gearScene(g) });
for (const move of args.includes('--gear') ? [] : extra.length ? extra : Object.values(MOVES)) {
  if (only && move.id !== only) continue;
  for (const c of cardsOf(move)) frames.push({ file: join(out, `${move.id}-${c}.png`), h: fullH(move), prims: scene(move, c, { start }) });
  if (args.includes('--thumb')) for (const c of ['start', farCard(move)]) frames.push({ file: join(out, `${move.id}-${c}-thumb.png`), h: PIC, prims: scene(move, c, { mode: 'thumb' }) });
  const keys = args.includes('--getin') ? wayIn(move) : null;
  if (keys) for (let q = 0; q <= (keys.length - 1) * 4; q++) frames.push({ file: join(out, `${move.id}-in${String(q * 25).padStart(3, '0')}.png`), h: PIC, prims: wayScene(move, q / 4, { start }) });
  if (args.includes('--morph')) for (const t of [0, 0.25, 0.5, 0.75, 1]) frames.push({ file: join(out, `${move.id}-m${t * 100}.png`), h: PIC, prims: scene(move, t, { mode: 'demo', start }) });
}
const palette = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, v[1]]));
const job = join(tmpdir(), `frames-${process.pid}.json`);
writeFileSync(job, JSON.stringify({ size: 400, view: PIC, palette, frames }));
const py = new URL('./draw.py', import.meta.url).pathname;
const r = spawnSync('python3', ['-I', py, job], { stdio: ['ignore', 'ignore', 'inherit'] });
if (r.status === 0) console.log(`${frames.length} frames -> ${out}`);
process.exit(r.status ?? 1);
