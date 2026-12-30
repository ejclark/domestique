#!/usr/bin/env node
/** Temporary: first visit, and the visit after a small release, on a pretend phone with its real service worker. race.mjs <out> <net> <sha...> */
import { execFileSync as run } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { createSecureServer } from 'node:http2';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { open } from '../lifter3d/film.mjs';
const [out, net, ...shas] = process.argv.slice(2), names = ['today', 'by hand (224)', 'esbuild', 'rspack'], { down, wait } = { fast: { down: 9e6, wait: 60 }, slow: { down: 1.6e6, wait: 150 } }[net]; mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const dir = mkdtempSync(join(tmpdir(), 'race-')), [key, cert] = ['key', 'cert'].map((n) => join(dir, n)); run('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
const spki = createHash('sha256').update(new X509Certificate(readFileSync(cert)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
async function host(first) {
  const s = { root: first, bytes: 0, files: 0, stamp: 1 }; let free = 0;
  const server = createSecureServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    await new Promise((ok) => { setTimeout(ok, wait); });
    let rel = decodeURIComponent(new URL(req.url, 'https://x').pathname); if (rel === '/') rel = '/index.html'; const f = join(s.root, rel); if (!existsSync(f) || !statSync(f).isFile()) return res.writeHead(404).end();
    const tag = `"${s.stamp}-${statSync(f).size}"`; if (req.headers['if-none-match'] === tag) return res.writeHead(304, { etag: tag, 'cache-control': 'max-age=600' }).end(); // as Pages does it: a release gives every file a new tag
    const k = extname(f), body = /js|css|json|html|webmanifest|bin/.test(k) ? gzipSync(readFileSync(f)) : readFileSync(f); s.bytes += body.length; s.files += 1;
    res.writeHead(200, { 'content-type': T[k] ?? 'application/octet-stream', etag: tag, 'cache-control': 'max-age=600', ...(/js|css|json|html|webmanifest|bin/.test(k) && { 'content-encoding': 'gzip' }) });
    const from = Math.max(performance.now(), free), P = 8192; free = from + (body.length * 8000) / down; for (let at = 0; at < body.length || !at; at += P) setTimeout(() => { if (!res.destroyed) at + P >= body.length ? res.end(body.subarray(at)) : res.write(body.subarray(at, at + P)); }, from - performance.now() + (Math.min(at + P, body.length) * 8000) / down);
  });
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); }); return Object.assign(s, { url: `https://127.0.0.1:${server.address().port}/`, close: () => server.close() });
}
const CARD = `{ const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); }; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
const nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
for (const [i, sha] of shas.entries()) {
  const src = join(dir, `src${i}`), one = join(dir, `one${i}`), two = join(dir, `two${i}`); run('git', ['init', '-q', src]); run('git', ['-C', src, 'fetch', '-q', '--depth', '1', 'https://github.com/ejclark/domestique', sha]); run('git', ['-C', src, 'checkout', '-q', 'FETCH_HEAD']);
  const build = (to, v) => { const t = Date.now(); run('bash', [join(src, '.github/workflows/build-site.sh'), src, to, v], { stdio: ['ignore', 'ignore', 'inherit'] }); return Date.now() - t; };
  const took = build(one, 'aaaaaaa1'); for (const f of ['src/strength/main.js', 'src/coach.js']) appendFileSync(join(src, f), '\nglobalThis.small = 1;\n'); build(two, 'bbbbbbb2');
  for (const page of ['strength.html?day=easy', 'ride.html', 'today.html']) {
    const s = await host(one), said = [], ready = page.startsWith('strength') ? `document.documentElement?.dataset.ready === 'strength'` : page.startsWith('ride') ? `!sessionStorage.getItem('domestique:boot-retry') && document.querySelector('#start') && document.readyState === 'complete'` : `document.readyState === 'complete' && document.querySelector('main *')`;
    const tab = await open(s.url + page, 412, 915, { before: `performance.setResourceTimingBufferSize(9000); ${CARD} window.addEventListener('domestique:booted', () => { window.booted = performance.now(); });`, ready, flags: [`--ignore-certificate-errors-spki-list=${spki}`, '--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required'], first: async (send) => { await send('Emulation.setCPUThrottlingRate', { rate: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true }); } });
    const visit = async (name) => {
      const at = async () => Math.round(await tab.run('performance.now()')); const t = Math.round(await tab.run('window.booted ?? performance.now()')); let him = '';
      if (page.startsWith('strength')) { await tab.run(`document.getElementById('start').click()`); for (let n = 0; n < 900; n++) { if (await tab.run(`performance.getEntriesByType('resource').some((r) => /(shape|man)\\.bin/.test(r.name) && r.responseEnd > 0)`)) break; await nap(50); } him = ` his shape in ${await at()} ms`; }
      let last = -1; while (last !== s.bytes) { last = s.bytes; await nap(1500); } said.push(`${name}: ready ${t} ms${him}, ${Math.round(s.bytes / 1024)} KB in ${s.files} files`); s.bytes = 0; s.files = 0;
    };
    const again = async () => { await tab.run('window.old = 1'); await tab.send('Page.reload'); await nap(300); for (let n = 0; n < 1200; n++) { if (await tab.run(`!window.old && !!(${ready})`).catch(() => false)) break; await nap(50); } };
    await visit('first'); const sw = await tab.run(`navigator.serviceWorker.getRegistration().then((r) => !!r)`); if (!sw) await tab.run(`navigator.serviceWorker.register('sw.js').then(() => 1)`); await nap(1500);
    await again(); await nap(13000); s.bytes = 0; s.files = 0; await again(); await visit('same version'); s.root = two; s.stamp = 2; await again(); await visit('after a small release'); await nap(9000); if (s.bytes) said.push(`later: ${Math.round(s.bytes / 1024)} KB in ${s.files} files`);
    console.log(`${net} | ${names[i]} (built in ${took} ms) | ${page.split('?')[0]} | ${said.join(' | ')}`); await tab.close(); s.close();
  }
}
process.exit(0);
