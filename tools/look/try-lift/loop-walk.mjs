#!/usr/bin/env node
/** The looping lesson, stopped at the moments that matter, and how long each part is waited for (tools/look/ask.mjs run).   node tools/look/try-lift/loop-walk.mjs --out <dir> */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../../e2e/run.mjs';
import { deviceOf } from '../shots.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), out = resolve(process.argv[process.argv.indexOf('--out') + 1]), TRY = 'tools/look/try-lift/index.html#';
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
mkdirSync(out, { recursive: true });
const site = await serve(ROOT), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), times = {};
try {
  const open = async (at, size = '412x860') => { const p = await cdp.page(deviceOf(size)); await p.go(`${site.url}${TRY}${at}`); await p.waitFor("document.readyState === 'complete'", at); return p; };
  const jobs = [['loop', 'incline-press'], ['loop', 'curl'], ['loop', 'cs-row'], ['loop', 'lateral-raise'], ['loop', 'triceps'], ['loopcut', 'incline-press'], ['loopcut', 'curl'], ['loop', 'incline-press', '360x640']];
  const one = async ([way, id, size]) => {
    const p = await open(`${way}-${id}`, size), name = `${way}-${id}${size ? '.small' : ''}`;
    await p.waitFor("document.querySelector('.tech')?.where().part", name, 30000).catch((e) => { console.log(name, e.message, JSON.stringify(p.errors)); });
    for (const [n, c, part] of [['1in', -1, 'in'], ['2start', 0.2, 'rep'], ['3rep', 2.1, 'rep'], ['4fold', 4.3, 'pair'], ['5wrong', 6.1, 'pair'], ['6alike', 7.7, 'pair']]) {
      if (part === 'in' && !['incline-press', 'triceps'].includes(id)) continue;
      const got = await p.evaluate(`(async () => { const he = document.querySelector('.tech'), end = performance.now() + 24000; while (performance.now() < end) { const w = he.where(); if (w.part === '${part}' && (${c} < 0 ? performance.now() - w.inAt > 1900 : w.c >= ${c} && w.c < ${c} + 0.5)) { he.hold(true); await new Promise((r) => setTimeout(r, 120)); return he.where().c; } await new Promise((r) => requestAnimationFrame(r)); } return null; })()`);
      if (got === null) { console.log(name, n, 'never came'); continue; }
      await p.evaluate("document.querySelector('.tech').dataset.held = 'false'"); writeFileSync(join(out, `${name}.${n}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); await p.evaluate("document.querySelector('.tech').hold(false)");
    }
    if (p.errors.length) console.log(name, JSON.stringify(p.errors)); await p.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await one(jobs.shift()); }));
  for (const id of ['incline-press', 'curl']) {
    const p = await open(`loop-${id}`);
    times[id] = await p.evaluate(`(async () => { const he = document.querySelector('.tech'), began = performance.now(), log = []; let slow = 0, was = began, frames = 0; while (performance.now() - began < 24000) { const now = performance.now(), { part } = he.where(); if (part && part !== log.at(-1)?.[0]) log.push([part, Math.round((now - began) / 100) / 10]); if (now - was > 50) slow += 1; was = now; frames += 1; await new Promise((r) => requestAnimationFrame(r)); }
      he.click(); const a = he.where().c; await new Promise((r) => setTimeout(r, 700)); const held = he.where().held && Math.abs(he.where().c - a) < 0.1; he.click(); await new Promise((r) => setTimeout(r, 700)); return { log, perSecond: Math.round(frames / 24), slow, tapHolds: held, tapGoesOn: !he.where().held, wide: document.documentElement.scrollWidth }; })()`);
    await p.close();
  }
  writeFileSync(join(out, 'times.json'), JSON.stringify(times, null, 1)); console.log(JSON.stringify(times));
} finally { await browser.stop(); site.close(); }
