#!/usr/bin/env node
/**
 * A page opened again and again that one day doesn't come: which part of it holds the next one up? Opens the lifting page on a phone, starts, leaves and opens it
 * again, with one part taken out at a time, and says how long the next opening took and what was still being fetched.
 *
 *   node tools/look/ask.mjs run tools/look/again.mjs
 */
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { deviceOf } from './shots.mjs';
import { worldSource } from '../rehearse/world.js';

const HTTP = `if (location.protocol.startsWith('http')) `;
const OUT = {
  'as it is': '',
  'no film': `${HTTP}{ const d = customElements.define.bind(customElements); customElements.define = (n, ...a) => (n === 'lift-loop' ? undefined : d(n, ...a)); }`,
  'pictures wait': `${HTTP}Object.defineProperty(HTMLImageElement.prototype, 'loading', { set() { this.setAttribute('loading', 'lazy'); }, get() { return 'lazy'; } });`,
  'no service worker': `${HTTP}delete Navigator.prototype.serviceWorker;`,
};
const TIMES = 4, MOST_MS = 12000;
const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
for (const world of [true, false]) for (const [what, source] of Object.entries(OUT)) {
  const p = await cdp.page(deviceOf('412x780')), open = new Map(), took = [];
  cdp.listeners.push((m) => { const { requestId: id, request } = m.params ?? {}; if (m.method === 'Network.requestWillBeSent') open.set(id, request.url.split('/').pop()); if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') open.delete(id); });
  if (world) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
  if (source) await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
  for (let k = 0; k < TIMES; k += 1) {
    const t = Date.now(), late = new Promise((ok) => { setTimeout(() => ok('late'), MOST_MS); });
    const come = (async () => { await p.go('about:blank'); await p.go(`${site.url}strength.html?day=easy`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page', MOST_MS); return 'came'; })().catch((e) => e.message);
    const how = await Promise.race([come, late]);
    took.push(how === 'came' ? Date.now() - t : how);
    if (how !== 'came') { took.push(`still open: ${[...open.values()].slice(0, 12).join(', ') || 'nothing'} (${open.size})`); break; }
    await p.evaluate(`document.getElementById('start').click()`);
    await new Promise((ok) => { setTimeout(ok, 1500); });
  }
  console.log(`${world ? 'made-up clock' : 'real clock'}, ${what}: ${took.join(' | ')}`);
  await Promise.race([p.close(), new Promise((ok) => { setTimeout(ok, 2000); })]);
}
await browser.stop(); site.close(); process.exit(0);
