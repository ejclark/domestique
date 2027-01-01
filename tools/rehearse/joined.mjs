#!/usr/bin/env node
/** The joined release, pressed through on a phone and a laptop: a harder lift's first weight, a day pressed open, and the start after a light day. Made-up lifter.   node tools/look/ask.mts run tools/rehearse/joined.mts --out "{out}" */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { K } from '../../src/saved-keys.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { DAYS, resolveDay } from '../../src/strength/program.js';

                                                                                                                                                                                                                                                                                                                                     
const out = process.argv[process.argv.indexOf('--out') + 1]; mkdirSync(out, { recursive: true });
const site = await serve(), b = await launch(findChrome())                                             , cdp = await Cdp.open(b.ws)                                           ;
const MON = new Date(2026, 11, 28).getTime(), DAY = 86400000, at = (n        , h        ) => MON + n * DAY + h * 3600000, wait = (ms        ) => new Promise((ok) => { setTimeout(ok, ms); });
const did = (dayId        , n        ) => ({ dayId, name: DAYS[dayId].name, at: at(n, 8), coached: true, setsDone: 19, setsPlanned: 19, minutes: 44, lifts: [] });
const lifts = Object.fromEntries(Object.values(DAYS).flatMap((d) => resolveDay(d.id, { kit: DEFAULT_KIT }).items).map((it) => [it.ex, { weight: it.weight, reps: it.reps, tempo: false, guess: false, last: 'hold' }]));
Object.assign(lifts, { 'db-bench': { weight: 45, reps: 9, tempo: false, guess: false, last: 'light' }, rdl: { weight: 52.5, reps: 20, high: 20, tempo: true, guess: false, last: 'hold', to: 'ez-rdl' }, 'ez-rdl': { weight: 150, reps: 8, tempo: false, guess: false, last: 'up', start: 60 } });
const saved = { days: 4, startAt: at(-28, 9), planAt: at(-28, 0), buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts, sessions: [did('l4b', -3), did('u4b', -4), did('l4a', -6), did('u4a', -7)] };
const TILE = (ex        ) => `[...document.querySelectorAll('[data-aim^="${ex}"]')].find((e) => e.checkVisibility())?.closest('li, .st-tile')?.innerText.replace(/\\s+/g, ' ')`;
const KEPT = (ex        ) => `JSON.stringify(JSON.parse(localStorage.getItem(${JSON.stringify(K.strength)})).lifts['${ex}'])`;
for (const [size, on] of [['phone', PIXEL_6], ['laptop', MAC_LAPTOP]]                      ) {
  const p = await cdp.page(on); let n = 0;
  const say = (what        , got         ) => console.log(`${size} | ${what}: ${got}`);
  const pic = async (why        ) => { n += 1; await wait(500); writeFileSync(join(out, `${size}-${n}-${why}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
  const hit = async (js        , what        ) => { await p.waitFor(`(() => { const e = ${js}; if (!e?.checkVisibility()) return false; e.scrollIntoView({ block: 'center' }); document.querySelectorAll('[data-hit]').forEach((x) => x.removeAttribute('data-hit')); e.setAttribute('data-hit', ''); return true; })()`, what); await wait(250); await p.tap('[data-hit]'); await wait(900); };
  const day = (wd        ) => `[...document.querySelectorAll('#day-week .st-wd')].find((e) => e.textContent.startsWith('${wd}'))`;
  const aim = (ex        , way        ) => `[...document.querySelectorAll('button[data-aim="${ex}${way}"]')].find((e) => e.checkVisibility())`;
  const title = () => p.evaluate(`document.getElementById('today-title').textContent + ' / Start: ' + (document.getElementById('start').checkVisibility() ? document.getElementById('start').textContent : 'not there')`);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const Real = Date, off = ${at(0, 9)} - Real.now(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } }; } window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);` });
  const open = async () => { n += 0; await p.go(`${site.url}strength.html?n=${Date.now()}`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page'); await wait(1200); };
  try {
    await open(); await p.evaluate(`localStorage.setItem(${JSON.stringify(K.strength)}, ${JSON.stringify(JSON.stringify(saved))})`); await open();
    say('today', await title()); say('bench after a light day', await p.evaluate(TILE('db-bench'))); await pic('today');
    say('the keys on it', await p.evaluate(`[...document.querySelectorAll('[data-aim]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.aim).slice(0, 6).join(', ')`));
    await p.go(`${site.url}strength.html?w=${Date.now()}#week`); await p.waitFor(`document.getElementById('week-panel').checkVisibility()`, 'all your workouts'); await pic('all-workouts'); await open();
    await hit(day('Tue'), 'Tuesday'); say('Tuesday pressed', await title()); say('the harder lift', await p.evaluate(TILE('ez-rdl'))); await pic('tuesday-harder');
    await hit(`document.getElementById('day-do')`, 'Do it today'); say('taken into today', await title()); await pic('taken-in');
    await hit(`document.getElementById('day-undo')`, 'Undo'); say('undone', await title()); say('bench is still', await p.evaluate(KEPT('db-bench')));
    await hit(aim('db-bench', '−'), 'minus on the bench'); say('minus', await p.evaluate(TILE('db-bench'))); say('saved', await p.evaluate(KEPT('db-bench'))); await pic('minus');
    await open(); say('opened again', await p.evaluate(TILE('db-bench')));
    await hit(`document.getElementById('start')`, 'Start'); await p.waitFor(`/hurting/.test(document.getElementById('ask-box').textContent)`, 'the question'); await pic('hurting');
    await hit(`[...document.querySelectorAll('#ask-box button')].find((e) => /^Leg/.test(e.textContent))`, 'legs'); await hit(`[...document.querySelectorAll('#ask-box button')].find((e) => /^Any time/.test(e.textContent))`, 'any time'); await hit(`[...document.querySelectorAll('#ask-box button')].find((e) => e.textContent === 'No')`, 'nowhere else');
    await hit(`document.getElementById('leave')`, 'leave'); say('left', await title());
    await hit(`document.getElementById('start')`, 'Start again'); say('Start again, after it hurt', await p.evaluate(`document.getElementById('live').hidden ? 'NOTHING OPENED' : document.getElementById('live').dataset.screen + ', ' + document.getElementById('exercise').textContent`)); await pic('started-again');
  } catch (e) { say('STOPPED', e instanceof Error ? e.message : e); await pic('stopped'); }
  await p.close();
}
await b.stop(); site.close(); process.exit(0);
