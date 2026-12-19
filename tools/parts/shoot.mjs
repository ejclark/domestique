#!/usr/bin/env node
/**
 * Phone screenshots of the parts gallery (parts.html), for showing the
 * owner variants side by side and for blind riders who judge pieces from
 * pictures. Serves this checkout and runs headless Chrome once per shot.
 *
 *   node tools/parts/shoot.mjs <out-dir> name:query[:height[:width]] ...
 *   e.g. node tools/parts/shoot.mjs /tmp/parts power-night:only=gauge.power&theme=night:1500
 *
 * Width defaults to a phone's 412 CSS px (wider shows variants side by
 * side), at DPR 2; height defaults to 1600 px. The
 * page is shot from the top, so pass one piece (only=) per shot. Without
 * Chrome it prints "skipped" and exits 0, like npm run e2e.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { findChrome, serve } from '../e2e/run.mjs';

const run = promisify(execFile);

/**
 * One shot spec from "name:query[:height[:width]]".
 * @param {string} arg @returns {{name: string, query: string, height: number, width: number}}
 */
export function parseShot(arg) {
  const [name, query = '', h, w] = arg.split(':');
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`bad shot name: ${name}`);
  return { name, query, height: Number(h) || 1600, width: Number(w) || 412 };
}

async function main([out, ...args]) {
  const chrome = findChrome();
  if (!chrome) return console.log('skipped: no Chrome found (set CHROME=/path/to/chrome)');
  if (!out || !args.length) throw new Error('usage: shoot.mjs <out-dir> name:query[:height[:width]] ...');
  mkdirSync(resolve(out), { recursive: true });
  const site = await serve();
  try {
    for (const shot of args.map(parseShot)) {
      const profile = mkdtempSync(join(tmpdir(), 'parts-shot-'));
      const file = resolve(out, `${shot.name}.png`);
      await run(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, '--force-device-scale-factor=2', `--window-size=${shot.width},${shot.height}`, '--virtual-time-budget=4000', `--screenshot=${file}`, `${site.url}parts.html?${shot.query}`], { timeout: 60000 });
      rmSync(profile, { recursive: true, force: true });
      console.log(file);
    }
  } finally {
    site.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
