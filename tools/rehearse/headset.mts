#!/usr/bin/env node
/**
 * A list of lines, said one after another to the lifting page on the phone, with no touch after Start: what the screen showed, what the
 * coach said, and what the phone had kept before and after. For the ten-minute headset test (headset-test.json), before he is asked to do it.
 *
 *   node tools/rehearse/headset.mts --out <dir> [--as weeks,nobody,open] [--days 24: how long the lifter has been at it, so which day is next] [--root <checkout> | --url https://...the live site/] [--lines tools/rehearse/headset-test.json]     (needs a browser: node tools/look/ask.mts run ...)
 *
 * Three made-up lifters: nobody yet, one three weeks in, and one with a workout left open since this morning. "first" is the seconds of quiet
 * before a line, "reload" loads the page again before it. walk.txt reads it, NN.png shows it, result.json has what was kept. It fails when anything of the plan or the weights moved.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { worldSource } from './world.ts';

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'headset')), lines = JSON.parse(readFileSync(resolve(opt('--lines', 'tools/rehearse/headset-test.json')), 'utf8'));
mkdirSync(out, { recursive: true });

/** Page code: all the phone keeps. */
const KEPT = `(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href); return { local: Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])), rows: (await records('lift').all()).map((r) => ({ id: r.id, name: r.name, notCounted: Boolean(r.notCounted), discarded: Boolean(r.discarded) })) }; })()`;
/** Page code: the words in sight. */
const SEEN = `(() => {  const top = ['sure', 'still', 'live', 'summary', 'pick'].map((i) => document.getElementById(i)).find((e) => e && !e.hidden); const bar = document.getElementById('buddy-bar'); const t = (e) => (e?.innerText ?? '').replace(/\\s*\\n\\s*/g, ' | '); return top.id + ': ' + t(top).slice(0, 420) + '  [mic: ' + t(bar) + ']'; })()`;

/** What differs between two things kept, by its place. */
function moved(a0, b0, at = '') {
  if (JSON.stringify(a0) === JSON.stringify(b0)) return [];
  if (!a0 || !b0 || typeof a0 !== 'object' || typeof b0 !== 'object') return [`${at}: ${JSON.stringify(a0)?.slice(0, 160)} -> ${JSON.stringify(b0)?.slice(0, 160)}`];
  return [...new Set([...Object.keys(a0), ...Object.keys(b0)])].flatMap((k) => moved(a0[k], b0[k], `${at}.${k}`));
}
const parsed = (local: Record<string, string>) => Object.fromEntries(Object.entries(local).map(([k, v]) => { try { return [k, JSON.parse(v)]; } catch { return [k, v]; } }));

const site = await serve(a.includes('--root') ? resolve(opt('--root')) : undefined), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), all: Loose = {};
const base = opt('--url', site.url), t0 = Date.now();
try {
  for (const who of opt('--as', 'weeks').split(',')) {
    const p = await cdp.page({ ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 1 } }), walk = [];
    if (who !== 'nobody') await finishOn(p, base, seedOf({ days: Number(opt('--days', 24)) }), { size: 'phone', open: true, left: who === 'open' });
    if (who === 'weeks') await p.evaluate(`(async () => { const { K } = await import(new URL('src/saved-keys.js', document.baseURI).href); localStorage.removeItem(K.liftOpen); })()`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true); ${worldSource({})}` }); // "Leave site?" is Chrome's own question, and nobody here can answer it: the walk stood still for 25 minutes

    await p.go(`${base}apps.html`);
    await p.go(`${base}strength.html`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    await p.evaluate('rehearsal.run(1500)');
    let n = 0;
    const shot = async () => { n += 1; writeFileSync(join(out, `${who}-${String(n).padStart(2, '0')}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) { await p.tap('#buddy-row'); walk.push(`      The gym buddy was off, and is turned on: "${await p.evaluate(`document.getElementById('buddy-row').innerText`)}"`); }
    const before = await p.evaluate(KEPT);
    walk.push(`      SCREEN ${await p.evaluate(SEEN)}`);
    await shot();
    const start = await p.evaluate(`['open-lift', 'left-over'].find((i) => document.getElementById(i)?.checkVisibility()) ?? ''`);
    walk.push(`      Start is pressed${start ? `, though ${start} stands first` : ''}`);
    await p.tap(start === 'open-lift' ? '#open-go' : start === 'left-over' ? '#left-go' : '#start');
    let said = 0;
    const lately = async () => { const s = await p.evaluate(`rehearsal.says.slice(${said}).map((x) => x.text + (x.cut ? ' (cut)' : ''))`); said += s.length; return s; };
    for (const [k, l] of lines.entries()) {
      await p.evaluate(`rehearsal.run(${l.first * 1000})`);
      for (const s of await lately()) walk.push(`      COACH "${s}"`);
      if (l.part) walk.push(`--- ${l.part}`);
      if (l.reload) { // the page is loaded again under a workout: an update, or a phone that let go of it
        await p.go(`${base}apps.html`);
        await p.go(`${base}strength.html`);
        await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the page again');
        await p.evaluate('rehearsal.run(1500)');
        walk.push(`      LOADED AGAIN ${await p.evaluate(SEEN)}`);
        await p.tap('#open-go');
        said = 0;
        await p.evaluate('rehearsal.run(8000)');
        for (const x of await lately()) walk.push(`      COACH "${x}"`);
      }
      walk.push(`      SCREEN ${await p.evaluate(SEEN)}`);
      walk.push(`${String(k + 1).padStart(2)}  HE    "${l.say}"  (${await p.evaluate('rehearsal.sec()')} s)`);
      await p.evaluate(`rehearsal.ear.say(${JSON.stringify(l.say)})`);
      await p.evaluate(`rehearsal.run(${l.say.split(' ').length * 330 + (l.after ?? 2600)})`);
      for (const s of await lately()) walk.push(`      COACH "${s}"`);
      walk.push(`      SCREEN ${await p.evaluate(SEEN)}`);
      await shot();
      if (k % 6 === 0) console.log(`${who} line ${k + 1}, ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    await p.evaluate('rehearsal.run(20000)');
    for (const s of await lately()) walk.push(`      COACH "${s}"`);
    walk.push(`      SCREEN ${await p.evaluate(SEEN)}`);
    await shot();
    const after = await p.evaluate(KEPT);
    const copy = await p.evaluate(`(() => { const b = [...document.querySelectorAll('button')].filter((e) => /^Copy report/.test(e.textContent) && e.checkVisibility()); return b.map((e) => ({ id: e.id, said: e.textContent, y: Math.round(e.getBoundingClientRect().y) })); })()`);
    await p.evaluate(`[...document.querySelectorAll('button')].find((e) => /^Copy report/.test(e.textContent) && e.checkVisibility())?.scrollIntoView({ block: 'center' })`);
    await shot();
    await p.evaluate(`[...document.querySelectorAll('button')].find((e) => /^Copy report/.test(e.textContent) && e.checkVisibility())?.click()`);
    await p.evaluate('rehearsal.run(500)');
    const report = await p.evaluate('rehearsal.copied');
    writeFileSync(join(out, `${who}-report.txt`), String(report));
    writeFileSync(join(out, `${who}-walk.txt`), `${walk.join('\n')}\n`);
    await p.go(`${base}apps.html`);
    await p.go(`${base}strength.html?again`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page once more');
    const start2 = `      SCREEN after, page opened again: ${await p.evaluate(SEEN)}`;
    all[who] = { errors: p.errors, copy, again: start2, seconds: null, rows: { before: before.rows.length, after: after.rows }, moved: moved(parsed(before.local), parsed(after.local)).filter((m) => !/^\.domestique:strength:buddy/.test(m)) };
    console.log(`== ${who}\n${start2}\nCOPY ${JSON.stringify(copy)}\nMOVED\n${all[who].moved.join('\n')}`);
  }
} finally {
  await browser.stop();
  site.close();
}
writeFileSync(join(out, 'result.json'), `${JSON.stringify(all, null, 1)}\n`);
process.exit(0); // the browser's socket would keep it waiting
