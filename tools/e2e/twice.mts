#!/usr/bin/env node
/** Loaded twice in a row on a first visit, is the page left without its service worker?   node tools/look/ask.mts run tools/e2e/twice.mts */
import { PIXEL_6 } from './devices.mts';
import { build } from './swap.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

const made = await build(new URL('../../', import.meta.url).pathname, 'aaaaaaa');
const site = await serve(`${made}/`), b = await launch(findChrome()) as { ws: string, stop: () => Promise<void> };
type Page = { send: (method: string, params: object) => Promise<unknown>, go: (url: string) => Promise<void>, waitFor: (js: string, what: string, ms?: number) => Promise<unknown>, close: () => Promise<void> };
const cdp = await Cdp.open(b.ws) as { ws: WebSocket, page: (on: object) => Promise<Page> };
const BEFORE_LEAVING = [0, 20, 50, 100, 200, 400, 800], AT_ONCE = 8, ROUNDS = 3, left: string[] = [];
for (const ms of BEFORE_LEAVING) {
  let without = 0;
  for (let n = 0; n < ROUNDS; n += 1) await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    const p = await cdp.page(PIXEL_6);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('domestique:booted', () => { window.booted = true; if (location.search !== '?2') setTimeout(() => location.assign('ride.html?2'), ${ms}); })` });
    await p.go(`${site.url}ride.html`); await p.waitFor(`location.search === '?2' && window.booted`, 'the page again', 40000);
    if (!(await p.waitFor('navigator.serviceWorker.controller', 'the worker', 8000).then(() => true, () => false))) without += 1;
    await p.close();
  }));
  left.push(`${ms} ms: ${without} of ${AT_ONCE * ROUNDS}`);
}
console.log(`left without one, by how soon the first page was left: ${left.join(', ')}`);
cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
