#!/usr/bin/env node
/** Temporary: which code a page loads and never runs. */
import { serve } from '../e2e/run.mjs';
import { open } from '../lifter3d/film.mjs';
const site = await serve(), nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); }), all = {};
for (const [name, page, act] of [['front', 'index.html', ''], ['today', 'today.html', ''], ['ride', 'ride.html', `document.getElementById('demo').click()`], ['lifting', 'strength.html?day=easy', `document.getElementById('start').click()`]]) {
  const tab = await open(site.url + page, 412, 915, { ready: 'document.readyState === "complete"', flags: ['--autoplay-policy=no-user-gesture-required'], first: async (send) => { await send('Profiler.enable'); await send('Profiler.startPreciseCoverage', { callCount: false, detailed: true }); await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true }); } });
  await nap(2500); if (act) { await tab.run(act); await nap(20000); }
  const { result: { result } } = await tab.send('Profiler.takePreciseCoverage'), rows = [];
  for (const s of result.filter((x) => x.url.startsWith(site.url) && x.url.endsWith('.js'))) {
    const file = new URL(s.url).pathname.slice(1), text = await (await fetch(s.url)).text(), on = new Uint8Array(text.length).fill(1);
    for (const r of s.functions.flatMap((f) => f.ranges).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset)) on.fill(r.count ? 1 : 0, r.startOffset, r.endOffset);
    for (const m of text.matchAll(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm)) on.fill(2, m.index, m.index + m[0].length);
    let ran = 0, not = 0; for (const x of on) x === 1 ? ran++ : x === 0 ? not++ : 0; rows.push([file, ran, not]); const a = (all[file] ??= { on: on.slice() }); on.forEach((x, i) => { if (x === 1) a.on[i] = 1; });
  }
  const sum = (k) => Math.round(rows.reduce((a, r) => a + r[k], 0) / 1024); console.log(`${name}: ran ${sum(1)} KB, not ${sum(2)} KB; most: ${rows.sort((a, b) => b[2] - a[2]).slice(0, 14).map((r) => `${r[0].replace('src/', '')} ${Math.round(r[2] / 1024)}`).join(', ')}`); await tab.close();
}
const never = Object.entries(all).map(([f, { on }]) => [f, on.filter((x) => x === 0).length]).sort((a, b) => b[1] - a[1]); console.log('in none of them:', never.slice(0, 25).map(([f, n]) => `${f.replace('src/', '')} ${Math.round(n / 1024)}`).join(', ')); process.exit(0);
