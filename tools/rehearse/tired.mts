#!/usr/bin/env node
/**
 * A walk through a workout written as a list of steps, on this checkout or on the live site: after every step what the coach said, what the
 * screen shows (its words, and any that are cut or lie over one another), and what is saved. For the things a tired lifter does that no other
 * walk tries: a weight said at any moment, a vague answer, a long talk, Back, a reload. PRETEND: the lifter, the ear and the voice are made up.
 *
 *   node tools/look/ask.mts run tools/rehearse/tired.mts --out "{out}" --size laptop,phone,1873x1079 --url <the live site> --steps '<JSON>'     (needs a browser)
 *   ... --solid: the 3D lifter in the pictures, drawn by the processor and only when a picture is taken     --days 24: how long the lifter has been at it
 *
 * A step: {say, wait}  {run: seconds}  {until: "set|rest|held|ready|end", max}  {tap: "#sel"}  {reload: true}  {back: true}  {js: "..."}  {set: n}: so many plain
 * sets by voice, "ready", the reps, "done"  {all: true}: the rest of the workout that way  {mic: "on|off"}. pic: a name, for a picture after it; note: anything.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mts';
import { CUT } from '../e2e/words.mts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { worldSource } from './world.ts';

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'tired')), steps = JSON.parse(opt('--steps', '[{"all":true}]')), solid = a.includes('--solid');
mkdirSync(out, { recursive: true });
const SIZES = {
  laptop: { device: { ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } }, seat: 'mac' },
  phone: { device: { ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 2 } }, seat: 'phone' },
};

/** Page code: the graphics card draws only while a picture is taken. */
const SKIP = `{ const g = WebGL2RenderingContext.prototype; window.drawIt = false; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'clear']) { const real = g[n]; g[n] = function (...o) { if (window.drawIt) real.apply(this, o); }; } }`;
const MODULE = (path) => `import(new URL('${path}', document.baseURI).href)`;
/** Page code: the words in sight, and where the workout stands. */
const SEEN = `(() => { const shown = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.opacity === '0' || s.clipPath === 'inset(50%)') return false; } return e.getClientRects().length > 0; };
  const top = [...document.querySelectorAll('main section, main [role=dialog], main [role=alertdialog]')].filter((e) => shown(e) && !e.hidden).at(-1) ?? document.querySelector('main'), said = [], w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) if (t.data.trim() && shown(t.parentElement)) { const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) said.push(t.data.trim()); }
  const live = document.getElementById('live'); return { top: top.id, stage: live.hidden ? 'none' : live.dataset.screen + (live.dataset.held === 'true' ? ' held' : ''), words: said.join(' | '), bar: (document.getElementById('buddy-bar')?.innerText ?? '').replace(/\\s*\\n\\s*/g, ' | '), y: Math.round(scrollY), at: location.pathname.split('/').pop() + location.search + location.hash }; })()`;
/** Page code: what is saved: the open workout, or the newest finished one. */
const KEPT = `(async () => { const { K, records } = await ${MODULE('src/saved.js')}; const row = (r) => [r.ex, r.reps, r.weight, 'left ' + r.rir].join(' '); const o = JSON.parse(localStorage.getItem(K.liftOpen) ?? 'null')?.session; const done = (await records('lift').all()).sort((x, y) => (x.id > y.id ? 1 : -1)); const st = o && o.steps[o.phase === 'rest' ? o.i + 1 : o.i];
  return { open: o ? { phase: o.phase, i: o.i, of: o.steps.length, next: st ? [st.kind, st.ex, st.reps, st.weight].join(' ') : null, log: o.log.map(row) } : null, finished: done.length, last: (done.at(-1)?.log ?? []).filter((r) => r.kind === 'work').map(row), lifts: JSON.stringify(JSON.parse(localStorage.getItem(K.strength) ?? '{}').lifts ?? {}) }; })()`;
const STAGE = `(() => { const l = document.getElementById('live'); return l.hidden ? 'end' : l.dataset.held === 'true' ? 'held' : l.dataset.screen; })()`;

const site = await serve(), base = opt('--url', site.url), browser = await launch(findChrome(), { solid }), cdp = await Cdp.open(browser.ws), began = Date.now();
if (opt('--url')) console.log(`live: ${await (await fetch(`${base}version.json`)).text()}`);

async function walk(size) {
  const own = /^(\d+)x(\d+)$/.exec(size), { device, seat } = own ? { device: { ...SIZES.laptop.device, metrics: { ...SIZES.laptop.device.metrics, width: Number(own[1]), height: Number(own[2]) } }, seat: 'mac' } : SIZES[size], p = await cdp.page(device), rows = [];
  let n = 0, said = 0, heardAt = 0;
  const sec = () => p.evaluate('rehearsal.sec()'), run = (s) => p.evaluate(`rehearsal.run(${Math.round(s * 1000)})`);
  const write = (row) => { rows.push(row); writeFileSync(join(out, `${size}.json`), `${JSON.stringify({ size, rows, errors: p.errors }, null, 1)}\n`); };
  const open = async () => {
    await p.go(`${base}strength.html${solid ? '?lifter=3d-any' : ''}`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page', 40000);
    await run(2);
    said = 0;
  };
  const lately = async () => { const s = await p.evaluate(`rehearsal.says.slice(${said}).map((x) => ({ at: x.at, text: x.text, cut: x.cut }))`); said += s.length; return s.map((x) => `${((x.at - heardAt) / 1000).toFixed(1)} s: ${x.text}${x.cut ? ' (CUT OFF)' : ''}`); };
  const picture = async (name) => {
    await p.evaluate('rehearsal.held = true');
    if (solid) await p.evaluate('window.drawIt = true, rehearsal.run(260).then(() => { window.drawIt = false; })');
    n += 1;
    const file = `${size}-${String(n).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`;
    writeFileSync(join(out, file), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    await p.evaluate('rehearsal.held = false');
    return file;
  };
  const until = async (what, max = 200) => { for (let s = 0; s < max; s += 0.5) { if (what.split('|').includes(await p.evaluate(STAGE))) return true; await run(0.5); } return false; };
  const say = async (text) => { heardAt = await p.evaluate('rehearsal.now()'); const lost = await p.evaluate('rehearsal.ear.lost.length'); await p.evaluate(`rehearsal.ear.say(${JSON.stringify(text)})`); await run(text.split(' ').length * 0.33 + 0.45); heardAt = await p.evaluate('rehearsal.now()'); return (await p.evaluate('rehearsal.ear.lost.length')) - lost; };
  /** One plain set by voice: how often "ready" and "done" had to be said is written down. */
  const plain = async () => {
    const tries = { ready: 0, done: 0 }, from = await sec();
    if (!(await until('rest|ready|held|end|set', 5)) || (await p.evaluate(STAGE)) === 'end') return null;
    while ((await p.evaluate(STAGE)) !== 'set' && tries.ready < 6) {
      if ((await p.evaluate(STAGE)) === 'end') return null;
      if (tries.ready === 0) await until('held|set|end', 160);
      if ((await p.evaluate(STAGE)) === 'set') break;
      tries.ready += 1; await say('ready'); await until('set|end', 12);
    }
    const reps = Number(/(\d+)\+? reps/.exec(await p.evaluate(`document.getElementById('target').textContent`))?.[1] ?? 10), go = await sec();
    await run(reps * 3.2 + 9);
    while ((await p.evaluate(STAGE)) === 'set' && tries.done < 6) { tries.done += 1; await say('done'); await run(2.5); }
    return { tries, reps, lift: await p.evaluate(`document.getElementById('exercise').textContent`), waited: go - from };
  };

  await finishOn(p, base, seedOf({ days: Number(opt('--days', 24)) }), { size: seat, open: true });
  await p.evaluate(`(async () => { const { K } = await ${MODULE('src/saved-keys.js')}; localStorage.removeItem(K.liftOpen); })()`);
  await p.send('Emulation.setDeviceMetricsOverride', device.metrics);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true); ${worldSource({})};${solid ? SKIP : ''}` });
  await p.go(`${base}apps.html`);
  await open();
  if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.evaluate(`document.getElementById('buddy-row').click()`);
  for (const step of steps) {
    const row: { step: typeof step, lost?: number, came?: boolean, there?: number, got?: number, sets?: object[], coach?: number, screen?: number, saved?: number, sec?: number, words?: number, pic?: string, error?: string } = { step };
    try {
      heardAt = await p.evaluate('rehearsal.now()');
      if (step.say) { const lost = await say(step.say); if (lost) row.lost = lost; await run(step.wait ?? 4); }
      else if (step.run) await run(step.run);
      else if (step.until) row.came = await until(step.until, step.max);
      else if (step.tap) { row.there = await p.evaluate(`Boolean(document.querySelector(${JSON.stringify(step.tap)})?.checkVisibility())`); await p.tap(step.tap); await run(step.wait ?? 2); }
      else if (step.js) { row.got = await p.evaluate(step.js); await run(step.wait ?? 1); }
      else if (step.back) { await p.evaluate('history.back()'); await new Promise((r) => setTimeout(r, 900)); await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the page after Back'); await run(2); }
      else if (step.reload) { await p.go(`${base}apps.html`); await open(); }
      else if (step.set || step.all) { row.sets = []; for (let k = 0; k < (step.set ?? 60); k += 1) { const s = await plain(); if (!s) break; row.sets.push(s); } }
      row.coach = await lately();
      row.screen = await p.evaluate(SEEN);
      row.saved = await p.evaluate(KEPT);
      row.sec = await sec();
      const bad = await p.evaluate(CUT('main'));
      if (bad.length) row.words = bad;
      if (step.pic) row.pic = await picture(step.pic);
    } catch (e) { row.error = String(e.message ?? e); }
    write(row);
    console.log(`${size} ${rows.length}/${steps.length} ${Math.round((Date.now() - began) / 1000)} s ${row.error ?? ''}`);
  }
}
try { await Promise.all(opt('--size', 'laptop,phone').split(',').map(walk)); } finally { await browser.stop(); site.close(); }
process.exit(0); // the browser's socket would keep it waiting
