/**
 * A first visit left for another page just as the service worker gets ready. Chrome hands the worker the pages that are there at that moment, and one still on its way
 * is not among them: it stayed without, until it was loaded again. Found on Jan 1, when the pause walk went red twice on GitHub and never when it was watched: the moment
 * is some milliseconds on a quick machine and as long as the page takes to come on a phone. Here it is met every time: the worker's file is answered once the
 * second page is asked for, and that page a second later.
 */
import { createServer } from 'node:http';

type Page = { go: (url: string) => Promise<unknown>, waitFor: (js: string, what: string, ms?: number) => Promise<unknown>, evaluate: (js: string) => Promise<string>, send: (what: string, o: object) => Promise<unknown> };
const LATE_MS = 1000;

/** The site at `base`, where the worker gets ready while the second page is on its way. */
export const inTheGap = (base: string) => new Promise<{ url: string, met: () => boolean, close: () => void }>((ok) => {
  let asked = 0, worker = false, go = () => {};
  const second = new Promise<void>((r) => { go = r; });
  const server = createServer(async (req, res) => {
    const path = new URL(String(req.url), base).pathname;
    if (path === '/sw.js') { await second; worker = true; }
    if (path === '/ride.html' && (asked += 1) === 2) { go(); await new Promise((r) => { setTimeout(r, LATE_MS); }); }
    const got = await fetch(new URL(String(req.url), base));
    res.writeHead(got.status, { 'Content-Type': got.headers.get('content-type') ?? '', 'Cache-Control': 'no-store' }).end(Buffer.from(await got.arrayBuffer()));
  });
  server.listen(0, '127.0.0.1', () => { const a = server.address(); ok({ url: `http://127.0.0.1:${typeof a === 'object' ? a?.port : a}/`, met: () => asked > 1 && worker, close: () => { server.close(); server.closeAllConnections(); } }); });
});

export const leftEarlyScenario = {
  name: 'a page opened while the service worker gets ready has it too',
  here: true, // it holds back two answers of a server of its own
  async run(p: Page, base: string) {
    const site = await inTheGap(base);
    try {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('domestique:booted', () => { window.booted = true; if (!location.search) setTimeout(() => location.assign('ride.html?again')); })` });
      await p.go(`${site.url}ride.html`);
      await p.waitFor(`location.search === '?again' && window.booted`, 'the second page');
      if (!site.met()) throw new Error('the worker was never asked for while the second page was on its way, so nothing was checked');
      await p.waitFor('navigator.serviceWorker.controller', 'the service worker', 5000);
    } finally {
      site.close();
    }
  },
};
