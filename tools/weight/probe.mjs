#!/usr/bin/env node
/** Temporary: what the live site really sends, and when. node tools/weight/probe.mjs <out dir> */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import https from 'node:https';
import { open } from '../lifter3d/film.mjs';

const LIVE = 'https://ejclark.github.io/domestique/', out = process.argv[2]; mkdirSync(out, { recursive: true });
const site = '/tmp/weigh-site'; execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()]);
const all = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? all(join(d, f)) : [join(d, f)]));
const agent = new https.Agent({ keepAlive: true, maxSockets: 24 });
const get = (path, enc, more = {}) => new Promise((ok) => { https.get(LIVE + path, { agent, headers: { 'accept-encoding': enc, ...more } }, (r) => { let n = 0; r.on('data', (d) => { n += d.length; }); r.on('end', () => ok({ code: r.statusCode, n, enc: r.headers['content-encoding'] ?? '', type: r.headers['content-type'], etag: r.headers.etag, mod: r.headers['last-modified'], cc: r.headers['cache-control'] })); }).on('error', (e) => ok({ code: 0, why: e.message })); });
const files = all(site).map((f) => relative(site, f)), rows = []; let at = 0;
await Promise.all(Array.from({ length: 24 }, async () => { while (at < files.length) { const f = files[at++], g = await get(f, 'gzip, deflate, br, zstd'); rows.push({ f, raw: statSync(join(site, f)).size, ...g }); } }));
writeFileSync(join(out, 'live.json'), JSON.stringify(rows));
const byType = {}; for (const r of rows) { const k = `${r.f.split('.').pop()} ${r.type} ${r.enc || '-'} ${r.code}`; (byType[k] ??= [0, 0, 0]); byType[k][0]++; byType[k][1] += r.raw; byType[k][2] += r.n ?? 0; }
console.log(byType, new Set(rows.map((r) => r.mod)), rows.find((r) => r.f === 'src/app.js'));

const CARD = `performance.setResourceTimingBufferSize(3000); { const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); };
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
for (const page of ['', 'ride.html', 'strength.html?day=easy', 'today.html', 'dinner.html', 'devices.html']) {
  const reqs = new Map(); let t0 = 0, mark = 'open';
  const heard = ({ method, params: p }) => {
    if (method === 'Network.requestWillBeSent') { t0 ||= p.timestamp; reqs.set(p.requestId, { url: p.request.url, at: Math.round((p.timestamp - t0) * 1000), mark, by: p.initiator?.type }); }
    else if (method === 'Network.responseReceived' && reqs.has(p.requestId)) Object.assign(reqs.get(p.requestId), { code: p.response.status, sw: p.response.fromServiceWorker, disk: p.response.fromDiskCache });
    else if (method === 'Network.loadingFinished' && reqs.has(p.requestId)) Object.assign(reqs.get(p.requestId), { n: p.encodedDataLength, end: Math.round((p.timestamp - t0) * 1000) });
  };
  try {
    const tab = await open(LIVE + page, 412, 915, { heard, before: CARD, ready: 'document.readyState === "complete"', first: async (send) => { await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true }); await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); } });
    await wait(8000);
    if (page.startsWith('strength')) { mark = 'start'; await tab.run(`document.getElementById('start')?.click()`); await wait(25000); }
    await tab.close();
  } catch (e) { console.log(page, 'FAILED', e.message); }
  const list = [...reqs.values()]; writeFileSync(join(out, `load-${(page || 'index').split('.')[0]}.json`), JSON.stringify(list));
  for (const m of ['open', 'start']) { const l = list.filter((r) => r.mark === m); if (l.length) console.log(page || 'index', m, l.length, 'files', Math.round(l.reduce((a, r) => a + (r.n ?? 0), 0) / 1024), 'KB, last at', Math.max(...l.map((r) => r.end ?? 0))); }
}
process.exit(0);
