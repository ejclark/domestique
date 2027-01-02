#!/usr/bin/env node
/**
 * "Is he one man in one skin?" for any lift, measured on the drawn picture (skin-page.js says how). It opens a browser, so in a cloud job GitHub runs it:
 *   node tools/look/ask.mjs run tools/lifter3d/skin.mjs "{out}/skin.json" [lift,lift|--all] [lift,lift] --ref <sha> --to <dir>
 * The second list is only drawn for his usual skin, which the first is held to: half a check beside its other half.
 */
import { writeFileSync } from 'node:fs';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { SPOTS } from '../../src/lifter3d/spots.js';

const [out, which = 'curl,db-bench,row', others] = process.argv.slice(2), ids = which === '--all' ? Object.keys(SPOTS) : which.split(',');
const began = Date.now(), site = await serve(), tab = await open(`${site.url}tools/lifter3d/swing.html?lift=curl&words=0`, 480, 480), lifts = [], beside = [];
try {
  for (let i = 0; i < ids.length; i += 6) lifts.push(...JSON.parse(await tab.run(`import('/tools/lifter3d/skin-page.js').then((m) => m.skins(${JSON.stringify(ids.slice(i, i + 6))})).then(JSON.stringify)`)).lifts);
  if (others) beside.push(...JSON.parse(await tab.run(`import('/tools/lifter3d/skin-page.js').then((m) => m.skins([], ${JSON.stringify(others.split(','))})).then(JSON.stringify)`)).beside);
  const wrong = JSON.parse(await tab.run(`import('/tools/lifter3d/skin-page.js').then((m) => JSON.stringify(m.wrong(${JSON.stringify(lifts)}, ${JSON.stringify(beside)})))`));
  writeFileSync(out, JSON.stringify({ wrong, lifts, beside }, null, 1));
  console.log(wrong.length ? wrong.join('\n') : `one skin in ${lifts.length} lifts, ${Math.round((Date.now() - began) / 1000)} s`);
  process.exitCode = 0; // it measures; the browser check is what refuses
} finally { await tab.close(); site.close(); }
