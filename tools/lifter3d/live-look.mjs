#!/usr/bin/env node
/**
 * How near does the live lifter come to the prepared film still? Draws one moment of a lift from the still's own camera, once for each row of
 * live-look.json: today's look, each change by itself, and all of them. Pictures only; fresh viewers judge, never the builder. GitHub runs it:
 *   node tools/look/ask.mjs run tools/lifter3d/live-look.mjs "{out}" [--only today,all] [--times 5] [--rows '{"warm":{"look":{}}}']   --rows: other rows than the file's, to try one without a commit
 * times.json: the middle time of a drawing on a machine with no graphics card. It compares rows; it says nothing about a laptop or phone.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), [out] = a, only = opt('--only')?.split(','), times = Number(opt('--times', 0));
const { views, rows: kept } = JSON.parse(readFileSync(new URL('./live-look.json', import.meta.url), 'utf8')), rows = opt('--rows') ? JSON.parse(opt('--rows')) : kept; mkdirSync(out, { recursive: true });
const site = await serve(), said = [];
try {
  for (const [name, { shots = Object.keys(views), look }] of Object.entries(rows)) {
    if (only && !only.includes(name)) continue;
    const tab = await open(`${site.url}tools/lifter3d/live-look.html`, 400, 300); // a page each: nothing of the last look stays
    try {
      for (const v of shots) {
        const got = await tab.run(`shot(${JSON.stringify({ ...views[v], look, times })})`);
        got.pictures.forEach((p, i) => writeFileSync(join(out, `${v}-${i}-${name}.png`), Buffer.from(p.split(',')[1], 'base64')));
        said.push({ name, view: v, ms: got.ms && Math.round(got.ms) }); console.log(name, v, got.ms ?? '');
      }
    } catch (e) { said.push({ name, wrong: e.message }); console.error(name, e.message); process.exitCode = 1; } finally { await tab.close(); }
  }
} finally { writeFileSync(join(out, 'times.json'), `${JSON.stringify(said, null, 1)}\n`); site.close(); }
