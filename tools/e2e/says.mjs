/**
 * Every message on the screen appears for real, and what is heard is what shows (src/kit/say, ADR 0147). In a real browser, by the way each one comes about:
 *   an answer to a press: it shows, its words are the ones meant, and a screen reader is handed them once; drawn again with nothing new, it says nothing;
 *   notes that come by themselves, several at the same moment: one shows, the most important; the rest are one press away; in a ride none of them covers a number or Pause.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "what it says" --pieces        node tools/look/ask.mjs run tools/e2e/says-plants.mjs puts faults in: each has to be seen
 *   node tools/look/ask.mjs run tools/e2e/says.mjs --out "{out}"   the pile-ups as pictures, and what stood on each
 * Not seen: a real screen reader (this listens as one is told to by the page), and the notes only a Bluetooth sensor brings by itself.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** The phone that everything goes wrong on: no voice, a screen that falls asleep, and no room for the ride when window.__full says so. A newer version is live when __newer is set. */
export const PHONE = (more = '') => `if (location.protocol.startsWith('http')) {
  addEventListener('beforeunload', (e) => e.stopImmediatePropagation());
  if (!sessionStorage.getItem('says')) { localStorage.clear(); sessionStorage.setItem('says', 'on'); }
  const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (sessionStorage.getItem('full') && this === localStorage && (sessionStorage.getItem('full') === 'all' || k === 'ride-coach:current-log')) throw new DOMException('no room', 'QuotaExceededError'); return set.call(this, k, v); };
  const real = window.fetch; window.fetch = (u, o) => (String(u).endsWith('version.json') ? Promise.resolve(new Response(JSON.stringify({ version: (sessionStorage.getItem('newer') ? 'bbbbbbb' : 'aaaaaaa') + ' 2026-12-31T00:00Z' }))) : real(u, o));
  const built = () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'data:text/css,?v=aaaaaaa'; l.setAttribute('href', 'styles.css?v=aaaaaaa'); document.head.prepend(l); };
  if (document.head) built(); else new MutationObserver((_, o) => { if (document.head) { o.disconnect(); built(); } }).observe(document, { childList: true, subtree: true });
  ${more}
}`;
const DEAD = `Object.defineProperty(Navigator.prototype, 'wakeLock', { value: undefined, configurable: true }); delete Navigator.prototype.wakeLock; Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); delete window.SpeechSynthesisUtterance;`;

/** In-page: the notes that show, and where they and the things they may never cover stand. */
const NOTES = `(() => {
  const up = (e) => Boolean(e) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), at = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
  const notes = [...document.querySelectorAll('#platform-note > *, #warn, #ride-note, #update-note, #home-note')].filter(up).map((e) => ({ words: e.innerText.replace(/\\s+/g, ' ').trim(), ...at(e) }));
  const keep = ['pause', 'start'].map((id) => document.getElementById(id)).filter(up).map((e) => ({ what: e.innerText.trim().split('\\n')[0] || e.id, ...at(e) }));
  return { notes, keep, more: [...document.querySelectorAll('[data-part="atom.more"]')].filter(up).map((e) => e.innerText.trim()).join(), high: innerHeight, tall: document.documentElement.scrollHeight, riding: document.body.dataset.riding === 'true', paused: document.body.dataset.paused === 'true' };
})()`;

/** A ride that was under way when the page closed, with power and heart rate on it: gone on with, neither strap nor pedals are there. */
async function strandedRide(p, base) {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: PHONE(DEAD) });
  await p.go(`${base}ride.html`);
  await p.waitFor(`document.readyState === 'complete' && !document.documentElement.dataset.bootFailed && Boolean(window.__ready ??= document.getElementById('start')) && document.getElementById('pf-summary').textContent.length > 0`, 'the ride page');
  await p.evaluate(`document.getElementById('start').click()`, { userGesture: true });
  await p.waitFor(`document.body.dataset.riding === 'true'`, 'a ride without sensors');
  await p.waitFor(`(JSON.parse(localStorage.getItem('ride-coach:current-log') ?? '{}').samples ?? []).length > 4`, 'the ride to be written down', 20000);
  await p.evaluate(`{ const k = 'ride-coach:current-log', d = JSON.parse(localStorage.getItem(k)); for (const s of d.samples) Object.assign(s, { watts: 150, hr: 120 }); const t = JSON.stringify(d); addEventListener('pagehide', () => localStorage.setItem(k, t)); }`);
  await p.send('Page.reload');
  await p.waitFor(`Boolean(document.querySelector('[data-finish-act="resume"]')?.checkVisibility())`, 'the ride to be offered again');
}

/** Each pile: how several features come to speak at the same moment. */
export const PILES = {
  'in a ride gone on with': async (p, base) => {
    await strandedRide(p, base);
    await p.evaluate(`sessionStorage.setItem('full', 'log'); document.querySelector('[data-finish-act="resume"]').click()`, { userGesture: true });
    await p.waitFor(`document.body.dataset.riding === 'true'`, 'the ride to go on'); await wait(12500); // two saves without room
  },
  'the same ride, paused, and a newer version': async (p) => {
    await p.evaluate(`sessionStorage.setItem('newer', '1'); document.getElementById('pause').click()`, { userGesture: true }); await wait(12000);
  },
  'after a ride, with a newer version': async (p, base) => {
    await strandedRide(p, base);
    await p.evaluate(`sessionStorage.setItem('newer', '1'); document.querySelector('[data-finish-act="discard"]').click()`, { userGesture: true }); await wait(900);
    await p.evaluate(`document.dispatchEvent(new Event('visibilitychange'))`); await wait(1500);
  },
};

const mine = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (mine) {
  const { PIXEL_6 } = await import('./devices.mjs'), { Cdp, findChrome, launch, serve } = await import('./run.mjs');
  const out = process.argv[process.argv.indexOf('--out') + 1], site = await serve(fileURLToPath(new URL('../../', import.meta.url))), b = await launch(findChrome()), cdp = await Cdp.open(b.ws);
  const told = {}; let p = null, n = 0;
  for (const [name, go] of Object.entries(PILES)) {
    if (!name.startsWith('the same')) p = await cdp.page(PIXEL_6);
    try { await go(p, site.url); } catch (e) { console.log(`${name}: ${e.message}; ${await p.evaluate('location.href + " " + document.body.innerText.slice(0, 300)').catch(() => '')}; ${p.errors.join(' / ')}`); }
    told[name] = await p.evaluate(NOTES); const { data } = await p.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${n += 1}.png`), Buffer.from(data, 'base64'));
    console.log(name, JSON.stringify(told[name], null, 1));
  }
  cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
}
