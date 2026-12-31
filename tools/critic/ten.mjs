#!/usr/bin/env node
/**
 * Is a walk of an unchanged page the same every time? (walk.mjs, steady.js) If not, GitHub takes the page for changed and asks for a paid reader.
 *
 *   node tools/critic/ten.mjs --out <dir> [--page ride.html] [--times 10]     exit 1 when two walks differ; diff the texts it leaves to see where
 *
 * Needs a browser: node tools/look/ask.mjs run tools/critic/ten.mjs --out "{out}" --page ride.html
 */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hold, standsOn } from './critic.mjs';
import { load } from './gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const page = opt('--page', 'strength.html'), out = opt('--out', mkdtempSync(join(tmpdir(), 'ten-')));
mkdirSync(out, { recursive: true });
const short = (t) => createHash('sha256').update(t).digest('hex').slice(0, 8);
const seen = new Map();
for (let n = 1; n <= Number(opt('--times', 10)); n += 1) {
  const from = Date.now(), w = await hold({ root: ROOT, ledger: ROOT, page, dir: mkdtempSync(join(tmpdir(), 'one-')) });
  const words = short(w.text), key = `words ${words}, looks ${w.sig.looks.slice(0, 8)}`, of = standsOn(load(ROOT).rows, page, [w], w.kept);
  if (!seen.has(key)) writeFileSync(join(out, `${page.replace('.html', '')}-${words}-${w.sig.looks.slice(0, 4)}.txt`), w.text);
  seen.set(key, (seen.get(key) ?? 0) + 1);
  console.log(`${n}: ${key}, ${of ? `as it was at ${of.id}` : 'like no reading so far'}, ${Math.round((Date.now() - from) / 1000)} s`);
}
console.log(seen.size === 1 ? `✓ ${page}: every walk the same` : `✗ ${page}: ${seen.size} different walks`);
process.exit(seen.size === 1 ? 0 : 1);
