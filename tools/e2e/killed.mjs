#!/usr/bin/env node
/**
 * The browser is killed, with everything it still held, a moment after somebody said something (ADR 0120): is the line on the device when the page opens again, or in
 * their account? The page can't answer this about itself. localStorage has a line the moment it is written, but Chrome puts it on the disk later, in its own time.
 *
 *   node tools/e2e/killed.mjs [--times 3] [--after 0,1,3,8,15,30] [--of lift,ride] [--out <dir>]     (by hand, through tools/look/ask.mjs)
 *
 * Real browser, real server on this computer, made-up rider. It gets the page going fast, lets it run at the usual pace for a while (Chrome's own waiting depends on it), says
 * one line, and kills every process of the browser so many seconds later. Then the same browser opens the same page, with the signal gone, so what is there was on the disk.
 * Dec 29, before a line was put on the disk by itself (words-safe.js): 30 of 30 killed within 15 s were gone, 0 of 6 after 30 s.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { serveHome } from '../home/stand-in.mjs';
import { worldSource } from '../rehearse/world.js';
import { rider } from '../rehearse/rider.js';
import { findChrome, launch, serve, Cdp } from './run.mjs';
import { PRIMARY } from './devices.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LINE = 'the clock is hard to read from down here';
const LOG = { lift: 'domestique:strength:buddy', ride: 'ride-coach:talk-log' };
const has = (kind) => `(localStorage.getItem('${LOG[kind]}') ?? '').includes('${LINE}')`;
/** At the usual pace before the line is said: a page that has just begun is put on the disk sooner than one that has been going. */
const PACE_MS = 30_000;

const GO = {
  lift: async (p, base, setup) => {
    await p.go(`${base}strength.html`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    await p.evaluate(`${setup}; localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } }))`);
    await p.go(`${base}strength.html?go`);
    await p.waitFor(`location.search === '?go' && document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page again');
    await p.tap('#start');
    for (let i = 0; i < 20 && (await p.evaluate(`document.getElementById('live').dataset.screen`)) !== 'set'; i += 1) await p.evaluate(`rehearsal.ear.say(document.getElementById('ask-box').hidden ? 'ready' : 'no'), rehearsal.run(4000)`);
  },
  ride: async (p, base, setup) => {
    const ready = `window.started === true && window.rehearsal`;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('domestique:booted', () => { window.started = true; })` });
    await p.go(`${base}ride.html`);
    await p.waitFor(ready, 'the ride page');
    await p.evaluate(`${setup}; localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } }))`);
    await p.go(`${base}ride.html?go`);
    await p.waitFor(`location.search === '?go' && ${ready}`, 'the ride page again');
    await p.evaluate('rehearsal.run(1500)');
    await p.evaluate(`document.getElementById('setup-bike')?.click(); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0`);
    for (const kind of ['hr', 'power']) { await p.tap(`#connect-${kind}`); await p.evaluate('rehearsal.run(2500)'); }
    await p.tap('#start');
    await p.evaluate(`(${rider})({ min: 3, answers: [] })`);
    await p.evaluate(`rehearsal.ble.watts = 120`);
  },
};

/** One browser, one line. after: seconds from the line being heard to the kill; null: only the page dies, not the browser. */
export async function killedOnce({ kind, after, base, home, person, pace = PACE_MS }) {
  const profile = mkdtempSync(join(tmpdir(), 'domestique-killed-'));
  const chrome = findChrome();
  const where = { home: home.url, google: 'trial-client' };
  const begin = `localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('domestique:home-sign-in', ${JSON.stringify(JSON.stringify(person))})`;
  let browser = await launch(chrome, { profile });
  try {
    let cdp = await Cdp.open(browser.ws);
    let p = await cdp.page(PRIMARY, { kept: true });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.domestiqueHome = ${JSON.stringify(where)}; ${worldSource({ killed: true, home: home.url })}` });
    await GO[kind](p, base, begin);
    await sleep(pace);
    for (let i = 0; !(await p.evaluate(has(kind))); i += 1) {
      if (i > 8) throw new Error(`the ${kind} never heard the line: ${await p.evaluate(`JSON.stringify([document.body.dataset.riding, document.getElementById('live')?.dataset.screen, rehearsal.ear.open, rehearsal.ear.lost.slice(-5), (localStorage.getItem('${LOG[kind]}') ?? '').slice(-300)])`)}`);
      await p.waitFor('rehearsal.ear.open', 'the microphone', 30000);
      await p.evaluate(`void rehearsal.ear.say('${LINE}')`);
      await p.waitFor(has(kind), 'the line', 6000).catch(() => null);
    }
    const heard = Date.now();
    await sleep((after ?? 0) * 1000);
    if (after === null) { p.send('Page.crash').catch(() => {}); await sleep(1000); } else await browser.kill();
    const died = Date.now() - heard;
    cdp.ws.close();
    if (after === null) await browser.kill();
    await sleep(500);
    const online = home.db.prepare('SELECT body FROM notes WHERE person = ?').all(person.person).some((r) => String(r.body).includes(LINE));
    browser = await launch(chrome, { profile });
    cdp = await Cdp.open(browser.ws);
    p = await cdp.page(PRIMARY, { kept: true });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.domestiqueHome = ${JSON.stringify(where)}; ${worldSource({})}` }); // the home can't be reached: the signal is gone
    await p.go(`${base}${kind === 'lift' ? 'strength' : 'ride'}.html?back`);
    const device = await p.waitFor(has(kind), 'the line, after the page opened again', 10000).then(() => true, () => false);
    cdp.ws.close();
    return { kind, after, died, device, online, lost: !device && !online };
  } finally {
    await browser.kill();
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/** @param {{kinds?: string[], afters?: (number|null)[], times?: number, atOnce?: number}} o */
export async function killed({ kinds = ['lift', 'ride'], afters = [0, 1, 3, 8, 15, 30], times = 3, atOnce = 4 } = {}) {
  const site = await serve();
  const people = kinds.flatMap((kind) => afters.flatMap((after) => Array.from({ length: times }, (_, n) => ({ kind, after, n }))));
  const home = await serveHome(new URL(site.url).origin, people.map((_, i) => `rider${i}@example.com`).join(', '));
  const out = [];
  try {
    const list = people.map((x, i) => [x, i]);
    await Promise.all(Array.from({ length: atOnce }, async () => {
      for (let x = list.shift(); x; x = list.shift()) {
        const [{ kind, after }, i] = x;
        const person = await (await fetch(`${home.url}/signin`, { method: 'POST', headers: { origin: new URL(site.url).origin }, body: JSON.stringify({ credential: home.card(`rider${i}@example.com`) }) })).json();
        out.push(await killedOnce({ kind, after, base: site.url, home, person }).catch((e) => ({ kind, after, failed: e.message })));
        console.log(JSON.stringify(out.at(-1)));
      }
    }));
  } finally { home.close?.(); site.close(); }
  return out;
}

/** In the release check: one workout and one ride, killed a second after the line. A function, since run.mjs and this file bring in each other. */
export function killedScenario() {
  return {
    name: 'the browser killed right after a word: the word is kept',
    here: true, // its home is a server on this machine
    long: true,
    async run(p, base) {
      const h = await serveHome(new URL(base).origin);
      try {
        const person = await (await fetch(`${h.url}/signin`, { method: 'POST', headers: { origin: new URL(base).origin }, body: JSON.stringify({ credential: h.card('rider@example.com') }) })).json();
        const did = await Promise.all(['lift', 'ride'].map((kind) => killedOnce({ kind, after: 1, base, home: h, person, pace: 3000 })));
        const lost = did.filter((r) => r.lost).map((r) => r.kind);
        if (lost.length) throw new Error(`what was said in a ${lost.join(' and a ')} is gone`);
        return did;
      } finally { h.close(); }
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2), opt = (f, or) => (a.includes(f) ? a[a.indexOf(f) + 1] : or);
  const all = await killed({ kinds: opt('--of', 'lift,ride').split(','), afters: opt('--after', '0,1,3,8,15,30').split(',').map((s) => (s === 'page' ? null : Number(s))), times: Number(opt('--times', 3)) });
  for (const kind of new Set(all.map((r) => r.kind))) for (const after of new Set(all.map((r) => r.after))) {
    const rows = all.filter((r) => r.kind === kind && r.after === after), ok = rows.filter((r) => !r.failed);
    console.log(`${kind}, ${after === null ? 'only the page died' : `${after} s after the line`}: ${ok.filter((r) => r.lost).length} of ${ok.length} lost; on the device ${ok.filter((r) => r.device).length}, in the account ${ok.filter((r) => r.online).length}${rows.length - ok.length ? `; ${rows.length - ok.length} never got there` : ''}`);
  }
  if (a.includes('--out')) writeFileSync(join(opt('--out'), 'killed.json'), JSON.stringify(all, null, 1));
  process.exit(all.some((r) => r.failed) ? 1 : 0);
}
