#!/usr/bin/env node
/**
 * A lift's teaching as one picture: its two to four stills side by side with
 * the guideline under each, the way someone meets them while setting up.
 *
 *   node tools/strength/stills.mjs <outDir> [lift-id ...] [--bare]
 *
 * --bare leaves the guidelines off (for a reader who gets the words apart).
 * No ids: every lift taught. Writes <lift>.png. Needs python3 with PIL.
 */
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { moveFor } from '../../src/strength/technique.js';
import { scene, isSetup, wrap, PIC } from '../../src/strength/card.js';
import { PALETTE } from '../../src/strength/figure.js';
import { LIFTS, teachingFor } from '../../src/strength/teaching/index.js';

const args = process.argv.slice(2);
const bare = args.includes('--bare');
const [out, ...ids] = args.filter((a) => !a.startsWith('--'));
if (!out) throw new Error('usage: stills.mjs <outDir> [lift-id ...] [--bare]');
mkdirSync(out, { recursive: true });
const BAND = 40;

/** A still without its card's title. Set-up pictures keep what is drawn over the body (thumb), the rep's lose their notes (demo). */
function still(move, picture) {
  const prims = scene(move, picture, { mode: isSetup(picture) ? 'thumb' : 'demo' });
  return prims.filter((p) => !(p.at?.[1] < 24 && p.at[0] < 40 && ['circle', 'text'].includes(p.k)));
}

const frames = [];
const sheets = [];
for (const id of ids.length ? ids : Object.keys(LIFTS)) {
  const t = teachingFor(id);
  const move = moveFor(id);
  const files = t.stills.map((s, i) => {
    const lines = wrap(s.say, 20);
    const words = bare ? [] : lines.map((l, n) => ({ k: 'text', at: [PIC / 2, PIC + 16 + n * 17], s: l, size: 15, c: 'text', anchor: 'middle', weight: 800 }));
    const file = join(tmpdir(), `still-${process.pid}-${id}-${i}.png`);
    frames.push({ file, h: PIC + (bare ? 0 : BAND), prims: [...still(move, s.picture), ...words] });
    return file;
  });
  sheets.push({ file: join(out, `${id}.png`), files });
}
const palette = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, v[1]]));
const job = join(tmpdir(), `stills-${process.pid}.json`);
writeFileSync(job, JSON.stringify({ size: 300, view: PIC, palette, frames, sheets }));
const draw = spawnSync('python3', ['-I', new URL('./draw.py', import.meta.url).pathname, job], { stdio: ['ignore', 'ignore', 'inherit'] });
const JOIN = `
import json, sys
from PIL import Image
for s in json.load(open(sys.argv[1]))['sheets']:
    ims = [Image.open(f) for f in s['files']]
    w = sum(i.width for i in ims)
    sheet = Image.new('RGB', (w, ims[0].height))
    x = 0
    for i in ims:
        sheet.paste(i, (x, 0)); x += i.width
    sheet.save(s['file'])
`;
const joined = draw.status === 0 ? spawnSync('python3', ['-I', '-c', JOIN, job], { stdio: ['ignore', 'ignore', 'inherit'] }) : draw;
for (const f of [job, ...frames.map((x) => x.file)]) rmSync(f, { force: true });
if (joined.status === 0) console.log(`${sheets.length} lifts -> ${out}`);
process.exit(joined.status ?? 1);
