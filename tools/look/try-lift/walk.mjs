#!/usr/bin/env node
/**
 * The try-out walked in a browser (tools/look/ask.mjs run): each version's screens beside today's, all at the moment of the rep that shows the difference, and what must hold
 * still from lift to lift.   node tools/look/try-lift/walk.mjs --out <dir>   -> <version>-<screen>.png, holds.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../../e2e/run.mjs';
import { deviceOf } from '../shots.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), out = resolve(process.argv[process.argv.indexOf('--out') + 1]);
const TRY = 'tools/look/try-lift/index.html#', NOW = 'strength.html?day=u4b#';
const SCREENS = {
  'today-press': `${NOW}lift-incline-press`, 'today-press-how': `${NOW}how-incline-press`, 'today-curl': `${NOW}lift-curl`, 'today-curl-how': `${NOW}how-curl`,
  ...Object.fromEntries(['press', 'curl'].flatMap((s) => { const id = s === 'press' ? 'incline-press' : 'curl', n = s === 'press' ? 3 : 2;
    return [[`button-${s}`, `${TRY}button-${id}`], [`button-${s}-open`, `${TRY}button-${id}-open`], [`steps-${s}`, `${TRY}steps-${id}`], ...Array.from({ length: n }, (_, i) => [`steps-${s}-${i + 1}`, `${TRY}steps-${id}-${i + 1}`]), [`always-${s}`, `${TRY}always-${id}`]]; })),
};
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
mkdirSync(out, { recursive: true });
const site = await serve(ROOT), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
try {
  const open = async (at, size = '412x860') => { const p = await cdp.page(deviceOf(size)); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "localStorage.setItem('domestique:strength:v2', JSON.stringify({ days: 4, gearSeen: true, buddy: false }));" }); await p.go(`${site.url}${at}`); await p.waitFor("document.readyState === 'complete'", at); return p; };
  await Promise.all(Object.entries(SCREENS).map(async ([name, at]) => {
    const p = await open(at); await wait(2500); await p.evaluate("for (const l of document.querySelectorAll('lift-loop')) l.hold?.(true)"); await wait(/steps-\w+-2|today-\w+$/.test(name) ? 9000 : 5500);
    writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); await p.close();
  }));
  const holds = {};
  for (const way of ['button', 'steps', 'always']) {
    const p = await open(`${TRY}${way}-incline-press`); await wait(800);
    holds[way] = await p.evaluate(`(async () => { const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(' '); }; const all = {}; const look = () => { for (const s of ['#name', '#reps', '#stage', '#how', '#lbs', '#row', '#start']) (all[s] ??= new Set()).add(box(s)); };
      for (let i = 0; i < 5; i += 1) { document.querySelectorAll('#row button')[i].click(); await new Promise((r) => setTimeout(r, 400)); look(); }
      if (${way === 'button'}) { document.querySelector('#how').click(); await new Promise((r) => setTimeout(r, 400)); for (let i = 0; i < 5; i += 1) { document.querySelectorAll('#row button')[i].click(); await new Promise((r) => setTimeout(r, 400)); look(); } }
      const row = () => [...document.querySelectorAll('#row b')].map((b) => b.textContent), agree = [];
      for (let i = 0; i < 5; i += 1) for (const by of ['', '#more', '#more', '#less']) { document.querySelectorAll('#row button')[i].click(); if (by) document.querySelector(by).click(); agree.push(row().length === 5 && row().every((t) => /^[\\d.]+ lb$/.test(t)) && row()[i] === document.querySelector('#lb').textContent + ' lb'); }
      const was = document.querySelector('#lb').textContent; document.querySelector('#more').click(); const small = [...document.querySelectorAll('#row b')].map((b) => b.textContent);
      return { boxes: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, [...v]])), weight: [was, document.querySelector('#lb').textContent], small, agree: agree.filter(Boolean).length + ' of ' + agree.length, wide: document.documentElement.scrollWidth, cut: document.querySelector('#name').scrollWidth > document.querySelector('#name').clientWidth }; })()`);
    await p.close();
  }
  writeFileSync(join(out, 'holds.json'), JSON.stringify(holds, null, 1)); console.log(JSON.stringify(holds, null, 1));
} finally { await browser.stop(); site.close(); }
