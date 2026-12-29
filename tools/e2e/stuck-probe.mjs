/** Temporary: where a page gets stuck after a how-to page. Taken out before this goes anywhere. */
import { Cdp, findChrome, launch, serve } from './run.mjs';
import { deviceOf } from '../look/shots.mjs';

const site = await serve(), nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const soon = (what, ms = 12000) => Promise.race([Promise.resolve(what).then((v) => v ?? 'answered', (e) => `no: ${e.message}`), nap(ms).then(() => 'STUCK')]);
const READY = `document.documentElement.dataset.ready === 'strength'`;
const SEED = JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] });
const LOOP = `document.querySelector('lift-loop')`, PLAYS = `${LOOP}?.dataset.state === 'plays' && ${LOOP}.film && !${LOOP}.film.paused`;
const { mkdtempSync, writeFileSync } = await import('node:fs'), { join } = await import('node:path'), { tmpdir } = await import('node:os');
const flagged = (flag) => { const f = join(mkdtempSync(join(tmpdir(), 'flag-')), 'chrome'); writeFileSync(f, `#!/bin/sh\nexec "${findChrome()}" ${flag} "$@"\n`, { mode: 0o755 }); return f; };
/** from: the page left; until: what has to be true there; init: before anything runs; to: where it goes in between; by: how it leaves */
const HOW = '#how-goblet-squat', WAYS = {
  'as it is': {},
  'nothing kept for Back (flag)': { chrome: flagged('--disable-features=BackForwardCache') },
  'no word on each picture': { init: `delete HTMLVideoElement.prototype.requestVideoFrameCallback;` },
  'the film never comes': { init: `HTMLMediaElement.prototype.play = () => Promise.reject(new Error('no'));`, until: `${LOOP}?.film` },
  'less motion': { calm: true, until: `document.querySelector('.st-show')?.children.length` },
  'the first screen, its loop going': { from: '', until: PLAYS },
  'the first screen, 2 s': { from: '', until: READY },
  'by way of the list of apps': { to: 'apps.html' },
  'by a link to the list of apps': { to: 'apps.html', link: true },
  'straight to the first screen by a link': { to: null, link: true },
};
const jobs = Object.entries(WAYS).flatMap(([name, w]) => [0, 1].map(() => ({ name, ...w }))), got = {};
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const browser = await launch(j.chrome ?? findChrome()), cdp = await Cdp.open(browser.ws), p = await cdp.page(deviceOf('phone')); let said = '';
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(SEED)}); ${j.init ?? ''}` });
    if (j.calm) await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (let k = 0; k < 3 && !said; k += 1) {
      await soon(p.go(`${site.url}strength.html${j.from ?? HOW}`)); const up = await soon(p.waitFor(j.until ?? PLAYS, 'it', 9000)); if (!up || /^no|STUCK/.test(String(up))) { said = `round ${k}: never got there (${up})`; break; }
      await nap(2000);
      const go = (to) => (j.link ? p.evaluate(`{ location.href = ${JSON.stringify(to)}; 1 }`) : p.go(to));
      if (j.to !== null) await soon(go(j.to ? `${site.url}${j.to}` : 'about:blank'), 6000);
      if (j.to) await nap(1500);
      await soon(j.to === null ? go(`${site.url}strength.html?again=${k}`) : p.go(`${site.url}strength.html?again=${k}`), 6000);
      const back = await soon(p.waitFor(`location.search === '?again=${k}' && ${READY}`, 'back', 11000));
      if (back !== true) said = `round ${k}: STUCK at ${JSON.stringify(await soon(p.evaluate('location.href'), 2000)).replace(site.url, '/')}`;
    }
    (got[j.name] ??= []).push(said || 'never stuck'); await soon(browser.stop(), 5000);
  }
}));
for (const [k, v] of Object.entries(got)) console.log(`${k}: ${v.join(' | ')}`);
process.exit(0);
