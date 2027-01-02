/**
 * Your gear, walked as a lifter walks it on a phone: found from the first Lifting screen, a piece unticked, what it does to the lifts, just
 * today and from now on, new weights by tap and in words, and the way back. Counts the presses and the words to read before each is done.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "changes their gear"
 *   node tools/look/ask.mts run tools/e2e/lift-gear.mts --out "{out}"      the same walk, with a picture at each stop
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_KIT } from '../../src/strength/library.ts';

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const KEY = 'domestique:strength:v2';
const READY = `document.documentElement.dataset.ready === 'strength'`;
const L = (weight, reps) => ({ weight, reps, guess: false, last: 'up' });
/** A made-up lifter, three weeks in. */
export const MADE_UP = (now) => ({ kit: DEFAULT_KIT, days: 4, startAt: now - 20 * 864e5, planAt: now - 20 * 864e5, was: 3, gearSeen: true, buddy: false, ease: false, sessions: [{ dayId: 'l4b', name: 'Hips and core', at: now - 3 * 864e5, setsDone: 15, setsPlanned: 15, minutes: 35 }],
  lifts: { 'db-bench': L(35, 9), row: L(35, 10), 'close-press': L(20, 11), 'hammer-curl': L(17.5, 10), 'lateral-raise': L(7.5, 15), 'incline-press': L(30, 9), curl: L(20, 11), 'cs-row': L(27.5, 10), 'db-squat': L(30, 9), rdl: L(35, 10), 'db-hip-thrust': L(45, 9), 'reverse-lunge': L(15, 10) } });

export async function walk(p, base, { shot = async () => {} }: { shot?: (...a: any[]) => any } = {}) {
  const bad = [], took: Loose = {};
  const state = () => p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`);
  const text = (sel) => p.evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ''`);
  let taps = 0;
  /** Presses the middle of what is drawn; what lies over it gets the press, as under a finger. */
  const tap = async (js, what) => {
    p.doing = what;
    const at = await p.evaluate(`(() => { const b = ${js}; if (!b?.checkVisibility()) return null; b.scrollIntoView({ block: 'center', behavior: 'instant' }); let r = b.getBoundingClientRect(); const foot = document.getElementById('gear-foot'); if (foot && !foot.hidden && !foot.contains(b) && r.bottom > foot.getBoundingClientRect().top) { scrollBy(0, r.bottom - foot.getBoundingClientRect().top + 8); r = b.getBoundingClientRect(); } return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })()`);
    if (!at) return void bad.push(`${what}: nothing to press`);
    if (at.h < 44) bad.push(`${what}: ${Math.round(at.h)} px high`);
    for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
    taps += 1;
    await wait(200);
  };
  const by = (t, sel = '#gear button') => `[...document.querySelectorAll('${sel}')].find((b) => b.checkVisibility() && b.textContent.trim().startsWith(${JSON.stringify(t)}))`;
  const tick = (id) => `document.querySelector('[data-piece="${id}"] label')`;
  const count = async (name) => { took[name] = { taps, words: (await text('#gear-foot')).split(/\s+/).filter(Boolean).length }; taps = 0; };
  const say = async (line) => { await p.evaluate(`(() => { document.getElementById('gear-words').value = ${JSON.stringify(line)}; document.getElementById('gear-say').requestSubmit(); })()`); await wait(200); };
  const plan = async (day) => p.evaluate(`import('./src/strength/build-up.js').then(({ dayPlan }) => { const d = JSON.parse(localStorage.getItem('${KEY}')); return dayPlan('${day}', { ...d, now: Date.now() }).items.map((i) => i.ex + ' ' + i.weight + 'x' + i.reps).join(', '); })`);

  await p.go(`${base}strength.html`);
  await p.waitFor(READY, 'the lifting page'); await wait(300);
  const before = await plan('u4a');
  await shot('0-first');
  if (await p.evaluate(`document.getElementById('day-more').checkVisibility()`)) await tap(`document.getElementById('day-more')`, 'Plan and settings, on a laptop'); // there the rest waits behind it
  await p.evaluate(`document.getElementById('gear-later').scrollIntoView({ block: 'center', behavior: 'instant' })`); await wait(150); await shot('0-door');
  await tap(`document.getElementById('gear-later')`, 'Your gear, from the first screen');
  await p.waitFor(`!document.getElementById('gear').hidden`, 'Your gear'); await wait(300);
  await shot('1-list'); await count('open');

  await tap(tick('bench'), 'the bench unticked'); await shot('2-asks');
  if (!/bench/i.test(await text('.st-gear-diff'))) bad.push('unticked, and nothing says what changed');
  if (!(await state()).kit.bench) bad.push('the tick alone already changed the plan');
  const marked = await p.evaluate(`[...document.querySelectorAll('.st-gear-piece[data-new="true"]')].map((n) => n.dataset.piece).join()`);
  if (marked !== 'bench') bad.push(`marked as changed: ${marked || 'nothing'}, and it is the bench`);
  await tap(by('Until I change it'), 'until I change it'); await shot('3-from-now-on');
  if (!/floor press/i.test(await text('.st-gc'))) bad.push('no word of what comes in for the bench press');
  await tap(by('Just today'), 'just today'); await shot('4-just-today');
  await count('one piece, just today');
  await tap(by('Do it'), 'do it'); await shot('5-saved');
  let now = await state();
  if (!now.kit.bench || now.away?.kit?.bench !== false) bad.push('just today went into the plan');
  if (await plan('u4a') !== before) bad.push('the plan after today moved');
  await tap(by('Undo'), 'undo');
  now = await state();
  if (now.away?.kit && 'bench' in now.away.kit) bad.push('undo left the bench out');
  taps = 0;

  await tap(`document.querySelector('[data-piece="lightdb"] button')`, 'change the fixed pairs'); await shot('6-weights');
  await say('I got 60 lb dumbbells'); await shot('7-in-words');
  if (!/60 lb added/.test(await text('.st-gear-diff'))) bad.push('60 lb dumbbells, said, and not understood');
  if (!/lifts stay/i.test(await text('.st-gc-head'))) bad.push('it doesn’t say that the lifts stay');
  await tap(by('Do it'), 'do it, the 60s');
  await count('a new pair, in words');
  if (!(await state()).kit.fixed.includes(60)) bad.push('the 60s were not saved');
  await say('I got a kettlebell');
  if (!/kettlebell/.test(await text('#gear-now'))) bad.push('a kettlebell gets no answer');
  await say('I sold the bench'); await shot('8-sold'); await tap(by('Do it'), 'do it, no bench');
  if ((await state()).kit.bench !== false) bad.push('sold, and still there');
  if (await plan('u4a') === before) bad.push('no bench, and the same day');
  await tap(by('Undo'), 'undo, the bench back');
  if (await plan('u4a') !== before) bad.push(`undone, the day is another: ${await plan('u4a')}`);
  const wide = await p.evaluate('document.documentElement.scrollWidth - innerWidth');
  if (wide > 0) bad.push(`${wide} px wider than the screen`);
  return { bad, took };
}

export const liftGearScenario = {
  name: 'a lifter changes their gear, and sees what it does to the lifts first',
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(MADE_UP(Date.now())))})` });
    const { bad, took } = await walk(p, base);
    if (bad.length) throw new Error(bad.join('\n'));
    return JSON.stringify(took);
  },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  (async () => { // run.mts loads this file too, so nothing here may hold it up
  const { Cdp, findChrome, launch, serve } = await import('./run.mts');
  const { deviceOf } = await import('../look/shots.mts');
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', 'out'));
  mkdirSync(out, { recursive: true });
  const site = await serve(resolve(opt('--root', fileURLToPath(new URL('../../', import.meta.url)))));
  const browser = await launch(findChrome());
  const cdp = await Cdp.open(browser.ws);
  try {
    for (const size of opt('--size', '412x785,laptop').split(',')) {
      const p = await cdp.page(deviceOf(size));
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(MADE_UP(Date.now())))})` });
      const r = await walk(p, site.url, { shot: async (name) => writeFileSync(join(out, `${name}.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')) });
      console.log(size, JSON.stringify(r, null, 1));
      if (r.bad.length || p.errors.length) { process.exitCode = 1; console.log(p.errors); }
      await p.close();
    }
  } finally { await browser.stop(); site.close(); }
  })();
}
