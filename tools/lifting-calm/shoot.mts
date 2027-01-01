#!/usr/bin/env node
/**
 * Pictures and counts of today's Lifting start page and the versions beside it, by one camera: node tools/look/ask.mts run tools/lifting-calm/shoot.mts --out "{out}" --from <branch>
 *   --only wall,rail   some versions   --states workout,rest   some days   --size laptop,tv,phone   --press pull  after presses, in order: a day's number, or pull, large3   --line "words"  the one quiet line   --now  today's page too
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { deviceOf } from '../look/shots.mts';
import { STATES, savedOf, worldOf } from './days.mts';
import { type Version, pageOf } from './versions.mts';

type Page = { send: (what: string, o: object) => Promise<unknown>, go: (url: string) => Promise<unknown>, waitFor: (js: string, why: string) => Promise<unknown>, evaluate: (js: string) => Promise<string>, shot: (o: object) => Promise<{ data: string }>, close: () => Promise<unknown>, errors: string[] };
type Chrome = { page: (device: object) => Promise<Page> };

const ROOT = resolve(import.meta.dirname, '../..');
const a = process.argv.slice(2), opt = (f: string, d: string) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'out')), list = (f: string, d: string) => opt(f, d).split(',').filter(Boolean);

/** What is on the screen: its words, its smallest letters, what wraps, what runs out of its box, what can be pressed and how small that gets. */
const count = `(() => {
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  document.head.insertAdjacentHTML('beforeend', '<style>* { pointer-events: auto !important; }</style>'); // what is hidden under something or cut off is found by pointing at it
  const zoom = (e) => e.currentCSSZoom ?? 1, shown = (p, b) => document.elementsFromPoint(Math.min(innerWidth - 1, (b.left + b.right) / 2), Math.min(innerHeight - 1, (b.top + b.bottom) / 2)).includes(p);
  const texts = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());) { const p = t.parentElement, s = t.textContent.trim(); if (!s || !seen(p) || p.closest('script,style,option,select')) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(), lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    if (b.width < 2 || b.height < 2 || b.top >= innerHeight || b.bottom <= 0 || b.left >= innerWidth) continue;
    const c = getComputedStyle(p); if (c.clipPath !== 'none' || p.closest('.st-off') || !shown(p, b)) continue;
    texts.push({ s, px: Math.round(parseFloat(c.fontSize) * zoom(p) * 10) / 10, lines, out: b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1 }); }
  const press = [...document.querySelectorAll('button,a,select,summary,input')].filter((e) => seen(e) && !e.disabled).map((e) => { const b = e.getBoundingClientRect(); return { w: b.width, h: b.height, top: b.top, say: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 40) }; }).filter((b) => b.w > 1 && b.h > 1 && b.top < innerHeight);
  const words = texts.flatMap((t) => t.s.split(/\\s+/)).filter((w) => /[a-z0-9]/i.test(w));
  return JSON.stringify({ words: words.length, smallest: Math.min(...texts.map((t) => t.px)), small: texts.filter((t) => t.px === Math.min(...texts.map((x) => x.px))).slice(0, 3).map((t) => t.s), wraps: texts.filter((t) => t.lines > 1).map((t) => t.s), out: texts.filter((t) => t.out).map((t) => t.s),
    press: press.length, low: press.filter((b) => Math.min(b.w, b.h) < 40).map((b) => b.say), scroll: document.documentElement.scrollHeight > innerHeight + 2, text: words.join(' ') });
})()`;

mkdirSync(out, { recursive: true });
const tmp = join(ROOT, 'tools/lifting-calm/made');
mkdirSync(tmp, { recursive: true });
const versions = list('--only', 'side,stage') as Version[], states = list('--states', 'workout,rest') as (keyof typeof STATES)[], sizes = list('--size', 'laptop,phone'), press = opt('--press', '');
const jobs: { name: string, path: string, size: string, state: keyof typeof STATES, press: string }[] = [];
for (const state of states) {
  for (const v of versions) writeFileSync(join(tmp, `${v}-${state}.html`), pageOf(v, (pulled) => worldOf(state, pulled), opt('--line', '')));
  for (const size of sizes) for (const v of [...(a.includes('--now') ? ['now'] : []), ...versions]) jobs.push({ name: `${v}-${state}${press && v !== 'now' ? `-after-${press.replaceAll('+', '-')}` : ''}-${size}`, path: v === 'now' ? 'strength.html' : `tools/lifting-calm/made/${v}-${state}.html`, size, state, press: v === 'now' ? '' : press });
}
const site = await serve(ROOT), browser = await launch(findChrome()) as { ws: string, stop: () => Promise<void> }, cdp = await Cdp.open(browser.ws) as Chrome, rows: object[] = [];
try {
  for (const j of jobs) {
    const p = await cdp.page(deviceOf(j.size));
    const clock = `{ const T = ${STATES[j.state].now} - Date.now(), D = Date; globalThis.Date = class extends D { constructor(...x) { super(...(x.length ? x : [D.now() + T])); } static now() { return D.now() + T; } }; }`;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { ${clock} for (const [k, v] of Object.entries(${JSON.stringify(j.path === 'strength.html' ? savedOf(j.state) : {})})) localStorage.setItem(k, JSON.stringify(v)); }` });
    await p.go(`${site.url}${j.path}`);
    await p.waitFor("document.readyState === 'complete'", j.name);
    await new Promise((ok) => { setTimeout(ok, j.path === 'strength.html' ? 1600 : 500); });
    for (const at of j.press ? j.press.split('+') : []) { await p.evaluate(`document.querySelector('${/^\d$/.test(at) ? `[data-day="${at}"]` : at.startsWith('large') ? `[data-large="${at.slice(5)}"]` : '.open[data-pull], .ghost'}').click()`); await new Promise((ok) => { setTimeout(ok, 400); }); }
    rows.push({ name: j.name, ...JSON.parse(await p.evaluate(count)), errors: p.errors });
    writeFileSync(join(out, `${j.name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    await p.close();
  }
} finally { await browser.stop(); site.close(); rmSync(tmp, { recursive: true }); }
writeFileSync(join(out, 'counts.json'), JSON.stringify(rows, null, 1));
