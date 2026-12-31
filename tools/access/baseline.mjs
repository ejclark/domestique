#!/usr/bin/env node
/**
 * Where our screens stand (Dec 31, 2026). Two walks: axe at every stop the release's own walks make, on a phone and a laptop; and the ten screens a person opens most, by keyboard alone.
 *   node tools/look/ask.mjs run tools/access/baseline.mjs --out "{out}" --what axe|keys [--device all] [--only words]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, e2e, findChrome, launch, serve } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mjs';
import { axeOn, axeSource } from './axe.mjs';
import { boxOf, controlsOf, focused, on, pause, press, tabWalk, tree } from './keys.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const phone = { ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 1 } };
const mac = { ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } };
const week = JSON.parse(readFileSync(join(ROOT, 'tools/look/lifting-week.json'), 'utf8'));
const strength = `document.documentElement.dataset.ready === 'strength'`, complete = `document.readyState === 'complete'`;
/** What a person opens, and how to get there. */
export const SCREENS = [
  { id: 'front door', at: 'index.html', ready: complete },
  { id: 'today', at: 'today.html', ready: complete },
  { id: 'lifting, first screen', at: 'strength.html?day=u4a', ready: strength },
  { id: 'lifting, plan settings', at: 'strength.html#settings', ready: `${strength} && !document.getElementById('settings-panel').hidden` },
  { id: 'lifting, progress', at: 'strength.html#progress', ready: strength },
  { id: 'lifting, in a workout', at: 'strength.html?day=u4a', ready: strength, then: `document.getElementById('start').click()`, rest: 5000 },
  { id: 'ride, start', at: 'ride.html', ready: `${complete} && Boolean(document.getElementById('demo'))` },
  { id: 'ride, riding the demo', at: 'ride.html', ready: `${complete} && Boolean(document.getElementById('demo'))`, then: `document.getElementById('demo').click()`, rest: 6000 },
  { id: 'devices', at: 'devices.html', ready: complete },
  { id: 'dinner', at: 'dinner.html', ready: complete },
];

/** One screen, open and settled. */
async function open(cdp, site, s, device) {
  const p = await cdp.page(device);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) for (const [k, v] of Object.entries(${JSON.stringify(week)})) if (!localStorage.getItem(k)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));` });
  await p.go(`${site.url}${s.at}`);
  await p.waitFor(s.ready, s.id, 30000);
  await pause(1200);
  if (s.then) { await p.evaluate(s.then, { userGesture: true }); await pause(s.rest ?? 1000); }
  return p;
}

const flat = (t) => t.replace(/\s+/g, ' ').trim().toLowerCase();
async function keysOn(cdp, site, s, device) {
  let p = await open(cdp, site, s, device);
  const all = controlsOf(await tree(p)), drawn = [];
  for (const c of all) { const box = await boxOf(p, c.dom).catch(() => null); if (box) drawn.push({ ...c, box, words: flat(await on(p, c.dom, `function () { const e = this.nodeType === 1 ? this : this.parentElement; return (e.innerText || [...(e.labels ?? [])].map((l) => l.innerText).join(' ') || ''); }`).catch(() => '') ?? '') }); }
  const stops = await tabWalk(p);
  /* which of the drawn ones Tab met: marked by the walk */
  const met = []; for (const c of drawn) c.key = await on(p, c.dom, 'function () { return (this.nodeType === 1 ? this : this.parentElement)?.__key ?? null; }').catch(() => null);
  for (const c of drawn) if (!c.key) met.push(c);
  await p.close();
  /* press each of the first twelve with Enter (Space for a tick), and ask where the place went */
  const pressed = [];
  for (const [i, f] of stops.slice(0, 12).entries()) {
    if (f.tag === 'a' || /text|number|search/.test(f.type)) continue;
    p = await open(cdp, site, s, device);
    try {
      await p.evaluate(`(() => { document.activeElement?.blur?.(); scrollTo(0, 0); })()`);
      for (let n = 0; n <= i; n += 1) await press(p, 'Tab');
      const before = await focused(p), url = await p.evaluate('location.pathname');
      const sheets = `[...document.querySelectorAll('dialog[open], [role=dialog], [role=alertdialog]')].filter((e) => e.checkVisibility()).length`;
      const were = await p.evaluate(sheets);
      await press(p, /checkbox|radio/.test(before?.type ?? '') || before?.tag === 'summary' ? 'Space' : 'Enter');
      await pause(700);
      if (await p.evaluate('location.pathname') !== url) { pressed.push({ say: before?.say, went: 'to another page' }); continue; }
      const after = await focused(p), now = await p.evaluate(sheets), r = { say: before?.say, tag: before?.tag, id: before?.id, lost: !after, opened: now > were };
      if (r.opened) {
        r.inside = Boolean(after?.dialog);
        let out = 0; for (let n = 0; n < 12; n += 1) { await press(p, 'Tab'); const f2 = await focused(p); if (f2 && !f2.dialog) out += 1; }
        r.leaks = out;
        await press(p, 'Escape'); await pause(500);
        r.escape = (await p.evaluate(sheets)) <= were;
        r.back = r.escape ? (await focused(p))?.say === before?.say : null;
      }
      pressed.push(r);
    } catch (e) { pressed.push({ say: f.say, error: e.message.slice(0, 120) }); } finally { await p.close(); }
  }
  return { controls: drawn.map(({ role, name, box, words, state, key }) => ({ role, name, words, w: Math.round(box.w), h: Math.round(box.h), state, tabbed: Boolean(key) })), missed: met.map((c) => `${c.role} "${c.name}"`), stops: stops.map(({ tag, id, cls, say, ring, under, shown, w, h }) => ({ tag, id, cls, say, ring, under, shown, w: Math.round(w), h: Math.round(h) })), pressed };
}

async function main() {
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', 'out')); mkdirSync(out, { recursive: true });
  if (opt('--what') === 'axe') {
    const source = axeSource(), looks = []; let ms = 0;
    const seen = new Set();
    const look = async (p, where) => { const t = Date.now(), d = await p.evaluate('innerWidth'); looks.push({ where, wide: d, faults: await axeOn(p, source) }); ms += Date.now() - t; seen.add(where); };
    const r = await e2e({ only: opt('--only'), device: opt('--device'), look });
    writeFileSync(join(out, 'axe.json'), JSON.stringify({ ms, failed: r.results.filter((x) => !x.ok).map((x) => `${x.name}: ${String(x.why).slice(0, 200)}`), looks }));
    console.log(`${looks.length} looks, ${looks.reduce((n, l) => n + l.faults.length, 0)} faults, ${(ms / 1000).toFixed(1)} s of asking, the whole run ${(r.ms / 1000).toFixed(0)} s, ${r.results.filter((x) => !x.ok).length} walks failed`);
    return;
  }
  const site = await serve(ROOT), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), source = axeSource(), all = [];
  try {
    const todo = SCREENS.filter((s) => !opt('--only') || s.id.includes(opt('--only'))).flatMap((s) => [[s, 'phone', phone], [s, 'laptop', mac]]);
    await Promise.all(Array.from({ length: 4 }, async () => { for (let t = todo.shift(); t; t = todo.shift()) {
      const [s, size, device] = t;
      try {
        const p = await open(cdp, site, s, device); const faults = await axeOn(p, source); await p.close();
        all.push({ screen: s.id, size, faults, ...(await keysOn(cdp, site, s, device)) }); console.log(`${s.id}, ${size}: done`);
      } catch (e) { all.push({ screen: s.id, size, error: e.message }); console.log(`${s.id}, ${size}: ${e.message}`); }
    } }));
    writeFileSync(join(out, 'keys.json'), JSON.stringify(all));
  } finally { cdp.ws.close(); await browser.stop(); site.close(); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
