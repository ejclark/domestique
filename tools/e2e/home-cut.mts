/**
 * Copying cut short, in a real browser (ADR 0067). A phone that copied with the version live now takes this one; the signal goes
 * while its rides are on their way; a new phone's page is closed halfway through its first copy; two tabs copy at once. Every
 * time: nothing is lost, nothing is called copied that isn't, and what has come shows on the lifting page. Made-up people, rides
 * and lifts; the real server, on this computer.
 */
import { createServer } from 'node:http';
import { rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { serveHome } from '../home/stand-in.mts';
import { liveCheckout } from './from-live.mts';
import { before } from './home.mts';
import { findChrome, launch, Cdp } from './run.mts';

const check = (ok, say) => { if (!ok) throw new Error(say); };
const NOW = `(document.querySelector('.dv-now')?.textContent ?? '')`;
const COPIED = `/^Copied online/.test(${NOW})`;
const rows = (kind) => `import('./src/saved.js').then(({ records }) => records('${kind}').all()).then((all) => all.map((r) => r.id).sort())`;
const SIGNED = `Boolean(localStorage.getItem('domestique:home-sign-in'))`;

/**
 * An address that stays while what stands behind it changes, or can't be reached. hold: which requests wait, whole, until `go`;
 * lose: they still get there, and the answer doesn't come back. seen: what was asked.
 */
async function relay(to) {
  const r = {
    to, seen: [], held: [], hold: (() => false) as (what: string) => boolean, down: false, lose: false,
    count: (re) => r.seen.filter((s) => re.test(s)).length,
    go: () => { r.hold = () => false; for (const ok of r.held.splice(0)) ok(); },
  };
  const server = createServer(async (req, res) => {
    if (r.down) return req.socket.destroy();
    const what = `${req.method} ${req.url}`;
    r.seen.push(what);
    const body = [];
    for await (const c of req) body.push(c);
    if (r.hold(what)) await new Promise((ok) => r.held.push(ok));
    const headers = Object.fromEntries(['authorization', 'content-type', 'x-changed', 'x-gone'].filter((h) => req.headers[h]).map((h) => [h, req.headers[h] as string]));
    const a = await fetch(new URL(req.url, r.to), { method: req.method, headers, ...(body.length && { body: Buffer.concat(body) }) }).catch(() => null);
    if (!a || r.lose) return req.socket.destroy();
    const got = Buffer.from(await a.arrayBuffer());
    res.writeHead(a.status, Object.fromEntries([...a.headers].filter(([k]) => !/^(content-length|transfer-encoding|connection|keep-alive|date)$/.test(k)))).end(got);
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  return Object.assign(r, { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, close: () => { server.closeAllConnections(); server.close(); } });
}
const until = async (ok, what, ms = 15000) => {
  for (const t0 = Date.now(); !ok(); await new Promise((r) => setTimeout(r, 100))) if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
};

export const homeCutScenario = (serve) => ({
  name: 'copying cut short on two devices',
  here: true, // its home is a server on this machine
  long: true,
  async run(p, base, device) {
    const live = await liveCheckout();
    const old = await serve(live.dir);
    const site = await relay(old.url);
    const h = await serveHome(new URL(site.url).origin);
    const home = await relay(`${h.url}/`);
    const browser = await launch(findChrome());
    const online = () => h.db.prepare(`SELECT kind, id FROM rows WHERE length(body) > 0 AND kind != 'set' ORDER BY id`).all();
    const ids = (kind) => online().filter((r) => r.kind === kind).map((r) => Number(r.id));
    try {
      const cdp = await Cdp.open(browser.ws);
      const source = before({ home: home.url.slice(0, -1), google: 'trial-client' }, h.card('rider@example.com'));
      const as = async (page) => { await page.send('Page.addScriptToEvaluateOnNewDocument', { source }); return page; };
      const T = Date.now() - 9 * 86400000;
      const save = (page, rides, lifts = []) => page.evaluate(`import('./src/saved.js').then(async ({ records }) => {
        for (const id of ${JSON.stringify(rides)}) await records('ride').put({ id, sum: { moving: '15:00', bests: [{ sec: 60, w: 200 + (id % 10) }] }, events: [], samples: Array.from({ length: 900 }, (_, i) => ({ t: id + i * 1000, watts: 200, hr: 140, rpm: 85, mph: 18 })) });
        for (const at of ${JSON.stringify(lifts)}) await records('lift').put({ id: at, at, dayId: 'f3a', name: 'Pretend day ' + (at % 10), coached: true, minutes: 40, setsDone: 20, reps: 90, lifts: [], items: [], weights: { 'db-bench': { lb: 30 + (at % 10) } }, log: [] });
      })`);
      const signIn = async (page) => {
        await page.go(`${site.url}devices.html`);
        await page.waitFor(`document.getElementById('google')`, 'Google’s button');
        await page.tap('#google');
        await page.waitFor(SIGNED, 'the sign-in');
      };

      // the phone, on the version that is live now: three rides and two lifts copied, one ride saved and not copied yet
      p.doing = 'the live version copying';
      await as(p);
      const T0 = T - (T % 10);
      await p.go(`${site.url}devices.html`);
      await p.waitFor(`document.getElementById('google')`, 'the page of the live version');
      await save(p, [T0 + 1, T0 + 2, T0 + 3], [T0 + 101, T0 + 102]);
      await signIn(p);
      await until(() => online().length === 5, 'the live version to copy five');
      await p.waitFor(COPIED, 'the live version to say so');
      await save(p, [T0 + 4]);
      check(online().length === 5, 'the sixth went before the update, so this shows nothing');

      // this version, in the same place: only what was missing goes, and nothing here changes
      p.doing = 'the update';
      site.to = base;
      home.seen.length = 0;
      await p.go(`${site.url}devices.html?new`);
      await until(() => online().length === 6, 'this version to send the sixth');
      await p.waitFor(COPIED, 'this version to say it is copied');
      check(home.count(/^PUT \/row\/(ride|lift)\//) === 1, `the update sent ${home.count(/^PUT \/row\/(ride|lift)\//)} rides and lifts where one was missing`);
      check((await p.evaluate(rows('ride'))).length === 4 && (await p.evaluate(rows('lift'))).length === 2, 'the update changed what is on the phone');

      // the signal goes with one ride there, one whose answer never comes back, and one still here
      p.doing = 'the signal going';
      let puts = 0;
      home.hold = (what) => /^PUT/.test(what) && (puts += 1) === 2;
      await save(p, [T0 + 5, T0 + 6, T0 + 7]);
      await until(() => home.held.length, 'the second of three rides to be on its way', 20000);
      [home.down, home.lose] = [true, true];
      await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      home.go();
      await p.waitFor(`document.querySelector('.dv-now')?.dataset.state === 'waits'`, 'the page to say it isn’t done', 30000);
      check(!(await p.evaluate(COPIED)), `with no signal it says ${await p.evaluate(NOW)}`);
      check((await p.evaluate(rows('ride'))).length === 7, 'a ride went missing with the signal');
      check(!ids('ride').includes(T0 + 7), 'the third got there with no signal, so this shows nothing');
      await p.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      [home.down, home.lose] = [false, false];
      await p.go(`${site.url}devices.html?back`);
      await until(() => ids('ride').length === 7, 'the rest to go once the signal is back');
      await p.waitFor(COPIED, 'it to say so');

      // a new phone: its page is closed with the last row on its way, and the next page has no signal
      p.doing = 'the new phone';
      const q = await as(await cdp.page(device));
      let gets = 0;
      home.hold = (what) => /^GET \/row\//.test(what) && (gets += 1) === 9;
      await signIn(q);
      await until(() => home.held.length, 'the last of nine rows to be on its way', 20000);
      await q.go('about:blank');
      home.down = true;
      home.go();
      await q.go(`${site.url}strength.html`);
      await q.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
      const [here, last, listed] = [await q.evaluate(rows('lift')), await q.evaluate(`document.getElementById('last').textContent`), await q.evaluate(`JSON.parse(localStorage.getItem('domestique:strength:v2')).sessions.length`)];
      check(here.length === 2 && listed === 2 && /Pretend day 2/.test(last), `${here.length} lifts are on the new phone, ${listed} in its list, and the lifting page says "${last}"`);
      home.down = false;

      // two tabs at once, each with the same to send and to fetch: every row goes and comes once
      p.doing = 'two tabs';
      await q.go(`${site.url}today.html`); // a page that copies nothing by itself in the next second
      await q.waitFor(`document.readyState === 'complete'`, 'the page between');
      await save(q, [T0 + 8, T0 + 9]);
      const tab = await as(await cdp.page(device, { beside: q }));
      home.seen.length = 0;
      await Promise.all([q.go(`${site.url}devices.html`), tab.go(`${site.url}devices.html?tab`)]);
      await until(() => ids('ride').length === 9, 'both rides to go');
      await Promise.all([q, tab].map((x) => x.waitFor(COPIED, 'each tab to say it is copied')));
      for (const id of [T0 + 8, T0 + 9]) check(home.count(new RegExp(`^PUT /row/ride/${id}$`)) === 1, `a ride went ${home.count(new RegExp(`^PUT /row/ride/${id}$`))} times from two tabs`);
      const [r1, l1] = [await tab.evaluate(rows('ride')), await tab.evaluate(rows('lift'))];
      check(r1.length === 9 && l1.length === 2, `after two tabs the new phone has ${r1.length} rides and ${l1.length} lifts`);

      // and the first phone gets those two, so both hold the same
      p.doing = 'the first phone again';
      await p.go(`${site.url}devices.html?last`);
      await p.waitFor(`${rows('ride')}.then((all) => all.length === 9)`, 'the first phone to have all nine');
      check(JSON.stringify(await p.evaluate(rows('ride'))) === JSON.stringify(r1), 'the two phones hold different rides');
      check(JSON.stringify(ids('ride')) === JSON.stringify(r1), 'online is not what the phones hold');
      for (const x of [q, tab]) check(!x.errors.length, `the new phone: ${x.errors[0]}`);
      cdp.ws.close();
      return { from: live.sha, rides: r1.length, lifts: l1.length };
    } finally {
      await browser.stop();
      for (const x of [home, site, old, h]) x.close();
      rmSync(live.dir, { recursive: true, force: true });
    }
  },
});
