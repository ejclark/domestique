#!/usr/bin/env node
/** Probe (issue 277): the front door and a made-up workout's top line, with the web's letters and before they came. node tools/look/letters-probe.mjs --out <dir> */
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { PRIMARY } from '../e2e/devices.mjs';
const out = process.argv[process.argv.indexOf('--out') + 1]; mkdirSync(out, { recursive: true });
const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
const said = [];
const log = (x) => { said.push(x); console.log(JSON.stringify(x)); };
try { log({ sans: execSync('fc-match sans-serif; fc-match system-ui; fc-match ui-sans-serif; fc-list | grep -ic roboto || true', { encoding: 'utf8', shell: '/bin/bash' }) }); } catch (e) { log({ e: e.message }); }
const roboto = process.argv.includes('--roboto');
/** An Android phone's own letters stand in while ours are on their way: every word in Roboto. */
const dress = async (p) => { if (!roboto) return; await p.evaluate(`(async () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@500;600;700;800&display=block'; const there = new Promise((ok) => { l.onload = ok; }); document.head.append(l); await there; const s = document.createElement('style'); s.textContent = ':root { --font-text: Roboto !important; --font-num: Roboto !important; }'; document.head.append(s); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); await document.fonts.ready; })()`); };
const DOOR = `(() => { const b = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && r.height ? [Math.round(r.top * 10) / 10, Math.round(r.height * 10) / 10] : null; };
  return { fonts: document.fonts.status, ok: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + f.weight).join(), left: [...document.querySelectorAll('#apps .ap-tile')].map((e) => Math.round((innerHeight - e.getBoundingClientRect().bottom) * 10) / 10),
  top: b('.ap-top'), home: b('[data-home]'), h1: b('h1'), lead: b('.ap-lead'), apps: b('#apps'), big: b('.ap-big'), bigB: b('.ap-big b'), line: b('.ap-big .ap-line'), go: b('.ap-big .ap-go'), demo: b('.ap-big .ap-demo'), tile: b('.ap-pair') }; })()`;
const TAG = `(() => { const ink = (id) => { const e = document.getElementById(id); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return [q.left, q.right, q.top, q.bottom].map((x) => Math.round(x * 10) / 10); }; const box = (id) => { const q = document.getElementById(id).getBoundingClientRect(); return [q.left, q.right, q.top, q.bottom].map((x) => Math.round(x * 10) / 10); };
  return { fonts: document.fonts.status, ok: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + f.weight).join(), screen: document.getElementById('live').dataset.screen, left: document.getElementById('left').textContent, tag: ink('demo-tag'), track: box('track'), leave: box('leave'), time: [ink('left'), box('left')], over: Math.round((ink('demo-tag')[1] - box('track')[0]) * 10) / 10 }; })()`;
for (const none of roboto ? [false] : [true, false]) {
  const p = await cdp.page(PRIMARY);
  if (none) await p.send('Network.setBlockedURLs', { urls: ['*fonts.gstatic.com*'] });
  for (const [w, h] of [[412, 815], [412, 813], [412, 732], [360, 640], [390, 844]]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await p.go('about:blank'); await p.go(site.url);
    await p.waitFor(`document.querySelectorAll('#apps a').length > 1`, 'apps');
    const early = await p.evaluate(DOOR); await dress(p);
    await new Promise((ok) => setTimeout(ok, 1000));
    log({ door: `${w}x${h}`, none, early: { fonts: early.fonts, ok: early.ok, left: early.left }, late: await p.evaluate(DOOR) });
    writeFileSync(`${out}/door-${w}x${h}-${none ? 'before' : 'after'}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  }
  await p.close();
  for (const [size, width, height, mobile] of [['laptop', 1440, 813, false], ['small', 1280, 648, false], ['mac', 1512, 860, false], ['TV', 1920, 1080, false], ['side', 780, 328, true]]) {
    const q = await cdp.page();
    if (none) await q.send('Network.setBlockedURLs', { urls: ['*fonts.gstatic.com*'] });
    await q.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await q.go(`${site.url}strength.html#demo`);
    await q.waitFor(`['ready', 'set'].includes(document.getElementById('live').dataset.screen)`, 'the workout');
    const early = await q.evaluate(TAG); await dress(q);
    await new Promise((ok) => setTimeout(ok, 300));
    log({ lift: size, none, early, late: await q.evaluate(TAG) });
    writeFileSync(`${out}/lift-${size}-${none ? 'before' : 'after'}.png`, Buffer.from((await q.shot({ format: 'png' })).data, 'base64'));
    await q.close();
  }
}
writeFileSync(`${out}/said.json`, JSON.stringify(said, null, 1));
cdp.ws.close(); await browser.stop(); site.close();
