#!/usr/bin/env node
/**
 * A rep from two sides in the lesson (../../src/lifter3d/way-in/two-sides.ts), in a browser on GitHub, at a phone's and a laptop's size. The how-to page has how-look.mts.
 *   node tools/look/ask.mts run tools/lifter3d/sides-look.mts --out "{out}" [--calm] [--bare]   (--calm: a device that asks for less motion; --bare: he was chosen bare)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';

const argv = process.argv.slice(2), opt = (f, or) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), out = opt('--out', 'out'), calm = argv.includes('--calm'), bad = [];
mkdirSync(out, { recursive: true });
const site = await serve(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), SIZES: Record<string, [w: number, h: number]> = { phone: [412, 780], laptop: [1512, 860] };
const LESS = `{ const real = window.matchMedia.bind(window); window.matchMedia = (q) => (/prefers-reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : real(q)); }`;
const page = async (hash: string, size: string) => {
  const p = await open(`${site.url}strength.html?lifter=3d-any${hash}`, ...SIZES[size], { before: `${calm ? LESS : ''}${argv.includes('--bare') ? `;localStorage.setItem('domestique:strength:v2', '{"top":"bare"}');` : ''}`, ready: `document.documentElement?.dataset.ready === 'strength'` }), json = (js) => p.run(`JSON.stringify(${js})`).then(JSON.parse);
  const until = async (what, most = 60) => { for (let i = 0; i < most * 5; i++) { if (await p.run(`!!(${what})`)) return true; await wait(200); } bad.push(`${hash} ${size}: never came: ${what}`); return false; };
  return { p, json, until, shot: async (name) => writeFileSync(join(out, `${name}-${size}${calm ? '-calm' : ''}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')) };
};
try {
  await Promise.all(['phone', 'laptop'].map(async (size) => {
    const { p, until, shot } = await page('#position-split-squat', size), fig = `document.getElementById('position-fig').dataset`;
    await until(`${fig}.state === 'on'`, 90); await p.run(`document.getElementById('position-part').click()`); await until(`${fig}.at?.endsWith('freeze.held')`); await shot('lesson-held');
    if (await until(`${fig}.view === 'From the front' && ${fig}.seen === 'true'`, 240)) for (const n of [1, 2, 3, 4]) { await shot(`lesson-front-${n}`); await wait(700); }
    if (await until(`${fig}.view === 'From the side' && ${fig}.seen === 'true'`, 240)) for (const n of [1, 2, 3]) { await wait(900); await shot(`lesson-side-${n}`); }
    await p.close();
  }));
} finally { site.close(); }
console.log(bad.length ? `WRONG:\n${bad.join('\n')}` : 'all as it should be'); process.exit(bad.length ? 1 : 0);
