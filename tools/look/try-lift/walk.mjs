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
const SCREENS = Object.fromEntries(['switch', 'switch-incline-press', 'switch-incline-press-how', 'switch-curl', 'switch-curl-how', 'switch-cs-row-how', 'switch-triceps-how', 'tabs-incline-press', 'tabs-incline-press-right', 'tap-incline-press', 'button-incline-press', 'steps-curl-1'].flatMap((n) => [[n, `${TRY}${n}`], ...(n.startsWith('switch') ? [[`${n}.small`, `${TRY}${n}`, '360x640']] : [])]).map(([n, at, size]) => [n, [at, size]]));
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
mkdirSync(out, { recursive: true });
const site = await serve(ROOT), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
try {
  const open = async (at, size = '412x860') => { const p = await cdp.page(deviceOf(size)); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "localStorage.setItem('domestique:strength:v2', JSON.stringify({ days: 4, gearSeen: true, buddy: false }));" }); await p.go(`${site.url}${at}`); await p.waitFor("document.readyState === 'complete'", at); return p; };
  await Promise.all(Object.entries(SCREENS).map(async ([name, [at, size]]) => {
    const p = await open(at, size); await wait(2500); await p.evaluate("for (const l of document.querySelectorAll('lift-loop')) l.hold?.(true)"); await wait(5500);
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
  { // the levels: what stays put, what Back does, what is kept
    const p = await open(`${TRY}switch`); await wait(800);
    holds.levels = await p.evaluate(`(async () => { const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], rest = (ms = 350) => new Promise((r) => setTimeout(r, ms)), boxes = {}, said = {};
      const look = () => { for (const s of ['#back', '#name', '#reps', '#stage', '#deep', '#lbs', '#row', '#start']) { const r = $(s).getBoundingClientRect(); (boxes[s] ??= new Set()).add([r.x, r.y, r.height].map(Math.round).join(' ')); } };
      const lit = () => all('#deep [aria-selected="true"]').map((b) => b.textContent).join();
      all('.go')[1].click(); await rest(); said.intoCurl = [location.hash, lit()]; look();
      all('#deep button')[1].click(); await rest(); said.howTo = [location.hash, lit()]; look();
      for (const i of [0, 2, 3, 4]) { all('#row button')[i].click(); await rest(); look(); } said.keptOnOtherLifts = [location.hash, lit()];
      $('#more').click(); said.weightAgrees = all('#row b')[4].textContent === $('#lb').textContent + ' lb';
      history.back(); await rest(600); said.phoneBackFromHowTo = [location.hash, $('#app').dataset.all];
      all('.go')[0].click(); await rest(); said.inAgain = [location.hash, lit()]; $('#stage .rep').click(); await rest(); said.tapOnHim = lit(); $('#back').click(); await rest(600); said.topBackFromHowTo = [location.hash, $('#app').dataset.all];
      return { said, boxes: Object.fromEntries(Object.entries(boxes).map(([k, v]) => [k, v.size])), wide: document.documentElement.scrollWidth }; })()`);
    await p.close(); const q = await open(`${TRY}switch-curl-how`); await wait(500); holds.reopened = await q.evaluate("[document.querySelector('#name').textContent, document.querySelector('#deep [aria-selected=\"true\"]').textContent, history.length]"); await q.close();
  }
  writeFileSync(join(out, 'holds.json'), JSON.stringify(holds, null, 1)); console.log(JSON.stringify(holds, null, 1));
} finally { await browser.stop(); site.close(); }
