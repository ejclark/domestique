#!/usr/bin/env node
/**
 * A rep from close by on its how-to (src/lifter3d/close/), in a browser on GitHub: the page on a laptop and a phone, the film as it goes over its own end, and that the start screen fetches none of it.
 *   node tools/look/ask.mjs run tools/lifter3d/close-look.mjs --out "{out}"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const out = process.argv[process.argv.indexOf('--out') + 1], site = await serve(), rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); }), wrong = []; mkdirSync(out, { recursive: true });
const must = (what, ok, saw = '') => { console.log(ok ? 'ok   ' : 'WRONG', what, saw); if (!ok) wrong.push(what); };
const ready = `document.documentElement?.dataset.ready === 'strength'`, L = `document.querySelector('lift-loop')`;
const shot = async (p, name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
const asked = `JSON.stringify(performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /lifter3d\\/close\\/.*\\.(mp4|webp)/.test(n)))`;
try {
  const start = await open(`${site.url}strength.html`, 412, 915, { ready }); await rest(4000); must('the start screen fetches none of it', (await start.run(asked)) === '[]', await start.run(asked)); await start.close();
  for (const [name, w, h] of [['laptop', 1512, 860], ['phone', 412, 915], ['tv', 1920, 1080]]) {
    const p = await open(`${site.url}strength.html#how-curl`, w, h, { ready }); for (let i = 0; i < 80 && !(await p.run(`Boolean(${L}?.film && !${L}.film.paused && ${L}.film.currentTime > 0.2)`)); i++) await rest(250);
    must(`${name}: it plays by itself`, await p.run(`Boolean(${L}?.film && !${L}.film.paused)`)); await rest(900); await shot(p, name);
    must(`${name}: nothing runs over`, await p.run(`document.documentElement.scrollWidth <= innerWidth + 1`), await p.run(`JSON.stringify([...document.querySelectorAll('#tech-cards .st-tech-words')].filter((e) => { const c = e.closest('.st-tech-card').getBoundingClientRect(), r = e.getBoundingClientRect(); return r.bottom > c.bottom + 2 || (innerWidth > 900 && r.bottom > innerHeight); }).map((e) => e.textContent.slice(0, 40)))`));
    if (name === 'laptop') {
      const seen = JSON.parse(await p.run(`new Promise((ok) => { const v = ${L}.film, all = [], end = performance.now() + 12000, next = (now, m) => { all.push([Math.round(now), +m.mediaTime.toFixed(3)]); now < end ? v.requestVideoFrameCallback(next) : ok(JSON.stringify(all)); }; v.requestVideoFrameCallback(next); })`));
      const gaps = seen.slice(1).map(([at, t], i) => ({ ms: at - seen[i][0], over: t < seen[i][1] })), over = gaps.filter((g) => g.over).map((g) => g.ms), mid = gaps.filter((g) => !g.over).map((g) => g.ms).sort((a, b) => a - b);
      must('over its end at least twice, without a stop', over.length >= 2 && Math.max(...over) < 150, `${over} ms; elsewhere ${mid[mid.length >> 1]} ms, at most ${mid.at(-1)}`);
      for (let i = 0; i < 16; i++) { await p.run(`(() => { const v = ${L}.film; v.pause(); v.currentTime = (${L}.is_.sec + ${(i - 8) / 8}) % ${L}.is_.sec; return new Promise((ok) => v.addEventListener('seeked', ok, { once: true })).then(() => 1); })()`); await rest(60); await shot(p, `join-${String(i).padStart(2, '0')}`); }
    }
    await p.run(`document.querySelector('.st-tech-close summary').click()`); await rest(200); await shot(p, `${name}-credits`); await p.close();
  }
} finally { site.close(); }
if (wrong.length) { console.error(`${wrong.length} wrong: ${wrong.join('; ')}`); process.exit(1); } process.exit(0);
