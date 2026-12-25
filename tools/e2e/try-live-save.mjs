// Temporary: Save on a full phone, asked of the live site in a fresh browser. Taken out in the next commit.
import { launch, findChrome, Cdp } from './run.mjs';
import { emulate, pickDevices } from './devices.mjs';
import { FIXED } from '../chaos/ride/fixed.mjs';
import { rideOne } from '../chaos/ride/run.mjs';
const BASE = process.argv[2];
const b = await launch(findChrome()); const cdp = await Cdp.open(b.ws);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const v = await cdp.page(pickDevices()[0]); await v.go(`${BASE}version.json?t=${Date.now()}`); await wait(1500);
  console.log('SERVED', await v.evaluate('document.body.innerText'));
  // 1. The browser's real limit: a cut-off 20 minute ride, and not one character left in the small store
  for (const disk of ['disk has room', 'disk refuses too']) {
    const p = await cdp.page(pickDevices()[0]);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      if (!location.protocol.startsWith('http') || sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      const end = Date.now() - 45 * 60000, at = end - 1200000;
      const samples = Array.from({ length: 1200 }, (_, i) => ({ t: at + i * 1000, watts: 150 + (i % 7), hr: 140, rpm: 85, mph: 18 }));
      localStorage.setItem('ride-coach:current-log', JSON.stringify({ startedAt: new Date(at).toISOString(), version: 'try', samples, events: [{ t: at, type: 'ride-start' }], savedAt: end }));
      localStorage.setItem('ride-coach:device:hr', 'none'); })();` });
    await p.go(`${BASE}ride.html`);
    await p.waitFor(`document.querySelector('[data-finish-act="done"]')?.getClientRects().length`, 'the open ride');
    await wait(1200);
    const used = await p.evaluate(`(() => { ${disk === 'disk has room' ? '' : "const put = IDBObjectStore.prototype.put; window.room = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };"}
      let n = 1 << 20, s = ''; while (n >= 1) { try { localStorage.setItem('filler', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch { n = Math.floor(n / 2); } }
      let refused = false; try { localStorage.setItem('one-more', 'x'); } catch { refused = true; } return JSON.stringify({ filler: s.length, refused }); })()`);
    await p.evaluate(`document.querySelector('[data-finish-act="done"]').click()`); await wait(3000);
    const say = () => p.evaluate(`JSON.stringify({ says: document.getElementById('ride-note')?.innerText, past: document.querySelectorAll('#history li').length, resumeOffered: Boolean(document.querySelector('[data-finish-act="resume"]')?.getClientRects().length) })`);
    console.log(`REAL LIMIT, ${disk}`, used, await say(), 'errors', JSON.stringify(p.errors));
    await p.evaluate(`localStorage.removeItem('filler')`);
    await p.go(`${BASE}ride.html?again`); await wait(5000);
    console.log(`  opened again with room`, await say());
    await p.close();
  }
  // 2. Whole made-up rides with sensors, on a wound clock
  for (const f of FIXED.filter((x) => x.trouble?.some((t) => t.kind === 'full'))) {
    await wait(15000);
    const r = await rideOne(cdp, BASE, f, { keep: true }).catch((e) => ({ broke: String(e) }));
    console.log('MADE-UP RIDE', f.name, '|', r.broke ?? `${r.sec} s, broke: ${JSON.stringify(r.found.map((x) => `${x.rule}: ${x.why}`))}, screen: ${JSON.stringify(r.log.at(-1))}`);
  }
} finally { cdp.ws.close(); await b.stop(); }
