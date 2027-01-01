#!/usr/bin/env node
/** A first visit left for a page that answers late: is that page left without its service worker?   node tools/look/ask.mts run tools/e2e/left-early.mts --camera --ref <commit> --from <branch> */
import { createServer } from 'node:http';
import { PIXEL_6 } from './devices.mts';
import { build } from './swap.mts';
import { pausedScenario } from './paused.mts';
import { Cdp, e2e, findChrome, launch, serve } from './run.mts';

process.env.AS_RELEASED = '1'; // files may be kept, and a page is left by a link, as the release check does it
const at = process.argv.indexOf('--root'), from = at > 0 ? process.argv[at + 1] : new URL('../../', import.meta.url).pathname;
const site = await serve(`${await build(from, 'aaaaaaa')}/`);
/** The site, with single answers held back: late(path, nth time it is asked for) in ms. */
const held = (late: (path: string, nth: number) => number) => new Promise<{ url: string, down: (on: boolean) => void, close: () => void }>((ok) => {
  const asked = new Map<string, number>(); let down = false;
  const server = createServer((req, res) => {
    if (down) return void req.socket.destroy();
    const path = String(req.url), nth = (asked.get(path) ?? 0) + 1; asked.set(path, nth);
    setTimeout(async () => { const got = await fetch(new URL(path, site.url)), type = got.headers.get('content-type') ?? ''; res.writeHead(got.status, { 'content-type': type, 'cache-control': 'max-age=600' }).end(Buffer.from(await got.arrayBuffer())); }, late(path, nth));
  });
  server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, down: (on) => { down = on; }, close: () => server.close() }));
});
const b = await launch(findChrome()) as { ws: string, stop: () => Promise<void> }, cdp = await Cdp.open(b.ws) as Loose;
const SAYS = `navigator.serviceWorker.getRegistration().then((r) => (navigator.serviceWorker.controller ? 'has it' : 'WITHOUT') + ', worker ' + (r ? ['installing', 'waiting', 'active'].filter((k) => r[k]).map((k) => k + ' ' + r[k].state).join(' + ') : 'not there'))`;
const sum = (all: string[]) => Object.entries(all.reduce((o: Record<string, number>, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {})).map(([k, n]) => `${n} x ${k}`).join('; ');
/** One kind of visit, eight times at once. stay: leave only once the worker has the page. */
async function visit(name: string, page: number, worker: number, stay = false) {
  const site2 = await held((path) => (path === '/ride.html?2' ? page : path === '/sw.js' ? worker : 0));
  const pages = await Promise.all(Array.from({ length: 8 }, async () => {
    const p = await cdp.page(PIXEL_6), booted = (q: string) => p.waitFor(`location.search === '${q}' && window.booted`, `booted ${q}`, 30000);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('domestique:booted', () => { window.booted = true; })` });
    await p.go(`${site2.url}ride.html?1`); await booted('?1');
    if (stay) await p.waitFor('navigator.serviceWorker.controller', 'the worker');
    await p.evaluate(`void setTimeout(() => location.assign('ride.html?2'))`); await booted('?2');
    await p.waitFor('navigator.serviceWorker.controller', 'the worker', 6000).catch(() => {});
    return { p, says: await p.evaluate(SAYS) };
  }));
  site2.down(true); // no signal from here on
  const opens = await Promise.all(pages.map(async ({ p }) => { await p.send('Page.navigate', { url: `${site2.url}ride.html?3` }); return p.waitFor(`location.search === '?3' && window.booted`, 'it', 8000).then(() => 'opens', () => 'does NOT open'); }));
  console.log(`${name}: ${sum(pages.map((x) => x.says))} | then no signal: ${sum(opens)}`);
  await Promise.all(pages.map(({ p }) => p.close())); site2.close();
}
await visit('A nothing held', 0, 0);
await visit('B second page 1.5 s late', 1500, 0);
await visit('C second page 1.5 s late, left only once the worker has the first', 1500, 0, true);
await visit('D worker file 3 s late', 0, 3000);
cdp.ws.close(); await b.stop();
for (const ms of [0, 1500]) { // the very walk that failed
  const s = await held((path, nth) => (path === '/ride.html' && nth === 2 ? ms : 0)), r = await e2e({ url: s.url, scenarios: [pausedScenario] }) as Loose;
  console.log(`E the pause walk, second page ${ms} ms late: ${JSON.stringify((r.results ?? r)).slice(0, 420)}`); s.close();
}
site.close(); process.exit(0);
