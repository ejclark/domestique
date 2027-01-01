#!/usr/bin/env node
/**
 * Him in what he may wear, on one sheet, drawn by the app's own lifter (tank-sheet.html). GitHub runs it (docs/look.md):
 *   node tools/look/ask.mts run tools/lifter3d/tank-sheet.mts "{out}" ["sheet=designs" "sheet=lifts&ids=curl,row&across=8" ..]
 * Writes sheet-<n>.png for each, and rate.json with what a picture costs in the tank and bare (this machine has no graphics card: compare, don't quote).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const [out, ...asked] = process.argv.slice(2), site = await serve(), rate        = {};
try {
  for (const [n, q] of (asked.length ? asked : ['sheet=designs']).entries()) {
    const tab = await open(`${site.url}tools/lifter3d/tank-sheet.html?${q}`, 1280, 800);
    try { writeFileSync(join(out, `sheet-${n + 1}.png`), Buffer.from((await tab.run(`document.querySelector('#c').toDataURL('image/png')`)).split(',')[1], 'base64')); } finally { await tab.close(); }
  }
  for (const quality of ['phone', 'laptop']) for (const wear of ['bare', 'tank', 'bare', 'tank']) {
    const tab = await open(`${site.url}tools/lifter3d/swing.html?lift=row&words=0&quality=${quality}&outfit=${wear}`, 390, 700);
    try { ((rate[quality] ??= {})[wear] ??= []).push(await tab.run('rate(24)')); } finally { await tab.close(); }
  }
  writeFileSync(join(out, 'rate.json'), JSON.stringify(rate, null, 1)); console.log(JSON.stringify(rate));
} finally { site.close?.(); site.stop?.(); }
process.exit(0);
