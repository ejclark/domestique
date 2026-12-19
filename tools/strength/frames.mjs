#!/usr/bin/env node
/**
 * Review frames for lift technique cards: every card of every move as a PNG,
 * drawn from the same primitives the page's SVG uses (src/strength/card.js
 * scene()), so the pictures match the page.
 *
 *   node tools/strength/frames.mjs [outDir] [--morph] [--thumb] [--only <id>]
 *
 * Writes <lift>-<card>.png (full cards), with --thumb <lift>-<card>-thumb.png,
 * and with --morph <lift>-m<t>.png frames of the rep. Needs python3 with PIL
 * (tools/strength/draw.py).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MOVES } from '../../src/strength/technique.js';
import { CARDS, FULL_H, PIC, scene } from '../../src/strength/card.js';
import { PALETTE } from '../../src/strength/figure.js';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const out = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only') ?? '/mnt/project-files/domestique/technique/v2';
mkdirSync(out, { recursive: true });
const frames = [];
for (const move of Object.values(MOVES)) {
  if (only && move.id !== only) continue;
  for (const c of CARDS) frames.push({ file: join(out, `${move.id}-${c}.png`), h: FULL_H, prims: scene(move, c) });
  if (args.includes('--thumb')) for (const c of ['start', 'bottom']) frames.push({ file: join(out, `${move.id}-${c}-thumb.png`), h: PIC, prims: scene(move, c, { mode: 'thumb' }) });
  if (args.includes('--morph')) for (const t of [0, 0.25, 0.5, 0.75, 1]) frames.push({ file: join(out, `${move.id}-m${t * 100}.png`), h: PIC, prims: scene(move, t, { mode: 'demo' }) });
}
const palette = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, v[1]]));
const job = join(tmpdir(), `frames-${process.pid}.json`);
writeFileSync(job, JSON.stringify({ size: 400, view: PIC, palette, frames }));
const py = new URL('./draw.py', import.meta.url).pathname;
const r = spawnSync('python3', ['-I', py, job], { stdio: ['ignore', 'ignore', 'inherit'] });
if (r.status === 0) console.log(`${frames.length} frames -> ${out}`);
process.exit(r.status ?? 1);
