/** Temporary: where a page gets stuck after a how-to page. Taken out before this goes anywhere. */
import { Cdp, findChrome, launch, serve } from './run.mjs';
import { deviceOf } from '../look/shots.mjs';

const site = await serve(), nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const soon = (what, ms = 12000) => Promise.race([Promise.resolve(what).then((v) => v ?? 'answered', (e) => `no: ${e.message}`), nap(ms).then(() => 'STUCK')]);
const READY = `document.documentElement.dataset.ready === 'strength'`;
const SEED = JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] });
const LOOP = `document.querySelector('lift-loop')`, PLAYS = `${LOOP}?.dataset.state === 'plays' && ${LOOP}.film && !${LOOP}.film.paused`;
/** What is done on the how-to page before it is left. */
const WAYS = {
  'as it is': '0',
  'loop taken out': `${LOOP}.remove()`,
  'film paused': `${LOOP}.film.pause()`,
  'film let go': `(() => { const l = ${LOOP}, v = l.film; l.film = null; v.pause(); v.removeAttribute('src'); v.load(); })()`,
  'no worker': `navigator.serviceWorker.getRegistrations().then((all) => Promise.all(all.map((r) => r.unregister()))).then(() => 1)`,
  'let go at pagehide': `(() => { addEventListener('pagehide', () => { const v = ${LOOP}.film; v.pause(); v.removeAttribute('src'); v.load(); }); })()`,
};
const jobs = Object.entries(WAYS).flatMap(([name, js]) => [0, 1, 2].map((n) => ({ name, js, n }))), got = {};
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), p = await cdp.page(deviceOf('phone')); let said = '';
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(SEED)});` });
    for (let k = 0; k < 4 && !said; k += 1) {
      await soon(p.go(`${site.url}strength.html#how-goblet-squat`)); const up = await soon(p.waitFor(PLAYS, 'the film', 9000)); if (up !== true) { said = `round ${k}: the film never played (${up})`; break; }
      await nap(1200); const did = await soon(p.evaluate(j.js), 4000);
      await soon(p.go('about:blank')); const on = await soon(p.go(`${site.url}strength.html`), 6000);
      if (on === 'STUCK') {
        const server = await soon(fetch(`${site.url}strength.html`).then((r) => r.status), 3000), two = await cdp.page(deviceOf('phone'), { beside: p }), tab = await soon(two.go(`${site.url}strength.html`), 5000), plain = await soon(two.go(`${site.url}version.json`), 5000);
        said = `round ${k}: STUCK (did ${did}); server ${server}; another tab ${tab === 'STUCK' ? tab : 'opens'}; version.json there ${plain === 'STUCK' ? plain : 'opens'}`;
      } else await soon(p.waitFor(READY, 'ready', 11000));
      if (k === 3) said ||= 'four rounds, never stuck';
    }
    (got[j.name] ??= []).push(said); await soon(browser.stop(), 5000);
  }
}));
for (const [k, v] of Object.entries(got)) console.log(`${k}\n   ${v.join('\n   ')}`);
process.exit(0);
