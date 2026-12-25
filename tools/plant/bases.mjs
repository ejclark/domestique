#!/usr/bin/env node
/**
 * Good screens to damage: a made-up lifter's whole workout (the critics' own walk, tools/critic/scripts.mjs), with every new
 * moment kept as a page of its own that opens again without the app. Free: no model, about half a minute.
 *
 *   node tools/plant/bases.mjs <folder> [--day easy] [--minutes 40]
 *
 * Leaves <folder>/<nn>.html (the screen, its scripts out), bases.json (what each is) and walk.txt.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { worldSource } from '../rehearse/world.js';
import { LIFT } from '../critic/scripts.mjs';
import { looker } from '../critic/look.js';
import { toText } from '../critic/text.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DAY = Date.UTC(2035, 0, 1, 15);
export const SIZE = { width: 1512, height: 860 };

/** The owner's laptop server, with a stand-in for the coach's thinking. */
export async function laptop(root = ROOT) {
  const { createLocal } = await import(pathToFileURL(join(root, 'tools/local/serve.mjs')).href);
  const port = 30000 + Math.floor(Math.random() * 20000);
  const say = 'Here I answer you in my own words.';
  const local = createLocal({ root, port, practice: true, keeper: { save: async () => ({ kept: [], open: false }) }, ask: async () => ({ text: JSON.stringify({ say, sets: [], weight: 'same', act: 'none', feedback: false }), parts: { allMs: 1900 } }) });
  await local.listen();
  return { url: `http://localhost:${port}/`, close: () => { local.server.closeAllConnections(); local.server.close(); } };
}

/** The workout is watched on a dark TV, whatever the computer is set to (settled Dec 24). */
export const dark = (p) => p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });

/** The page as it stands, able to open again without its scripts. */
const FREEZE = `(() => { const d = document.documentElement.cloneNode(true); for (const e of d.querySelectorAll('script, link[rel=manifest], #critic-code')) e.remove(); return '<!doctype html>' + d.outerHTML; })()`;
/** What stands where, in the app's own names. */
const ABOUT = `(() => { const l = document.getElementById('live'); const t = (id) => (document.getElementById(id)?.checkVisibility() ? document.getElementById(id).textContent.replace(/\\s+/g, ' ').trim() : ''); return l.checkVisibility() ? { screen: l.dataset.screen, count: l.dataset.count ?? '', lift: t('exercise'), label: t('label'), target: t('target'), next: t('next'), clock: t('clock') } : { screen: document.querySelector('[role=dialog]:not([hidden])')?.id || (document.querySelector('.st-goflash') ? 'go' : 'page') }; })()`;

/** @param {{out: string, day?: string, minutes?: number, inject?: string, pictures?: boolean}} o inject: page code put in before the app (faults-walk.mjs); pictures: a photo of each moment too */
/**
 * Runs in the page: the whole workout as one short row for each thing it was busy with (a set, a rest), going only by what can
 * be seen (clipped-away words for screen readers don't count) and heard.
 */
function beats() {
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('.st-off') && [...e.getClientRects()].some((r) => r.width > 2 && r.height > 2);
  const read = (id) => {
    const e = [...document.querySelectorAll(`#${id}`)].find(seen);
    if (!e) return '';
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.trim() && seen(n.parentElement)) out.push(n.data.trim());
    return out.join(' ').replace(/\s+/g, ' ');
  };
  const list = window.plantBeats = [];
  let now = null, said = 0, from = null;
  setInterval(() => {
    const live = [...document.querySelectorAll('#live')].find(seen);
    from ??= rehearsal.now();
    const at = Math.round((rehearsal.now() - from) / 1000);
    const buttons = [...document.querySelectorAll('button')].filter((b) => seen(b) && !/^[−+]$/.test(b.textContent.trim())).map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent.replace(/\s+/g, ' ').trim() || b.getAttribute('aria-label')}@${Math.round((r.left / innerWidth) * 10)},${Math.round((r.top / innerHeight) * 10)}`; });
    const s = live ? { screen: live.dataset.screen, lift: read('exercise'), label: read('label'), target: read('target'), next: read('next'), clock: read('clock'), left: read('left'), cue: read('grip') || [...document.querySelectorAll('.st-pose-say')].filter(seen).map((e) => e.textContent).join('') || read('steps'), done: document.querySelectorAll('.st-mark[data-at=done]').length, of: document.querySelectorAll('.st-mark').length, logged: read('log-reps'), color: getComputedStyle(document.querySelector('#stage') ?? live).getPropertyValue('--mark-lime').trim() } : { screen: 'page', lift: '', label: [...document.querySelectorAll('h1,h2')].filter(seen).map((e) => e.textContent.trim()).slice(0, 3).join(' / '), target: '', next: '', clock: '' };
    const key = [s.screen, s.lift, (s.label ?? '').split(' · ')[0].replace(/^(Rest|Get set|Waiting)$/, ''), (s.next ?? '').slice(0, 24)].join('|');
    if (!now || now.key !== key) { now = { key, at, ...s, buttons, last: {}, says: [], clocks: [] }; list.push(now); }
    now.secs = at - now.at + 1;
    for (const k of ['label', 'target', 'clock', 'left', 'cue', 'next']) if (s[k] && s[k] !== now[k]) now.last[k] = s[k];
    if (s.logged) now.logged = s.logged;
    if (s.clock && now.clocks.at(-1)?.[1] !== s.clock) now.clocks.push([at, s.clock]);
    for (const b of buttons) if (!now.buttons.includes(b)) now.buttons.push(b);
    for (; said < rehearsal.says.length; said++) now.says.push([Math.round((rehearsal.says[said].at - from) / 1000) - now.at, rehearsal.says[said].text]);
  }, 1000);
}

export async function bases({ out, day = 'easy', minutes = 40, chrome = findChrome(), inject = '', pictures = false }) {
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  mkdirSync(out, { recursive: true });
  const site = await laptop();
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const rows = [], got = [];
  try {
    const p = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, ...SIZE, deviceScaleFactor: 1 } });
    await dark(p);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) sessionStorage.setItem('rehearsal:clock', sessionStorage.getItem('rehearsal:clock') ?? '${DAY}');${worldSource()}` });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${looker})()` });
    if (inject) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && top === window) { ${inject} }` });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) (${beats})()` });
    const sec = () => p.evaluate(`Math.round((rehearsal.now() - ${DAY}) / 1000)`);
    const take = async (why) => {
      await p.evaluate('rehearsal.held = true');
      await p.evaluate('looker.loaded()');
      const id = String(got.length + 1).padStart(2, '0');
      writeFileSync(join(out, `${id}.html`), await p.evaluate(FREEZE));
      if (pictures) writeFileSync(join(out, `${id}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      got.push({ id, s: await sec(), why, ...(await p.evaluate(ABOUT)) });
      rows.push({ s: await sec(), who: 'PICTURE', what: `${id}.png`, why });
    };
    const run = async (n, { until = 'false' } = {}) => { const g = await p.evaluate(`looker.pass(${n * 1000}, () => (${until}))`); rows.push(...g.rows); return g.stopped; };
    /** A set is long: one look in the middle of the count too. */
    const pass = async (n, o) => {
      if (n > 20 && !o && await p.evaluate(`document.getElementById('live')?.dataset.screen === 'set'`)) {
        const counted = `document.getElementById('live').dataset.count === 'finished' || document.getElementById('live').dataset.screen !== 'set'`;
        const half = `(() => { const m = /^(\\d+) ?\\/ ?(\\d+)/.exec(document.getElementById('target').textContent.trim()); return m && m[1] >= m[2] * 0.4; })() || ${counted}`;
        await run(100, { until: half });
        await take('in the middle of the set');
        await run(150, { until: counted }); // they lift with the count, both sides, and then say so
        return run(n === 150 ? 60 : 2);
      }
      return run(n, o);
    };
    const settle = () => p.evaluate(`rehearsal.held = true, rehearsal.run(Math.max(250, Math.ceil((rehearsal.now() - ${DAY}) / 10000) * 10000 - (rehearsal.now() - ${DAY})))`);
    const w = { p: Object.assign(Object.create(p), { go: (u) => p.go(u.replace('day=easy', `day=${day}`)) }), url: site.url, pass, take, add: (r) => rows.push(r), sec, settle, minutes, onLaptop: true };
    await LIFT(w);
    writeFileSync(join(out, 'beats.json'), JSON.stringify(await p.evaluate('window.plantBeats'), null, 1));
    const errors = await p.evaluate('rehearsal.errors');
    if (errors.length) console.error('page errors:', errors.slice(0, 3));
  } finally { await browser.stop(); site.close(); }
  rows.sort((a, b) => a.s - b.s);
  writeFileSync(join(out, 'bases.json'), `${JSON.stringify(got, null, 1)}\n`);
  writeFileSync(join(out, 'walk.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n'));
  writeFileSync(join(out, 'walk.txt'), toText(rows, SIZE));
  return got;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  bases({ out: resolve(a[0]), day: opt('--day', 'easy'), minutes: Number(opt('--minutes', 40)) }).then((g) => { for (const b of g) console.log(b.id, b.s, b.screen, b.count ?? '', '|', b.lift ?? '', '|', b.label ?? '', '|', b.target ?? '', '|', b.next ?? '', '|', b.why); process.exit(0); }, (e) => { console.error(e); process.exit(1); });
}
