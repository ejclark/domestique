#!/usr/bin/env node
/**
 * "Is he one man in one skin?" for any lift, measured on the drawn picture (skin-page.js says how). It opens a browser, so in a cloud job GitHub runs it:
 *   node tools/look/ask.mjs run tools/lifter3d/skin.mjs "{out}/skin.json" [lift,lift|--all] --ref <sha> --to <dir>
 */
import { writeFileSync } from 'node:fs';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { SPOTS } from '../../src/lifter3d/spots.js';

const [out, which = 'curl,db-bench,row'] = process.argv.slice(2), ids = which === '--all' ? Object.keys(SPOTS) : which.split(',');
const site = await serve(), tab = await open(`${site.url}tools/lifter3d/swing.html?lift=curl&words=0`, 480, 480), lifts = [];
try {
  for (let i = 0; i < ids.length; i += 6) lifts.push(...JSON.parse(await tab.run(`import('/tools/lifter3d/skin-page.js').then((m) => m.skins(${JSON.stringify(ids.slice(i, i + 6))})).then(JSON.stringify)`)).lifts);
  const wrong = JSON.parse(await tab.run(`import('/tools/lifter3d/skin-page.js').then((m) => JSON.stringify(m.wrong(${JSON.stringify(lifts)})))`));
  writeFileSync(out, JSON.stringify({ wrong, lifts }, null, 1));
  console.log(wrong.length ? wrong.join('\n') : `one skin in ${lifts.length} lifts`);
  process.exitCode = 0; // it measures; the browser check is what refuses
} finally { await tab.close(); site.close(); }
