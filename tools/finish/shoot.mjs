#!/usr/bin/env node
/**
 * The finish on the RUNNING lifting page, with a made-up lifter's weeks behind him (pretend.mjs): his last workout is left open
 * with every set in, the page's own Done closes it, and what comes up is photographed. PRETEND: no one's weights.
 *
 *   CHROME=/path/to/chrome node tools/finish/shoot.mjs --out dir [--day 60] [--size laptop|tv|phone|side] [--theme day] [--hard 9,9] [--away 3,4,5]
 *   --hard: how hard the last ones were, the newest answered on the page; --moment start: the start page after it; not: "Don't count this workout" pressed;
 *   back: and taken back; open, open-left: a workout the page was closed on, all of it done or not; last: the last workouts under Your progress; button: scrolled to the button
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { seedOf } from './seed.mjs';
import { K } from '../../src/saved.js';

const opt = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const SIZES = { laptop: [1440, 789, 1], tv: [1920, 1080, 1], phone: [412, 785, 2, true], side: [785, 360, 2, true] };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Up to the summary on a real page. @returns {Promise<object>} the page */
export async function finishOn(cdp, base, seed, { size = 'laptop', theme = 'night', open = false, left = false } = {}) {
  const [width, height, deviceScaleFactor, mobile = false] = SIZES[size];
  const p = await cdp.page(null);
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile, screenWidth: width, screenHeight: height });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const Real = Date, off = ${seed.now} - Real.now(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } }; })();` });
  await p.go(`${base}strength.html`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await p.evaluate(`(async () => { const { records } = await import('/src/saved.js'); const lifts = records('lift'); for (const r of ${JSON.stringify(seed.rows)}) await lifts.put(r);
    localStorage.setItem(${JSON.stringify(K.strength)}, ${JSON.stringify(JSON.stringify(seed.value))}); localStorage.setItem(${JSON.stringify(K.liftBody)}, ${JSON.stringify(JSON.stringify(seed.body))}); localStorage.setItem(${JSON.stringify(K.liftOpen)}, ${JSON.stringify(JSON.stringify(seed.open))}); localStorage.setItem(${JSON.stringify(K.theme)}, ${JSON.stringify(theme)}); })()`);
  await p.go(`${base}strength.html?v=2`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page again');
  await p.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
  if (left) { // the last two sets still to do
    await p.evaluate(`{ const k = ${JSON.stringify(K.liftOpen)}, o = JSON.parse(localStorage.getItem(k)); o.session.log.splice(-2); o.session.phase = 'set'; o.session.i -= 1; localStorage.setItem(k, JSON.stringify(o)); }`);
    await p.go(`${base}strength.html?v=3`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page once more');
  }
  if (open) return p;
  await p.evaluate(`document.getElementById('open-done').click()`);
  await p.waitFor(`!document.getElementById('summary').hidden && !document.getElementById('sum-climb').hidden`, 'the climb');
  await wait(4200);
  return p;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = opt('--out', '/tmp/finish-app'), size = opt('--size', 'laptop'), theme = opt('--theme', 'night'), day = Number(opt('--day', 60)), hard = opt('--hard', '').split(',').filter(Boolean).map(Number), away = opt('--away', '').split(',').filter(Boolean).map(Number);
  mkdirSync(out, { recursive: true });
  const site = await serve(), { ws, stop } = await launch(findChrome()), cdp = await Cdp.open(ws);
  try {
    const p = await finishOn(cdp, site.url, seedOf({ days: day, away, hard: hard.slice(0, -1) }), { size, theme, open: opt('--moment', '').startsWith('open'), left: opt('--moment') === 'open-left' });
    const press = async (id) => { await p.evaluate(`document.getElementById('${id}').click()`); await wait(1200); };
    if (['not', 'back', 'last'].includes(opt('--moment'))) await press('sum-not');
    if (opt('--moment') === 'back') { await press('sum-not'); await p.evaluate(`document.getElementById('sum-not').scrollIntoView({ block: 'center' })`); }
    if (opt('--moment') === 'last') { await press('sum-progress'); await p.evaluate(`document.getElementById('progress-last').open = true; document.getElementById('progress-last').scrollIntoView({ block: 'center' })`); await wait(300); }
    if (opt('--moment') === 'button') { await p.evaluate(`document.getElementById('sum-not').scrollIntoView({ block: 'center' })`); await wait(300); }
    if (hard.length) { await p.evaluate(`document.querySelectorAll('.st-hard-row button')[${hard.at(-1) - 1}].click()`); await wait(300); }
    if (opt('--moment') === 'start') { await p.evaluate(`document.getElementById('again').click()`); await wait(500); }
    const { data } = await p.shot({ format: 'png' }), file = join(out, `${opt('--moment', 'finish')}-day${day}-${size}${theme === 'day' ? '-day' : ''}${hard.length ? '-hard' : ''}${away.length ? '-away' : ''}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    const seen = JSON.parse(await p.evaluate(`JSON.stringify((() => {
      const at = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; }, letters = (e) => { const b = at(e), air = e.textContent ? (b.b - b.y) * 0.18 : 0; return { ...b, y: b.y + air, b: b.b - air }; }, hit = (a, b) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
      const not = document.getElementById('sum-not'), me = at(not), done = at(document.getElementById('again')), words = document.createRange(); words.selectNodeContents(document.getElementById('sum-title'));
      const under = [['the name', at(words)], ...[...document.querySelectorAll('#sum-climb svg :is(text, image)')].filter((t) => t.getClientRects().length).map((t) => [t.textContent || 'a figure', letters(t)])].filter(([, b]) => hit(me, b)).map(([t]) => t);
      return { shown: !not.hidden, inView: scrollY === 0 && me.y >= 0 && me.x >= 0 && me.b <= innerHeight && me.r <= innerWidth, doneInView: done.b <= innerHeight, fromDone: Math.round(Math.max(me.y - done.b, done.y - me.b)), over: under, box: me };
    })())`));
    if (opt('--moment', 'finish') === 'finish' && size !== 'tv' && !(seen.shown && seen.inView && seen.doneInView && seen.fromDone > 60 && !seen.over.length)) { console.error('the quiet button is out of sight, over other words, or by Done', JSON.stringify(seen)); process.exitCode = 1; }
    console.log('the quiet button', JSON.stringify(seen));
    const box = await p.evaluate(`JSON.stringify({ tall: document.documentElement.scrollHeight, high: innerHeight, on: document.getElementById('again').getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth - innerWidth })`);
    console.log(file, box);
  } finally {
    await stop();
    site.close?.();
  }
  process.exit();
}
