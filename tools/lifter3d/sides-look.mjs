#!/usr/bin/env node
/**
 * A rep from two sides where it is taught (../../src/lift-loop.js on the how-to, ../../src/lifter3d/way-in/two-sides.js in the lesson), in a browser on GitHub: pictures at a
 * phone's, a laptop's and a television's size, and what can be measured: only one thing moves, nothing is cut off, a step that plays stops the loop, and nothing is left when the page closes.
 *   node tools/look/ask.mjs run tools/lifter3d/sides-look.mjs --out "{out}" [--only how|lesson] [--calm]   (--calm: a device that asks for less motion)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const argv = process.argv.slice(2), opt = (f, or) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), out = opt('--out', 'out'), only = opt('--only', ''), calm = argv.includes('--calm'), bad = [];
mkdirSync(out, { recursive: true });
const site = await serve(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), SIZES = { phone: [412, 780], laptop: [1512, 860], tv: [1920, 1080] };
const LESS = `{ const real = window.matchMedia.bind(window); window.matchMedia = (q) => (/prefers-reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : real(q)); }`;
const page = async (hash, size) => {
  const p = await open(`${site.url}strength.html?lifter=3d-any${hash}`, ...SIZES[size], { before: calm ? LESS : '', ready: `document.documentElement?.dataset.ready === 'strength'` }), json = (js) => p.run(`JSON.stringify(${js})`).then(JSON.parse);
  const until = async (what, most = 60) => { for (let i = 0; i < most * 5; i++) { if (await p.run(`!!(${what})`)) return true; await wait(200); } bad.push(`${hash} ${size}: never came: ${what}`); return false; };
  return { p, json, until, shot: async (name) => writeFileSync(join(out, `${name}-${size}${calm ? '-calm' : ''}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')) };
};
const CUT = `(() => { const W = innerWidth, H = innerHeight, t = document.getElementById('tech'), l = document.querySelector('lift-loop').getBoundingClientRect(); const seen = [...t.querySelectorAll('p, button, .st-tech-name, .st-tech-words, lift-loop')].filter((e) => e.getClientRects().length);
  const over = seen.filter((e) => { const b = e.getBoundingClientRect(); return b.right > W + 1 || b.left < -1 || (W > 900 && b.bottom > H + 1); }).map((e) => e.className || e.id || e.textContent.slice(0, 30));
  const words = seen.filter((e) => e.matches('.st-tech-words, .st-tech-name')), on = words.flatMap((a, i) => words.slice(i + 1).filter((b) => { const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()]; return Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3; }).map((b) => a.textContent.slice(0, 20) + ' / ' + b.textContent.slice(0, 20)));
  return { over, on, loop: [l.width, l.height, l.top].map(Math.round), playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, state: document.querySelector('lift-loop').dataset.state }; })()`;
try {
  if (only !== 'lesson') await Promise.all(Object.keys(SIZES).flatMap((size) => ['split-squat', 'row'].map(async (lift) => {
    const { p, json, until, shot } = await page(`#how-${lift}`, size); if (!calm) await until(`document.querySelector('lift-loop video')?.currentTime > 0.9`); else await wait(1500);
    const v = await json(CUT); await shot(`how-${lift}-front`); console.log(lift, size, JSON.stringify(v));
    if (v.over.length || v.on.length || Math.abs(v.loop[0] - v.loop[1]) > 1 || v.playing !== (calm ? 0 : 1)) bad.push(`${lift} ${size}: ${JSON.stringify(v)}`);
    if (!calm) {
      await until(`document.querySelector('lift-loop video').currentTime > 5.9`); await shot(`how-${lift}-side`);
      await p.run(`document.querySelector('#tech-cards button').click()`); await wait(300); const step = await json(CUT); if (step.playing || step.state !== 'still') bad.push(`${lift} ${size}: a step plays and the loop goes on: ${JSON.stringify(step)}`);
      await p.run(`document.querySelector('#tech-cards button[aria-pressed="true"]')?.click()`); if (await until(`[...document.querySelectorAll('video')].some((x) => !x.paused)`, 5)) { await p.run(`document.getElementById('tech-close').click()`); await wait(400); if (await p.run(`document.querySelectorAll('lift-loop').length`)) bad.push(`${lift} ${size}: closed, and the loop is still there`); }
    }
    await p.close();
  })));
  if (only !== 'how') await Promise.all(['phone', 'laptop'].map(async (size) => {
    const { p, until, shot } = await page('#position-split-squat', size), fig = `document.getElementById('position-fig').dataset`;
    await until(`${fig}.state === 'on'`, 90); await p.run(`document.getElementById('position-part').click()`); await until(`${fig}.at?.endsWith('freeze.held')`); await shot('lesson-held');
    if (await until(`${fig}.view === 'From the front' && ${fig}.seen === 'true'`)) for (const n of [1, 2, 3, 4]) { await shot(`lesson-front-${n}`); await wait(700); }
    if (await until(`${fig}.view === 'From the side' && ${fig}.seen === 'true'`)) for (const n of [1, 2, 3]) { await wait(900); await shot(`lesson-side-${n}`); }
    await p.close();
  }));
} finally { site.close(); }
console.log(bad.length ? `WRONG:\n${bad.join('\n')}` : 'all as it should be'); process.exit(bad.length ? 1 : 0);
