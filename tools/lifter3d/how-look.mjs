#!/usr/bin/env node
/**
 * The how-to page of a lift as someone sees it, in a browser on GitHub: the whole of it on a phone, and on a laptop as it fits the window, with what can be measured:
 * every picture came, no drawing stands beside him, nothing is cut off, and a tap on a step of the rep plays that one and nothing else.
 *   node tools/look/ask.mjs run tools/lifter3d/how-look.mjs db-squat,rdl --out "{out}" [--phone]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const argv = process.argv.slice(2), out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'out', ids = (argv.find((a) => /^[a-z]/.test(a) && a !== out) ?? 'db-squat').split(','), bad = []; mkdirSync(out, { recursive: true });
const site = await serve(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), SIZES = argv.includes('--phone') ? { phone: [412, 780] } : { phone: [412, 780], laptop: [1512, 860] };
const SEEN = `(() => { const t = document.getElementById('tech'), W = innerWidth, H = innerHeight, all = [...t.querySelectorAll('p, button, .st-tech-name, .st-tech-words, .st-how')].filter((e) => e.getClientRects().length), pics = [...t.querySelectorAll('.st-how')];
  return { cut: all.filter((e) => { const b = e.getBoundingClientRect(); return b.right > W + 1 || b.left < -1 || (W > 900 && b.bottom > H + 1); }).map((e) => e.className || e.textContent.slice(0, 30)), pics: pics.length, broken: pics.filter((i) => !(i.complete && i.naturalWidth)).map((i) => i.src), drawn: t.querySelectorAll('.st-tech-cards svg').length, bare: t.querySelectorAll('.st-tech-told').length, playing: [...t.querySelectorAll('video')].filter((v) => !v.paused).length }; })()`;
try {
  for (const [size, [w, h]] of Object.entries(SIZES)) await Promise.all([0, 1].map(async (lane) => { for (const id of ids.filter((_, i) => i % 2 === lane)) {
    const p = await open(`${site.url}strength.html#how-${id}`, w, h, { ready: `document.documentElement?.dataset.ready === 'strength'` }), json = (js) => p.run(`JSON.stringify(${js})`).then(JSON.parse);
    try {
      await p.run(`document.querySelectorAll('.st-how').forEach((i) => { i.loading = 'eager'; })`); for (let i = 0; i < 50 && (await json(SEEN)).broken.length; i++) await wait(200);
      const whole = size === 'phone' ? await p.run('document.documentElement.scrollHeight') : h, v = await json(SEEN); await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: whole, deviceScaleFactor: size === 'phone' ? 2 : 1, mobile: false }); await wait(300);
      writeFileSync(join(out, `${id}-${size}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); console.log(id, size, JSON.stringify(v));
      if (v.cut.length || v.broken.length || v.drawn || v.playing || !v.pics) bad.push(`${id} ${size}: ${JSON.stringify(v)}`);
      if (await p.run(`Boolean(document.querySelector('#tech-cards button'))`)) { await p.run(`document.querySelector('#tech-cards button').click()`); let on = 0; for (let i = 0; i < 40 && on !== 1; i++) { await wait(250); on = (await json(SEEN)).playing; } if (on !== 1) bad.push(`${id} ${size}: tapped, and ${on} films play`); else writeFileSync(join(out, `${id}-${size}-plays.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }
    } finally { await p.close(); }
  } }));
} finally { site.close?.(); }
console.log(bad.length ? `WRONG:\n${bad.join('\n')}` : 'all as it should be'); process.exit(bad.length ? 1 : 0);
