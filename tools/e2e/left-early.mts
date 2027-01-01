#!/usr/bin/env node
/** A first visit left for a page that answers late: is that page left without its service worker?   node tools/look/ask.mts run tools/e2e/left-early.mts --camera --ref <commit> --from <branch> */
import { createServer } from 'node:http';
import { PIXEL_6 } from './devices.mts';
import { build } from './swap.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

process.env.AS_RELEASED = '1'; // files may be kept, and a page is left by a link, as the release check does it
const at = process.argv.indexOf('--root'), from = at > 0 ? process.argv[at + 1] : new URL('../../', import.meta.url).pathname;
const site = await serve(`${await build(from, 'aaaaaaa')}/`);
/** The site, with single answers held back: late(path, nth time it is asked for) in ms. */
const held = (late: (path: string, nth: number) => number, half: { path: string, ms: number }|null = null) => new Promise<{ url: string, down: (on: boolean) => void, close: () => void }>((ok) => {
  const asked = new Map<string, number>(); let down = false;
  const server = createServer((req, res) => {
    if (down) return void req.socket.destroy();
    const path = String(req.url), nth = (asked.get(path) ?? 0) + 1; asked.set(path, nth);
    setTimeout(async () => { const got = await fetch(new URL(path, site.url)), type = got.headers.get('content-type') ?? ''; const all = Buffer.from(await got.arrayBuffer()); res.writeHead(got.status, { 'content-type': type, 'cache-control': 'max-age=600' }); if (half?.path !== path) return void res.end(all); res.write(all.subarray(0, all.length >> 1)); setTimeout(() => res.end(all.subarray(all.length >> 1)), half.ms); }, late(path, nth));
  });
  server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, down: (on) => { down = on; }, close: () => server.close() }));
});
const b = await launch(findChrome()) as { ws: string, stop: () => Promise<void> }, cdp = await Cdp.open(b.ws) as Loose;
const SAYS = `navigator.serviceWorker.getRegistration().then((r) => (navigator.serviceWorker.controller ? 'has it' : 'WITHOUT') + ', worker ' + (r ? ['installing', 'waiting', 'active'].filter((k) => r[k]).map((k) => k + ' ' + r[k].state).join(' + ') : 'not there'))`;
const sum = (all: string[]) => Object.entries(all.reduce((o: Record<string, number>, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {})).map(([k, n]) => `${n} x ${k}`).join('; ');
/** A first page left the moment it is up, for the same address or another; the worker's file held back `worker` ms, so that it gets ready at another moment of the second page's start. */
async function visit({ worker, page = 0, same = false, slow = 1, body = 0 }: { worker: number, page?: number, same?: boolean, slow?: number, body?: number }) {
  const second = same ? '' : '?2', site2 = await held((path, nth) => (path === `/ride.html${second}` && (!same || nth === 2) ? page : path === '/sw.js' && nth === 1 ? worker : 0), body && second ? { path: `/ride.html${second}`, ms: body } : null);
  const says = await Promise.all(Array.from({ length: 4 }, async () => {
    const p = await cdp.page(PIXEL_6);
    if (slow > 1) await p.send('Emulation.setCPUThrottlingRate', { rate: slow });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.nth = Number(sessionStorage.nth ?? 0) + 1; sessionStorage.nth = window.nth; addEventListener('domestique:booted', () => { window.booted = true; if (window.nth === 1) setTimeout(() => location.assign('ride.html${second}')); })` });
    await p.go(`${site2.url}ride.html`); await p.waitFor('window.nth === 2 && window.booted', 'the page again', 40000);
    await p.waitFor('navigator.serviceWorker.controller', 'the worker', 2500).catch(() => {});
    const out = await p.evaluate(`${SAYS}.then((x) => x + (performance.getEntriesByType('navigation')[0].workerStart > 0 ? ', came by it' : ''))`);
    await p.close(); return out;
  }));
  site2.close(); return says as string[];
}
const KINDS: Record<string, object> = { 'another address': {}, 'the same address': { same: true }, 'the same address, processor 6x slower': { same: true, slow: 6 }, 'another address, 300 ms late': { page: 300 }, 'another address, its second half 300 ms late': { body: 300 } };
const only = process.argv.indexOf('--kind'), names = only > 0 ? [Object.keys(KINDS)[Number(process.argv[only + 1])]] : Object.keys(KINDS);
for (const name of names) for (let worker = 0; worker <= 600; worker += 25) console.log(`${name}, worker file ${worker} ms late: ${sum(await visit({ worker, ...KINDS[name] }))}`);
cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
