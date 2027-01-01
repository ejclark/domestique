#!/usr/bin/env node
/**
 * Does the walk over the ride views (readings.mjs) see one that is out of step, and keep quiet about the rest? Each change is made on the running page, one at a time.
 *   node tools/look/ask.mjs run tools/e2e/readings-plants.mjs       exit 1 when a fault isn't seen or a harmless change is
 */
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mjs';
import { readingsScenario } from './readings.mjs';
import { Cdp, findChrome, launch, serve } from './run.mjs';

/** Words on the page are changed as soon as they are written, where `at` is, once for each time that the page writes them. */
const reword = (at, change) => `{ const wrote = new WeakMap(); new MutationObserver(() => { for (const el of document.querySelectorAll('${at}')) { if (wrote.get(el) === el.textContent) continue; const t = (${change})(el.textContent); if (t !== el.textContent) el.textContent = t; wrote.set(el, t); } }).observe(document.body, { subtree: true, childList: true, characterData: true }); }`;
/** [what, what is done to the page, a word of what has to be said] */
const FAULTS = [
  ['one view\'s clock behind', reword('.cl-step .st-t', (t) => t.replace(/(\d)\s*left/, (_, d) => `${(Number(d) + 5) % 10} left`)), 'left, the workout'],
  ['one view says push, the others hold', reword('.cl-power .cl-st', (t) => t.replace(/On target/, 'Push +9 W')), 'pwr says push'],
  ['a dash turned into nought', reword('.cl-big', (t) => t.replace(/^--$/, '0')), 'has no power and says 0'],
  ['a number of its own', reword('.dl-big', (t) => t.replace(/^\d+$/, '333')), 'dial doesn\'t show'],
];
const HARMLESS = [['another color', `document.body.style.setProperty('--text', 'gold')`], ['other words over the clock', reword('.cl-dial .st-n', (t) => t.replace('time left', 'still to go'))]];
const b = await launch(findChrome()), cdp = await Cdp.open(b.ws), site = await serve(fileURLToPath(new URL('../../', import.meta.url))), todo = [...FAULTS, ...HARMLESS]; let wrong = 0;
await Promise.all([0, 1, 2].map(async () => { for (let t = todo.shift(); t; t = todo.shift()) {
  const [what, plant, words] = t, p = await cdp.page(PIXEL_6); let said = '';
  try { await readingsScenario.run(p, site.url, PIXEL_6, { plant }); } catch (e) { said = e.found ? e.message : `the walk itself broke at ${p.doing}: ${e.message}`; }
  const ok = words ? said.includes(words) && !said.includes('itself broke') : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${words ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`);
  await p.close();
} }));
console.log(`${FAULTS.length} faults and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
site.close(); cdp.ws.close(); await b.stop(); process.exit(wrong ? 1 : 0);
