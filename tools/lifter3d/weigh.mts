#!/usr/bin/env node
/**
 * What the 3D lifter costs to run and to download: node tools/lifter3d/weigh.mts [--json]
 * Follows the page's own imports, so the download is what a browser really fetches, zipped as the site sends it. The working-out
 * time (where every joint is) is real on this machine; a phone is stood in for by slowing the processor 4 times. Drawing time means
 * nothing for a real device when there is no graphics card here: it is printed, and called what it is.
 */
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { served } from '../ts/js.mts';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const NEEDS = ['stage.ts', 'body.ts', 'swing.ts', 'spots.ts', 'marks.ts', 'hold.ts', 'body/body.bin', 'body/body.json', 'body/tank.bin', 'lifts/index.ts', 'lifts/move.ts', 'lifts/gear.ts', 'lifts/goblet-squat.ts'];
/** What showing one lift downloads, in KB as sent: { all, three, body, ours, files, heaviest }. */
export function weigh(needs = NEEDS) {
  const seen = new Map(), follow = (file) => { if (seen.has(file) || !existsSync(file)) return; const raw = readFileSync(file); seen.set(file, gzipSync(served(file), { level: 9 }).length / 1024); if (/\.[jt]s$/.test(file)) for (const m of raw.toString().matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) follow(resolve(dirname(file), m[1])); };
  needs.forEach((p) => follow(resolve(root, 'src/lifter3d', p))); const kb = (f) => [...seen].filter(([p]) => f(p)).reduce((t, [, n]) => t + n, 0), all = kb(() => true), three = kb((p) => p.endsWith('vendor/three.js')), body = kb((p) => p.includes('/lifter3d/body/'));
  return { all, three, body, ours: all - three - body, files: seen.size, heaviest: [...seen].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([p, n]) => `${p.replace(`${root}/`, '')} ${Math.round(n)}`) };
}
if (process.argv[1]?.endsWith('weigh.mts')) {
  const site = await serve(), out = { downloadKB: Object.fromEntries(Object.entries(weigh()).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])) };
  for (const [name, quality, w, h, slow] of [['laptop', 'laptop', 1280, 720, 1], ['phone', 'phone', 412, 732, 4]] as const) {
    const tab = await open(`${site.url}tools/lifter3d/swing.html?lift=goblet-squat&before=0&quality=${quality}`, w, h);
    try { if (slow > 1) await tab.send('Emulation.setCPUThrottlingRate', { rate: slow }); out[name] = { size: `${w}x${h}`, slowed: slow, ...Object.fromEntries(Object.entries<number>(JSON.parse(await tab.run('JSON.stringify(rate(16))'))).map(([k, v]) => [k, +v.toFixed(1)])), gpu: await tab.run("(()=>{const g=stage.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()") }; } finally { await tab.close(); }
  }
  site.close(); console.log(JSON.stringify(out, null, process.argv.includes('--json') ? 0 : 1));
}
