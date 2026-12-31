#!/usr/bin/env node
/**
 * A lift's how-to page as someone sees it, in a browser on GitHub: pictures of it at a phone's, a laptop's and a television's size, and what can be measured:
 * one film goes round by itself, the whole page is on the screen, every picture came, and each small picture can become the big one.
 *   node tools/look/ask.mjs run tools/lifter3d/how-look.mjs db-bench,rdl --out "{out}" [--on phone,laptop,tv] [--bare] [--calm] [--film] [--whole]
 * No ids: every lift. --calm: a device that asks for less motion; --film: only the first lift's page as it moves, each of its pictures in turn, 12 pictures a second (film/*.jpg); --whole: only a picture of the page from top to bottom (an older one, with --camera --ref).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { MOVES } from '../../src/strength/technique.js';

const argv = process.argv.slice(2), opt = (f, or) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), has = (f) => argv.includes(f), out = opt('--out', 'out'), ids = /^[a-z]/.test(argv[0] ?? '') ? argv[0].split(',') : Object.keys(MOVES), bad = [], FPS = 12;
const SIZES = { phone: [412, 780], small: [360, 640], side: [780, 360], laptop: [1512, 860], tv: [1920, 1080] }, on = opt('--on', 'phone,laptop').split(','), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const LESS = `{ const real = window.matchMedia.bind(window); window.matchMedia = (q) => (/prefers-reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : real(q)); }`;
const before = `${has('--calm') ? LESS : ''}${has('--bare') ? `;localStorage.setItem('domestique:strength:v2', '{"top":"bare"}');` : ''}`;
const SEEN = `(() => { const t = document.getElementById('tech'), all = [...t.querySelectorAll('h1, p, span, button, figure, img, video, lift-loop')].filter((e) => e.getClientRects().length && e.getAttribute('aria-hidden') !== 'true'), box = (e) => e.getBoundingClientRect(), pic = document.querySelector('.st-show-pic > *');
  return { over: all.filter((e) => { const b = box(e); return b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1 || b.top < -1; }).map((e) => e.className || e.textContent.slice(0, 30)), scrolls: document.documentElement.scrollHeight > innerHeight + 1, broken: [...t.querySelectorAll('img')].filter((i) => !(i.complete && i.naturalWidth)).map((i) => i.src),
    clipped: all.filter((e) => e.matches('p, span') && e.scrollHeight > e.clientHeight + 3 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent), playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, big: pic && [box(pic).width, box(pic).height].map(Math.round), words: t.innerText.split(/\\s+/).length }; })()`;
mkdirSync(out, { recursive: true });
const site = await serve(), jobs = on.flatMap((size) => ids.map((id, i) => ({ size, id, first: !i })));
async function look({ size, id, first }) {
  const [w, h] = SIZES[size], p = await open(`${site.url}strength.html#how-${id}`, w, h, { before, ready: `document.documentElement?.dataset.ready === 'strength'` }), json = (js) => p.run(`JSON.stringify(${js})`).then(JSON.parse), name = `${id}-${size}`;
  const shot = async (as, type = 'png') => writeFileSync(join(out, `${as}.${type}`), Buffer.from((await p.send('Page.captureScreenshot', { format: type, ...(type === 'jpeg' && { quality: 92 }) })).result.data, 'base64')), sees = (height) => p.send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: w < 900 ? 2.625 : 1, mobile: false });
  try {
    if (has('--whole')) { await sees(await p.run('document.documentElement.scrollHeight')); await p.run(`document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; })`); await wait(1500); await shot(`${name}-whole`); console.log(name, await p.run('document.documentElement.scrollHeight'), 'high,', await p.run(`document.getElementById('tech').innerText.split(/\\s+/).length`), 'words'); return; }
    await sees(h); const moves = has('--calm') ? 0 : 1; let v; for (let i = 0; i < 60; i++) { v = await json(SEEN); if (v.playing === moves && !v.broken.length) break; await wait(200); }
    await shot(name); console.log(name, JSON.stringify(v)); if (v.over.length || v.scrolls || v.broken.length || v.clipped.length || v.playing !== moves) bad.push(`${name}: ${JSON.stringify(v)}`);
    if (first && has('--film')) {
      let f = 0; const keep = () => shot(`film/${String(f++).padStart(4, '0')}`, 'jpeg'), L = `document.querySelector('lift-loop')`; mkdirSync(join(out, 'film'), { recursive: true });
      const goes = async (rounds) => { // picture by picture, not as fast as this machine happens to be
        for (let i = 0; i < 60 && !(await p.run(`${L}?.film?.duration > 0`)); i++) await wait(200);
        await p.run(`(() => { ${L}.ticks = null; ${L}.film.pause(); })()`); const n = Math.round((await p.run(`${L}.film.duration`)) * FPS);
        for (let i = 0; i < rounds * n; i++) { if (i && i % n === 0) await p.run(`${L}.dispatchEvent(new Event('round'))`); await p.run(`new Promise((ok) => { const v = ${L}.film; v.addEventListener('seeked', () => requestAnimationFrame(() => requestAnimationFrame(() => ok(1))), { once: true }); v.currentTime = ${((i % n) + 0.5) / FPS}; })`); await keep(); }
      };
      await goes(2);
      for (const kind of ['in', 'wrong']) if (await p.run(`(() => { const b = document.querySelector('.st-show-small[data-kind="${kind}"]'); b?.click(); return Boolean(b); })()`)) { await wait(500); if (await p.run(`Boolean(${L})`)) await goes(1); else for (let i = 0; i < 2.5 * FPS; i++) await keep(); }
      return;
    }
    for (const kind of await json(`[...document.querySelectorAll('.st-show-small')].map((b) => b.dataset.kind)`)) {
      await p.run(`document.querySelector('.st-show-small[data-kind="${kind}"]').click()`); await wait(1200); v = await json(SEEN); await shot(`${name}-${kind}`); if (v.over.length || v.scrolls || v.broken.length || (await p.run(`document.querySelector('.st-show-big').dataset.kind`)) !== kind) bad.push(`${name} ${kind}: ${JSON.stringify(v)}`);
    }
  } catch (e) { bad.push(`${name}: ${e?.message ?? e}`); } finally { await p.close(); }
}
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await look(jobs.shift()); })); site.close?.();
console.log(bad.length ? `WRONG:\n${bad.join('\n')}` : 'all as it should be'); process.exit(bad.length ? 1 : 0);
