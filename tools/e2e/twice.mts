#!/usr/bin/env node
/** Loaded twice in a row on a first visit, is the page left without its service worker?   node tools/look/ask.mts run tools/e2e/twice.mts */
import { PIXEL_6 } from './devices.mts';
import { build } from './swap.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

const made = await build(new URL('../../', import.meta.url).pathname, 'aaaaaaa');
const site = await serve(`${made}/`), b = await launch(findChrome()) as { ws: string, stop: () => Promise<void> };
type Page = { go: (url: string) => Promise<void>, waitFor: (js: string, what: string, ms?: number) => Promise<unknown>, close: () => Promise<void> };
const cdp = await Cdp.open(b.ws) as { ws: WebSocket, page: (on: object) => Promise<Page> };
const left = { twice: 0, waited: 0 }, TRIES = 48;
for (const wait of [false, true]) for (let n = 0; n < TRIES; n += 8) await Promise.all(Array.from({ length: 8 }, async () => {
  const p = await cdp.page(PIXEL_6), up = `document.documentElement.dataset.booted !== undefined || document.getElementById('pf-summary')?.textContent.length > 0`;
  await p.go(`${site.url}ride.html`); await p.waitFor(up, 'the page');
  if (wait) await p.waitFor('navigator.serviceWorker.controller', 'the worker', 30000);
  await p.go(`${site.url}ride.html?2`); await p.waitFor(up, 'the page again');
  if (!(await p.waitFor('navigator.serviceWorker.controller', 'the worker', 12000).then(() => true, () => false))) left[wait ? 'waited' : 'twice'] += 1;
  await p.close();
}));
console.log(`left without one: ${left.twice} of ${TRIES} loaded twice at once, ${left.waited} of ${TRIES} when the first load waited for it`);
cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
