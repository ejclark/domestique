#!/usr/bin/env node
/** Is a file that loads behind the ready page (a lift's answers) seen by the "lost once" check? Loses each such file N times and counts both ways of looking: at once, and after a short wait. node tools/look/ask.mjs run tools/rehearse/late-file.mjs */
import { launch, Cdp, findChrome, serve } from '../e2e/run.mjs';
import { pickDevices } from '../e2e/devices.mjs';

const asked = async (hits) => { for (const end = Date.now() + 5000; !hits() && Date.now() < end;) await new Promise((ok) => { setTimeout(ok, 5); }); return hits() > 0; };
const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), [device] = pickDevices(), page = `${site.url}strength.html`;
const READY = `document.documentElement?.dataset.ready === 'strength'`, N = 30, count = { tries: 0, atOnce: 0, afterWait: 0 }, late = [];
const jobs = Array.from({ length: N }, (_, i) => i);
await Promise.all(Array.from({ length: 4 }, async () => {
  while (jobs.length) {
    jobs.pop();
    const p = await cdp.page(device), t0 = Date.now();
    let hits = 0;
    const frame = (await p.send('Page.getFrameTree')).frameTree.frame.id;
    cdp.listeners.push(({ method, params }) => { if (method === 'Fetch.requestPaused' && params.frameId === frame) { hits += 1; p.send(hits === 1 ? 'Fetch.failRequest' : 'Fetch.continueRequest', { requestId: params.requestId, ...(hits === 1 && { errorReason: 'ConnectionFailed' }) }).catch(() => {}); } });
    await p.send('Network.setBypassServiceWorker', { bypass: true });
    await p.send('Fetch.enable', { patterns: [{ urlPattern: '*/technique-sheets/ask/curl.js*' }] });
    await p.go(page); await p.waitFor(READY, 'the page');
    count.tries += 1; count.atOnce += hits > 0; const ready = Date.now();
    if (await asked(() => hits)) { count.afterWait += 1; late.push(Date.now() - ready); }
    const s = await p.evaluate(`document.getElementById('start').textContent`); if (!/^Start/.test(s)) console.log('Start says', s, Date.now() - t0);
    await p.close();
  }
}));
console.log(JSON.stringify({ ...count, slowestMs: Math.max(...late) }));
await browser.stop(); site.close(); process.exit(count.afterWait === count.tries ? 0 : 1);
