/** Temporary: where a page gets stuck after a how-to page. Taken out before this goes anywhere. */
import { Cdp, findChrome, launch, serve } from './run.mjs';
import { deviceOf } from '../look/shots.mjs';

const site = await serve(), nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const soon = (what, ms = 12000) => Promise.race([Promise.resolve(what).then((v) => v ?? 'answered', (e) => `no: ${e.message}`), nap(ms).then(() => 'STUCK')]);
const READY = `document.documentElement.dataset.ready === 'strength'`;
const SEED = JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] });
const WALKS = {
  'only the demo': [['#demo', 0]],
  'how, at once the demo': [['#how-goblet-squat', 0], ['#demo', 0]],
  'how, 4 s, the demo': [['#how-goblet-squat', 4000], ['#demo', 0]],
  'how, at once the start': [['#how-goblet-squat', 0], ['', 0]],
  'start, how, start, how, demo': [['', 0], ['#how-goblet-squat', 0], ['', 0], ['#how-curl', 0], ['#demo', 0]],
  'the five and the demo': [['#nonsense', 0], ['#workout', 0], ['#done', 0], ['#how-nothing', 0], ['#how-goblet-squat', 0], ['#demo', 0]],
  'the four and the demo': [['#nonsense', 0], ['#workout', 0], ['#done', 0], ['#how-nothing', 0], ['#demo', 0]],
};
await Promise.all(Object.entries(WALKS).map(async ([name, steps], n) => {
  await nap(n * 300);
  const browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), said = [];
  cdp.listeners.push((m) => { if (/dialog|crash|detached|Unresponsive/i.test(m.method)) said.push(m.method); });
  const p = await cdp.page(deviceOf('phone')); let open = 0;
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(SEED)});` });
  for (const [hash, wait] of steps) {
    const t0 = Date.now(), off = await soon(p.go('about:blank')), t1 = Date.now(), on = await soon(p.go(`${site.url}strength.html${hash}`)), t2 = Date.now();
    const alive = await soon(p.evaluate('1 + 1')), ready = await soon(p.waitFor(READY, 'ready', 11000)), t3 = Date.now();
    said.push(`${hash || 'start'}: away ${off === 'STUCK' ? off : t1 - t0}, there ${on === 'STUCK' ? on : t2 - t1}, alive ${alive}, ready ${ready} ${t3 - t2}${p.lost.length > open ? ` lost ${p.lost.slice(open).join(' ')}` : ''}`); open = p.lost.length;
    if (ready !== true) { said.push(`state ${JSON.stringify(await soon(p.evaluate(`document.readyState + ' ' + location.href + ' ' + performance.getEntriesByType('resource').length`), 3000))}`); break; }
    await nap(wait);
  }
  console.log(`${name}\n   ${said.join('\n   ')}`);
  await soon(browser.stop(), 5000);
}));
process.exit(0);
