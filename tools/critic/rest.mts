#!/usr/bin/env node
/**
 * Every rest of a workout from end to end, photographed by how much of it is left: does the bar say what the clock says, is each step lit while he does it, and does
 * the light end on the joint? (docs/critics.md; src/strength/rest-wire.ts.) The clock is turned by hand, so a slow machine makes the same pictures.
 *
 * --tap taps those lines of the list, one after the other, once the first of --left is there (0 to 2 a step, 3 what to avoid), with a picture 1.5, 3.5 and 5.5 s after each.
 * --warm begins with the two minutes before a workout: its question, then each of its moves. --moves 2 takes the first two gentle moves of the rests instead of the rests themselves, 0.8, 4.5, 8, 11 and
 * 18 s into each, and stops after them (src/strength/between.ts; --moves 0: the warm-up alone).
 * --full: every set of the day, as from the third week on.
 * --time also draws the light 120 times over, with the picture waited for each time, and says how long one takes: he must never see it stutter.
 *
 *   node tools/critic/rest.mts --out <dir> [--root <checkout>] [--size tv|laptop|1512x860] [--left 80,46,40] [--rests 0,3,5] [--day l4a] [--tap 1,3] [--warm] [--moves 2] [--full] [--flat] [--time] [--css "rules to try"]
 *
 * Leaves <lift>-<which rest>-<seconds left>.jpg, and rests.json: for each picture the clock, what is lit, where the light ends and the words on the screen.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mts';
import { deviceOf } from '../look/shots.mts';
import { hands, open } from './states.mts';
import { laptop } from './walk.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), out = resolve(opt('--out', 'out')), list = (f, d) => opt(f, d).split(',').map(Number);
const left = list('--left', '80,46,43,41,38,35,32,30,27,24,20,15,10,3'), moves = a.includes('--moves') ? Number(opt('--moves', 1)) : null, only = moves !== null ? [] : a.includes('--rests') ? list('--rests', '') : null, taps = a.includes('--tap') ? list('--tap', '') : [];
mkdirSync(out, { recursive: true });

/** Page code: what a rest shows now. */
const NOW = `(() => { const l = document.getElementById('live').dataset, t = (id) => document.getElementById(id).textContent.trim(), c = /^(\\d+):(\\d\\d)$/.exec(t('clock'));
  return { screen: l.screen, held: l.held, wired: l.wired, busy: l.busy, clock: t('clock'), left: c ? +c[1] * 60 + +c[2] : null, next: document.querySelector('.st-next-name')?.textContent ?? '', bar: document.getElementById('rest-line').getAttribute('style'), lit: document.querySelector('#steps li[data-on="true"]')?.textContent ?? '', steps: [...document.querySelectorAll('#steps li')].map((e) => e.textContent), foot: t('foot'), kept: t('set-was') }; })()`;

const site = await laptop(resolve(opt('--root', ROOT)), { practice: false });
const chrome = join(mkdtempSync(join(tmpdir(), 'rest-')), 'chrome'); // no graphics card here: the processor draws him, as in clip.mts
writeFileSync(chrome, `#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --disable-gpu ] || a+=("$x"); done\nexec "${findChrome()}" --enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist "\${a[@]}"\n`, { mode: 0o755 });
const browser = await launch(chrome);
const cdp = await Cdp.open(browser.ws), rows = [], times = [], taken = [];
try {
  const p = await open(cdp, site.url, { device: deviceOf(opt('--size', 'tv')), warmUp: a.includes('--warm'), now: Date.UTC(2027, 0, 4, 15), saved: /^[ul]4/.test(opt('--day', '')) ? { 'domestique:strength:v2': { days: 4, planAt: 1, gearSeen: true, ease: !a.includes('--full') } } : {}, path: `strength.html?look=${opt('--day', 'easy')}&lifter=${a.includes('--flat') ? 'flat' : '3d-any'}` });
  // only the pictures that are kept are really drawn: in between everything runs but the graphics card
  await p.evaluate(`(() => { const g = WebGL2RenderingContext.prototype; window.drawIt = false; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'clear']) { const real = g[n]; g[n] = function (...o) { if (window.drawIt) real.apply(this, o); }; } })()`);
  const h: ReturnType<typeof hands> & { want?: number[], name?: string, tapped?: number, taken?: string } = hands(p, true), snap = async (name) => { await p.evaluate('window.drawIt = true, rehearsal.run(60).then(() => { window.drawIt = false; })'); await p.evaluate('looker.loaded()'); writeFileSync(join(out, `${name}.jpg`), Buffer.from((await p.shot({ format: 'jpeg', quality: 82 })).data, 'base64')); rows.push({ name, ...await p.evaluate(NOW) }); };
  /** One light, whole, as in the middle of a step; ms each on this machine, whose processor draws everything. */
  const time = async (name) => {
    await p.evaluate(`Promise.all(['rest-wire', 'in3d'].map((f) => import('/src/strength/' + f + '.js'))).then(([w, s]) => { const c = document.getElementById('wire'); window.timed = { wire: w.restWire(c), light: s.lightNow(), c }; })`);
    const once = (n) => p.evaluate(`(() => { const { wire, light, c } = window.timed; for (let i = 0; i < ${n}; i += 1) { wire.draw({ moment: { step: 1, u: 2.6, whole: 6, there: 1 }, tec: 0.4, now: 0.5, light }); c.getContext('2d').getImageData(0, 0, 1, 1); } })()`);
    await once(20); const from = performance.now(); await once(120); times.push({ name, ms: Math.round(((performance.now() - from) / 120) * 100) / 100 });
  };
  if (opt('--css')) await p.evaluate(`document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(opt('--css', ''))} }))`);
  await h.tap('start'); await h.run(3);
  if (a.includes('--warm')) {
    const asks = (what) => h.until(`${what}.test(document.getElementById('exercise').textContent + document.getElementById('ask-box').textContent)`, 20);
    await h.run(7); await h.say('no'); if (!await asks('/warm-up first/')) throw new Error('the warm-up was not offered'); await h.run(4); await snap('warm-ask'); await h.say('go');
    for (const [at, sec] of [[3, 2], [12, 9], [22, 10], [43, 21], [50, 7], [83, 33]]) { await h.run(sec); await snap(`warm-${at}`); }
    await h.until(`document.getElementById('live').dataset.screen !== 'warm'`, 60); await h.run(1); await snap('warm-over');
  } else await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
  await h.run(14); await h.say('start light'); await h.run(6);
  if (!only || only.includes(-1)) for (const s of [0, 4, 4, 5, 5, 25]) { await h.run(s); await snap(`ready-${rows.length}`); }
  let rest = -1, was = '', moved = 0;
  for (let n = 0; n < 6000 && moves !== 0; n += 1) {
    const now = await p.evaluate(NOW);
    if (!['ready', 'set', 'rest'].includes(now.screen)) break;
    if (now.screen === 'rest') {
      if (was !== 'rest') { rest += 1; h.want = only && !only.includes(rest) ? [] : [...left]; h.name = `${String(rest).padStart(2, '0')}-${now.next.toLowerCase().replace(/\W+/g, '-')}`; if (only && only.length && rest > Math.max(...only)) break; await h.run(1); }
      was = 'rest';
      if (now.held === 'true') { if (h.want.length) { await h.run(2); await snap(`${h.name}-held`); } await h.say('ready'); continue; }
      while (h.want.length && now.left !== null && now.left <= h.want[0]) { const at = h.want.shift(); if (now.left === at) { await snap(`${h.name}-${String(at).padStart(2, '0')}`); if (a.includes('--time') && now.lit) await time(`${h.name}-${at}`); } }
      if (taps.length && h.tapped !== rest && h.want.length < left.length) { h.tapped = rest; for (const n of taps) { await h.press(`#steps li[data-part="${n}"]`); for (const [k, sec] of [1.5, 2, 2].entries()) { await h.run(sec); await snap(`${h.name}-tap${n}-${k}`); } } }
      if (moves !== null) { const at = [now.left, await p.evaluate("document.getElementById('live').dataset.taken"), await p.evaluate("document.getElementById('foot').textContent.trim().slice(0, 60)")]; if (JSON.stringify(at.slice(1)) !== h.taken) { h.taken = JSON.stringify(at.slice(1)); taken.push([h.name, ...at]); } }
      if (moves && await p.evaluate(`document.getElementById('live').dataset.move === 'true'`)) {
        moved += 1;
        for (const [at, sec] of [['begins', 0.8], ['mistake', 3.7], ['right', 3.5], ['close', 3], ['held', 7]]) { await h.run(sec); await snap(`move-${moved}-${at}`); }
        await h.until(`document.getElementById('live').dataset.move !== 'true'`, 30); await h.run(1); await snap(`move-${moved}-over`);
        if (moved === moves) break;
      }
      await h.run(h.want.length || moves ? 0.5 : 2);
    } else { was = now.screen; if (now.screen === 'ready') await h.say('ready'); else { await h.until(`document.getElementById('live').dataset.count === 'finished' || document.getElementById('live').dataset.screen !== 'set'`, 100); await h.run(1); await h.say('done'); } }
  }
  writeFileSync(join(out, 'rests.json'), `${JSON.stringify({ rows, times, taken, gentle: await p.evaluate("JSON.parse(localStorage.getItem('domestique:strength:buddy') ?? '[]').at(-1)?.gentle ?? null"), state: await p.evaluate("import('/src/strength/in3d.js').then((m) => { const s = m.state(); return { on: s.on, ready: s.ready, why: s.why, frameMs: s.frameMs }; })"), errors: p.errors }, null, 1)}\n`);
  console.log(`${rows.length} pictures, ${rest + 1} rests${times.length ? `, the light takes ${times.map((t) => t.ms).join(', ')} ms` : ''}`);
} finally { await browser.stop(); site.close(); }
process.exit(0);
