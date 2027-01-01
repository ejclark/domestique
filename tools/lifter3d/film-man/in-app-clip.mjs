#!/usr/bin/env node
/**
 * A set in the running app, filmed on a phone's screen: the page as it is, its clock turned by hand, a picture every 15th of a second. The way to look at a lifter in the app
 * before he goes live. The workout runs through without a picture until the lift comes, so it takes a few minutes.
 *   node tools/look/ask.mjs run tools/lifter3d/film-man/in-app-clip.mjs --out "{out}" [--lift db-bench,curl] [--man film|drawn] [--day easy] [--sec 9]
 * Writes <lift>-<man>/0000.jpg and on, a still, and <lift>-<man>.mp4 where there is ffmpeg (GitHub's machine has none: join them at home). Says which man stood there.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { serve } from '../../e2e/run.mjs';
import { PIXEL_6 } from '../../e2e/devices.mjs';
import { open } from '../film.mjs';
import { worldSource } from '../../rehearse/world.js';

const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'clip')), lifts = opt('--lift', 'db-bench,curl').split(','), man = opt('--man', 'film'), day = opt('--day', 'easy'), sec = +opt('--sec', 9), FPS = 15;
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...x) { if (!window.noDrawing) real.apply(this, x); }; }`;
mkdirSync(out, { recursive: true });
const { width, height } = PIXEL_6.metrics, site = await serve(), p = await open(`${site.url}strength.html?lifter=3d-any&man=${man}${day && `&look=${day}`}`, width, height, {
  before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal`,
  first: async (send) => { await send('Emulation.setDeviceMetricsOverride', { ...PIXEL_6.metrics, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); },
});
const state = async () => JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`)), step = (ms) => p.run(`rehearsal.run(${ms})`), say = (w) => p.run(`rehearsal.ear.say('${w}')`);
const at = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'); return JSON.stringify({ screen: l.dataset.screen, count: l.dataset.count, there: Boolean(document.querySelector('#demo-fig canvas')) }); })()`));
const shot = async () => Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).result.data, 'base64');
let failed = 0;
try {
  for (let i = 0; i < 480; i++) { const s = await state(); if (s.why) throw new Error(s.why); if (s.man) break; await new Promise((ok) => setTimeout(ok, 250)); }
  console.log(`the ${(await state()).man} man stands there`); if ((await state()).man !== man) failed = 1;
  await p.run(`window.noDrawing = true; rehearsal.held = true; document.getElementById('start').click()`);
  const left = new Set(lifts); let since = 0;
  for (let i = 0; i < 4000 && left.size; i++) {
    const v = await at(), s = await state(), ex = s.now?.ex; if (!v.screen || s.why) break;
    if (v.screen === 'set' && v.count === 'follow' && v.there && left.has(ex)) {
      left.delete(ex); const dir = join(out, `${ex}-${man}`); mkdirSync(dir, { recursive: true }); await p.run('window.noDrawing = false');
      for (let f = 0; f < sec * FPS; f++) { await step(1000 / FPS); await p.run(`new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); }).then(() => 0)`); const pic = await shot(); writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), pic); if (f === Math.round(sec * FPS * 0.4)) writeFileSync(join(out, `${ex}-${man}.jpg`), pic); }
      await p.run('window.noDrawing = true'); try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, `${ex}-${man}.mp4`)]); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      console.log(`${ex}: ${sec} s filmed`); continue;
    }
    since = v.screen === 'rest' ? since + 1 : 0;
    if (v.screen === 'ready' || since > 60) { since = 0; await say('ready'); await step(2500); } else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await say('done'); await step(2500); } else await step(1000);
  }
  if (left.size) { failed = 1; console.log(`never came: ${[...left].join(', ')}`); }
} catch (e) { failed = 1; console.log(String(e)); } finally { await p.close(); site.close?.(); }
process.exit(failed);
