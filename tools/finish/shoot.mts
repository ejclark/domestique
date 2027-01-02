#!/usr/bin/env node
/**
 * The finish on the RUNNING lifting page, with a made-up lifter's weeks behind him (pretend.mts): his last workout is left open
 * with every set in, the page's own Done closes it, and what comes up is photographed. PRETEND: no one's weights.
 *
 *   CHROME=/path/to/chrome node tools/finish/shoot.mts --out dir [--day 60] [--size laptop|tv|phone|side] [--theme day] [--hard 9,9] [--away 3,4,5]
 *   --hard: how hard the last ones were, the newest answered on the page; --moment start: the start page after it; not: "Don't count this workout" pressed;
 *   back: and taken back; open, open-left: a workout the page was closed on, all of it done or not; last: the last workouts under Your progress; button: scrolled to the button; climb: to the drawing, on a phone
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { seedOf } from './seed.mts';
import { finishOn, quietButton } from './open.mts';

const opt = (k, d?) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = opt('--out', '/tmp/finish-app'), size = opt('--size', 'laptop'), theme = opt('--theme', 'night'), day = Number(opt('--day', 60)), hard = opt('--hard', '').split(',').filter(Boolean).map(Number), away = opt('--away', '').split(',').filter(Boolean).map(Number);
  mkdirSync(out, { recursive: true });
  const site = await serve(), { ws, stop } = await launch(findChrome()), cdp = await Cdp.open(ws);
  try {
    const p = await finishOn(await cdp.page(null), site.url, seedOf({ days: day, away, hard: hard.slice(0, -1) }), { size, theme, open: opt('--moment', '').startsWith('open'), left: opt('--moment') === 'open-left' });
    const press = async (id) => { await p.evaluate(`document.getElementById('${id}').click()`); await wait(1200); };
    if (['not', 'back', 'last'].includes(opt('--moment'))) await press('sum-not');
    if (opt('--moment') === 'back') { await press('sum-not'); await p.evaluate(`document.getElementById('sum-not').scrollIntoView({ block: 'center' })`); }
    if (opt('--moment') === 'last') { await press('sum-progress'); await p.evaluate(`document.getElementById('progress-last').open = true; document.getElementById('progress-last').scrollIntoView({ block: 'center' })`); await wait(300); }
    if (opt('--moment') === 'button') { await p.evaluate(`document.getElementById('sum-not').scrollIntoView({ block: 'center' })`); await wait(300); }
    if (opt('--moment') === 'climb') { await p.evaluate(`document.querySelector('.finish-scene[data-shape="tall"]').scrollIntoView({ block: 'start' })`); await wait(300); }
    if (hard.length) { await p.evaluate(`document.querySelectorAll('.st-hard-row button')[${hard.at(-1) - 1}].click()`); await wait(300); }
    if (opt('--moment') === 'start') { await p.evaluate(`document.getElementById('again').click()`); await wait(500); }
    const { data } = await p.shot({ format: 'png' }), file = join(out, `${opt('--moment', 'finish')}-day${day}-${size}${theme === 'day' ? '-day' : ''}${hard.length ? '-hard' : ''}${away.length ? '-away' : ''}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    const seen = await quietButton(p);
    if (opt('--moment', 'finish') === 'finish' && size !== 'tv' && !seen.good) { console.error('the quiet button is out of sight, over other words, or by Done', JSON.stringify(seen)); process.exitCode = 1; }
    console.log('the quiet button', JSON.stringify(seen));
    const box = await p.evaluate(`JSON.stringify({ tall: document.documentElement.scrollHeight, high: innerHeight, on: document.getElementById('again').getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth - innerWidth })`);
    console.log(file, box);
  } finally {
    await stop();
    site.close?.();
  }
  process.exit();
}
