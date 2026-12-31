import { spawnSync, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { worldSource } from '../rehearse/world.js';
import { filesIn } from '../weight/slim.mjs';
import { Cdp, findChrome, launch } from './run.mjs';
import { pickDevices } from './devices.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url)), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4' };
let log = [], t0 = Date.now(); const L = (m) => log.push(`${((Date.now() - t0) / 1000).toFixed(2)} ${m}`);
const spy = createServer((q, r) => { L(`   sw: ${decodeURIComponent(q.url.slice(1))}`); r.writeHead(204, { 'Access-Control-Allow-Origin': '*' }).end(); });
await new Promise((ok) => spy.listen(0, '127.0.0.1', ok));
const open = new Map(); let n = 0;
const serve = (root) => new Promise((ok) => { const s = createServer((q, r) => { const id = ++n, rel = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = join(root, rel); open.set(id, `${q.url} ${q.headers.range ?? ''}`); r.on('close', () => { open.delete(id); }); if (/\.html/.test(rel) || /sw\.js|files\.json|version/.test(rel)) { L(`ask ${q.url} ${q.headers['service-worker'] ?? ''} mode ${q.headers['sec-fetch-mode']}`); r.on('close', () => L(`end ${q.url} ${r.writableFinished}`)); }
  if (rel === '/version.json' && !existsSync(f)) return r.writeHead(200, { 'Content-Type': 'application/json' }).end('{"version":"local abc"}');
  if (!existsSync(f) || statSync(f).isDirectory()) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': T[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(readFileSync(f)); }); s.listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}/` })); });
const said = `const SAY = (m) => { fetch('http://127.0.0.1:${spy.address().port}/' + encodeURIComponent(m), { mode: 'no-cors' }).catch(() => {}); };\n`;
const spied = (js) => said + js
  .replace("const id = e.resultingClientId;", "const id = e.resultingClientId; SAY('open ' + path + ' ' + id);")
  .replace("if (res.status >= 500) return offline", "SAY('got ' + res.status); if (res.status >= 500) return offline")
  .replace("if (!list) { keepLoose", "SAY('list ' + Boolean(list)); if (!list) { keepLoose")
  .replace("await Promise.all([setPage(id, { sha, since: Date.now() }), write(`last/${path}`, { sha }), caches", "await Promise.all([setPage(id, { sha, since: Date.now() })?.then?.(() => SAY('page put')), write(`last/${path}`, { sha }).then(() => SAY('last put')), caches")
  .replace("e.waitUntil(ahead(list, path).then(tidy).catch(() => {}));", "SAY('answered'); e.waitUntil(ahead(list, path).then(() => SAY('ahead done')).then(tidy).then(() => SAY('tidied')).catch((x) => SAY('ahead ' + x)));");
const site = join(mkdtempSync(join(tmpdir(), 'dn-')), 'site'), b = spawnSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, site, 'a5'.repeat(20)], { encoding: 'utf8' }); console.log(b.stderr.slice(0, 300));
const swNew = readFileSync(join(site, 'sw.js'), 'utf8'), kinds = {
  bundle: () => spied(readFileSync(join(repo, 'sw.js'), 'utf8')),
  noahead: () => spied(readFileSync(join(repo, 'sw.js'), 'utf8')).replace('setTimeout(ok, 8000)', 'setTimeout(ok, 8e6)'),
  noworker: () => null,
  pass: () => `self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request)); });`,
  // each thing the answer to a page waits for, or does after it, left out in turn
  nowait: () => spied(readFileSync(join(repo, 'sw.js'), 'utf8')).replace("e.waitUntil(ahead(list, path)", "(ahead(list, path)"),
  noputs: () => spied(readFileSync(join(repo, 'sw.js'), 'utf8')).replace(/await Promise\.all\(\[setPage\(id[^\n]*/, ''),
  main: () => execFileSync('curl', ['-s', 'https://ejclark.github.io/domestique/sw.js'], { encoding: 'utf8' }),
  source: 'source',
  live: 'live',
};
const browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), [device] = pickDevices(), only = process.argv[2]?.split('+');
for (const [kind, make] of Object.entries(kinds)) {
  if (only && !only.includes(kind)) continue;
  if (typeof make !== 'string') { const js = make(); if (js) writeFileSync(join(site, 'sw.js'), js); else rmSync(join(site, 'sw.js')); }
  const { s, url } = make === 'live' ? { s: { close() {} }, url: 'https://ejclark.github.io/domestique/' } : await serve(make === 'source' ? repo : site); open.clear(); log = []; t0 = Date.now(); const out = [];
  if (process.argv.includes('--bf')) for (const rest of [1500, 11000]) {
    const p = await cdp.page(device), why = []; cdp.listeners.push((m) => { if (m.method === 'Page.backForwardCacheNotUsed') why.push(...m.params.notRestoredExplanations.map((x) => `${x.type} ${x.reason} ${x.context ?? ''} ${JSON.stringify(x.details ?? '').slice(0, 200)}`)); });
    await p.go(`${url}strength.html?end`); await p.waitFor(`document.documentElement?.dataset.ready === 'strength'`, 'ready'); await wait(rest); await p.evaluate('window.mark = 1');
    await p.evaluate(`setTimeout(() => location.assign('devices.html'))`, { userGesture: true }); await p.waitFor(`location.pathname.endsWith('devices.html') && document.readyState === 'complete'`, 'devices'); await wait(1500);
    await p.evaluate('setTimeout(() => history.back())', { userGesture: true }); await p.waitFor(`location.pathname.endsWith('strength.html') && document.readyState === 'complete'`, 'back'); await wait(1000);
    console.log(`=== ${kind}, ${rest} ms: kept ${await p.evaluate('Boolean(window.mark)')} ${why.join(' | ')}`); await p.close();
  }
  if (!process.argv.includes('--bf')) for (const how of ['address', 'address, 2 s between', 'address, front read first']) {
    const p = await cdp.page(device); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    const got = (what, x, ms = 20000) => Promise.race([x.then(() => 'ok'), wait(ms).then(() => 'HANGS')]).then((r) => { L(`${what}: ${r}; open: ${[...open.values()].slice(0, 9).join(' , ')}`); return r; });
    const ready = `document.documentElement?.dataset.ready === 'strength' && window.rehearsal`;
    const res = [];
    try {
      for (let i = 0; i < 4; i += 1) {
        L(`-- ${how} ${i}`);
        res.push(await got('front', p.go(`${url}${make === 'source' ? 'index.html' : 'apps.html'}`)));
        if (how.endsWith('between')) await wait(2000); if (how.endsWith('first')) await got('front read', p.waitFor(`document.readyState === 'complete' && document.querySelector('#apps a')`, 'front'));
        res.push(await got('lifting', how === 'link' ? p.evaluate(`setTimeout(() => location.assign('strength.html?day=easy'))`, { userGesture: true }).then(() => p.waitFor(ready, 'lifting')) : p.go(`${url}strength.html?day=easy`)));
        if (res.at(-1) === 'HANGS') { await got('and by itself, later', p.waitFor(ready, 'later'), 45000); break; }
        await p.waitFor(ready, 'the page');
        if (true) { await p.evaluate(`document.getElementById('start').click()`); await p.evaluate('rehearsal.run(12000)'); await wait(4000); L(`films ${await p.evaluate(`JSON.stringify([...document.querySelectorAll('video')].map((v) => [v.src.slice(0, 5), v.paused, v.currentTime]))`)}`); await p.evaluate(`localStorage.clear()`); } else await wait(4000);
        await p.evaluate(`window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true)`);
      }
    } catch (e) { res.push(e.message.slice(0, 200)); }
    out.push(`${how}: ${res.join(' ')}`); if (/HANGS/.test(res.join())) console.log(kind, how, '\n', log.slice(-70).join('\n')); log = []; await Promise.race([p.close(), wait(3000)]);
  }
  if (out.length) console.log(`=== ${kind}\n${out.join('\n')}`);  s.close();
}
process.exit(0);
