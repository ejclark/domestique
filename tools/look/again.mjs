#!/usr/bin/env node
/**
 * A page opened again and again that one day doesn't come: which part of it holds the next one up? Opens the lifting page on a phone, starts, leaves and opens it
 * again, with one part taken out at a time, and says how long the next opening took and what was still being fetched. --root: another checkout's page.
 *
 *   node tools/look/ask.mjs run tools/look/again.mjs
 */
import { resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { deviceOf } from './shots.mjs';

const HTTP = `if (location.protocol.startsWith('http')) `;
const css = (text) => `${HTTP}document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(text)}; document.head.append(s); });`;
/** what: [source put into the page, where it opens, what is done before it is left] */
const START = `document.getElementById('start').click()`, STRENGTH = 'strength.html?day=easy';
const OUT = {
  'as it is': ['', STRENGTH, START],
  'left without Start': ['', STRENGTH, ''],
  'no word per picture': [`${HTTP}delete HTMLVideoElement.prototype.requestVideoFrameCallback;`, STRENGTH, START],
  'no mask': [css('.st-rep > * { mask: none !important; -webkit-mask: none !important; }'), STRENGTH, START],
  'no box of its own size': [css('.st-lift .st-rep { container-type: normal !important; }'), STRENGTH, START],
  'film let go before leaving': ['', STRENGTH, `${START}; document.querySelectorAll('lift-loop').forEach((l) => l.remove())`],
  'film stopped, not removed': ['', STRENGTH, `document.querySelectorAll('lift-loop video').forEach((v) => v.pause())`],
  'a how-to, with its film': ['', 'strength.html#how-bodyweight-squat', ''],
};
const TIMES = 3, MOST_MS = 12000;
const at = process.argv.indexOf('--root'), site = await serve(at > 0 ? resolve(process.argv[at + 1]) : undefined), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
for (const [what, [source, where, before]] of Object.entries(OUT)) {
  const p = await cdp.page(deviceOf('412x780')), open = new Map(), took = []; let step = '';
  cdp.listeners.push((m) => { const { requestId: id, request } = m.params ?? {}; if (m.method === 'Network.requestWillBeSent') open.set(id, request.url.split('/').pop()); if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') open.delete(id); });
  if (source) await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
  for (let k = 0; k < TIMES; k += 1) {
    const t = Date.now(), late = new Promise((ok) => { setTimeout(() => ok('late'), MOST_MS); });
    const come = (async () => { step = 'leaving'; await p.go('about:blank'); step = 'coming'; await p.go(`${site.url}${where}`); step = 'loading'; await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page', MOST_MS); return 'came'; })().catch((e) => e.message);
    const how = await Promise.race([come, late]);
    took.push(how === 'came' ? Date.now() - t : `${how}, ${step}`);
    if (how !== 'came') { took.push(`still open: ${[...open.values()].slice(0, 12).join(', ') || 'nothing'} (${open.size})`); break; }
    await new Promise((ok) => { setTimeout(ok, 1500); });
    const films = await p.evaluate(`[...document.querySelectorAll('video')].filter((v) => !v.paused).length`);
    if (before) await p.evaluate(before);
    await new Promise((ok) => { setTimeout(ok, 500); }); took.push(`${films} playing`);
  }
  console.log(`${what}: ${took.join(' | ')}`);
  await Promise.race([p.close(), new Promise((ok) => { setTimeout(ok, 2000); })]);
}
await browser.stop(); site.close();
process.exit(0);
