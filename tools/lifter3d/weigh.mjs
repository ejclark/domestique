#!/usr/bin/env node
/**
 * What the 3D lifter costs to run and to download: node tools/lifter3d/weigh.mjs [--json]
 * Follows the page's own imports, so the download is what a browser really fetches, zipped as the site sends it. The working-out
 * time (where every joint is) is real on this machine; a phone is stood in for by slowing the processor 4 times. Drawing time means
 * nothing for a real device when there is no graphics card here: it is printed, and called what it is.
 */
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), seen = new Map();
/** Every file a module pulls in, with its size as sent. */
export function weigh(file) {
  if (seen.has(file) || !existsSync(file)) return; const raw = readFileSync(file); seen.set(file, gzipSync(raw, { level: 9 }).length); if (!file.endsWith('.js')) return;
  for (const m of raw.toString().matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) weigh(resolve(dirname(file), m[1]));
}
if (process.argv[1]?.endsWith('weigh.mjs')) {
  const at = (p) => resolve(root, 'src/lifter3d', p); ['stage.js', 'body.js', 'swing.js', 'spots.js', 'marks.js', 'hold.js', 'body/body.bin', 'body/body.json', 'lifts/index.js', 'lifts/move.js', 'lifts/gear.js', 'lifts/goblet-squat.js'].forEach((p) => weigh(at(p)));
  const kb = (f) => [...seen].filter(([p]) => f(p)).reduce((a, [, n]) => a + n, 0) / 1024, size = { all: kb(() => true), three: kb((p) => p.endsWith('vendor/three.js')), body: kb((p) => p.includes('/body/')) }; size.ours = size.all - size.three - size.body;
  const site = await serve(), out = { downloadKB: Object.fromEntries(Object.entries(size).map(([k, v]) => [k, Math.round(v)])), files: seen.size };
  for (const [name, quality, w, h, slow] of [['laptop', 'laptop', 1280, 720, 1], ['phone', 'phone', 412, 732, 4]]) {
    const tab = await open(`${site.url}tools/lifter3d/swing.html?lift=goblet-squat&before=0&quality=${quality}`, w, h);
    try { if (slow > 1) await tab.send('Emulation.setCPUThrottlingRate', { rate: slow }); out[name] = { size: `${w}x${h}`, slowed: slow, ...Object.fromEntries(Object.entries(JSON.parse(await tab.run('JSON.stringify(rate(16))'))).map(([k, v]) => [k, +v.toFixed(1)])), gpu: await tab.run("(()=>{const g=stage.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()") }; } finally { await tab.close(); }
  }
  site.close(); console.log(JSON.stringify(out, null, process.argv.includes('--json') ? 0 : 1));
}
