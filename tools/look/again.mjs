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
/** what: [source put into the page, how it is left and opened again: 'blank' by way of an empty page, 'same' its own address once more, 'reload', 'link' as a tap on a link] */
const HOWTO = 'strength.html#how-bodyweight-squat';
const OUT = {
  'by way of an empty page': ['', 'blank'],
  'reloaded': ['', 'reload'],
  'by a link to another page and back': ['', 'link'],
  'the empty page, no file fetched': [`${HTTP}{ const f = window.fetch; window.fetch = (u, ...a) => (String(u).includes('.mp4') ? Promise.reject(new Error('no')) : f(u, ...a)); }`, 'blank'],
  'the empty page, fetched and not played': [`${HTTP}HTMLMediaElement.prototype.play = () => Promise.reject(new Error('no'));`, 'blank'],
  'the empty page, no blob': [`${HTTP}{ const f = window.fetch; window.fetch = (u, ...a) => (String(u).includes('.mp4') ? Promise.resolve({ ok: true, blob: () => Promise.resolve(String(u)) }) : f(u, ...a)); const c = URL.createObjectURL; URL.createObjectURL = (b) => (typeof b === 'string' ? b : c(b)); }`, 'blank'],
};
const TIMES = 3, MOST_MS = 12000;
const at = process.argv.indexOf('--root'), site = await serve(at > 0 ? resolve(process.argv[at + 1]) : undefined), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
for (const [what, [source, way]] of Object.entries(OUT)) {
  const p = await cdp.page(deviceOf('412x780')), says = async () => { const { targetInfos } = await cdp.send('Target.getTargets'); return targetInfos.filter((t) => t.type === 'page').map((t) => t.url.split('/').pop()).join(' '); }, open = new Map(), took = []; let step = '';
  cdp.listeners.push((m) => { const { requestId: id, request } = m.params ?? {}; if (m.method === 'Network.requestWillBeSent') open.set(id, request.url.split('/').pop()); if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') open.delete(id); });
  if (source) await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
  for (let k = 0; k < TIMES; k += 1) {
    const t = Date.now(), late = new Promise((ok) => { setTimeout(() => ok('late'), MOST_MS); });
    const come = (async () => { const where = `${site.url}${HOWTO}`;
      if (way === 'blank' || !k) { step = 'leaving'; await p.go('about:blank'); step = 'coming'; const gone = p.go(where); await Promise.race([gone, new Promise((ok) => { setTimeout(ok, 6000); })]); }
      if (way === 'reload' && k) { step = 'reload'; await p.evaluate(`document.documentElement.dataset.ready = ''`); await p.send('Page.reload', {}); }
      if (way === 'link' && k) { step = 'link'; await p.evaluate(`location.href = 'index.html'`); await p.waitFor(`location.pathname.endsWith('index.html') && document.readyState === 'complete'`, 'the front door', 8000); step = 'back'; await p.evaluate(`location.href = ${JSON.stringify(where)}`); }
      step = 'loading'; await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page', MOST_MS); return 'came'; })().catch((e) => e.message);
    const how = await Promise.race([come, late]);
    took.push(how === 'came' ? Date.now() - t : `${how}, ${step}`);
    if (how !== 'came') { took.push(`still open: ${[...open.values()].slice(0, 12).join(', ') || 'nothing'} (${open.size}); pages: ${await says()}; answers: ${await Promise.race([p.evaluate('location.href + document.readyState').catch((e) => e.message), new Promise((ok) => { setTimeout(() => ok('nothing'), 2000); })])}`); break; }
    await new Promise((ok) => { setTimeout(ok, 1500); });
    const films = await p.evaluate(`[...document.querySelectorAll('video')].filter((v) => !v.paused).length`);
    await new Promise((ok) => { setTimeout(ok, 500); }); took.push(`${films} playing`);
  }
  console.log(`${what}: ${took.join(' | ')}`);
  await Promise.race([p.close(), new Promise((ok) => { setTimeout(ok, 2000); })]);
}
await browser.stop(); site.close();
process.exit(0);
