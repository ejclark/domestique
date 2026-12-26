#!/usr/bin/env node
/** By hand first: everything two versions say, show and offer, saved as they are met (doors.mjs, and each version's own walk). */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { findChrome, serve } from '../e2e/run.mjs';
import { doors } from './doors.mjs';
import { states } from '../critic/states.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const run = promisify(execFile);

export async function gather(root, out, { chrome = findChrome(), pictures = false } = {}) {
  mkdirSync(out, { recursive: true });
  const log = (l) => console.error(`${out}: ${l}`);
  const site = await serve(root);
  const t0 = Date.now();
  const got = { trouble: [] };
  try { got.doors = await doors({ url: site.url, chrome, log }); } catch (e) { got.trouble.push(`doors: ${e.message}`); }
  site.close();
  log(`doors ${Math.round((Date.now() - t0) / 1000)} s`);
  const own = existsSync(join(root, 'tools/critic/walk.mjs')) ? root : ROOT; // each version keeps its own walk working
  got.walks = await Promise.all([['phone', []], ['laptop', ['--laptop']]].map(async ([name, more]) => {
    const dir = join(out, `walk-${name}`);
    try { await run(process.execPath, [join(own, 'tools/critic/walk.mjs'), '--root', root, '--out', dir, ...more], { maxBuffer: 1 << 26, env: { ...process.env, CHROME: chrome } }); } catch (e) { got.trouble.push(`walk ${name}: ${String(e.stderr || e.message).slice(-300)}`); }
    const file = join(dir, 'walk.jsonl');
    return { name, rows: existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map((l) => { const { sizes, code, look, now, ...r } = JSON.parse(l); return r; }) : [] };
  }));
  log(`walks ${Math.round((Date.now() - t0) / 1000)} s`);
  if (pictures) { try { const s = await states({ root, out: join(out, 'states'), sizes: ['phone', 'laptop'], chrome }); got.trouble.push(...s.trouble); got.states = JSON.parse(readFileSync(join(out, 'states/states.json'), 'utf8')).rows.map(({ sizes, ...r }) => r); } catch (e) { got.trouble.push(`states: ${e.message}`); } log(`states ${Math.round((Date.now() - t0) / 1000)} s`); }
  writeFileSync(join(out, 'met.json'), JSON.stringify(got));
  return got;
}

const a = process.argv.slice(2);
const opt = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : undefined);
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const got = await gather(resolve(opt('--root')), resolve(opt('--out')), { pictures: a.includes('--pictures') });
  console.log(JSON.stringify({ trouble: got.trouble, doors: got.doors?.map((d) => [d.who, d.places.length, d.shut.length]) }));
  process.exit(0);
}
