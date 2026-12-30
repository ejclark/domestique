#!/usr/bin/env node
/** Temporary: three versions of the site against each other on a pretend phone, and proof that slimmed styles read the same. */
import { execFileSync as run } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { host, visit, NETS } from '../lifter3d/phone.mjs';
import { open } from '../lifter3d/film.mjs';
const [out, ...shas] = process.argv.slice(2), names = ['live', 'light-man', 'now'], roots = {}; mkdirSync(out, { recursive: true });
shas.forEach((sha, i) => { const src = `/tmp/src-${names[i]}`, to = `/tmp/site-${names[i]}`; run('git', ['init', '-q', src]); run('git', ['-C', src, 'fetch', '-q', '--depth', '1', 'https://github.com/ejclark/domestique', sha]); run('git', ['-C', src, 'checkout', '-q', 'FETCH_HEAD']); run('bash', [`${src}/.github/workflows/build-site.sh`, src, to, 'abc1234def'], { stdio: ['ignore', 'ignore', 'inherit'] }); roots[names[i]] = to; });
{ const site = await host(roots.now), was = await host(roots['light-man']), sheets = readdirSync(roots.now).filter((f) => f.endsWith('.css')), said = [];
  const tab = await open(`${site.url}index.html`, 412, 915, { ready: 'document.readyState === "complete"', flags: ['--ignore-certificate-errors'] });
  const rules = (css) => tab.run(`(() => { const s = new CSSStyleSheet(); s.replaceSync(${JSON.stringify(css)}); return [...s.cssRules].map((r) => r.cssText).join('\\n'); })()`);
  let n = 0; for (const f of sheets) { const [a, b] = await Promise.all(['light-man', 'now'].map((k) => rules(readFileSync(`${roots[k]}/${f}`, 'utf8')))); n += b.length; if (a !== b) said.push(f); }
  const dom = (html) => tab.run(`(() => { const d = new DOMParser().parseFromString(${JSON.stringify(html)}, 'text/html'), w = d.createTreeWalker(d, NodeFilter.SHOW_COMMENT), l = []; while (w.nextNode()) l.push(w.currentNode); l.forEach((c) => c.remove()); d.querySelectorAll('script:not([src]),style').forEach((s) => s.remove()); d.normalize(); return d.documentElement.outerHTML.replace(/\\s+/g, ' '); })()`);
  const pages = readdirSync(roots.now).filter((f) => f.endsWith('.html')), off = []; for (const f of pages) { const [a, b] = await Promise.all(['light-man', 'now'].map((k) => dom(readFileSync(`${roots[k]}/${f}`, 'utf8')))); if (a !== b) off.push(f); }
  console.log(`styles: ${sheets.length} sheets, ${n} letters of rules, different: ${said.join(' ') || 'none'}; pages: ${pages.length}, different: ${off.join(' ') || 'none'}`); await tab.close(); site.close(); was.close(); }
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], got = {};
const READY = { 'ride.html': 'document.documentElement.dataset.ready || document.querySelector("#start,#go,button")', 'today.html': 'document.querySelector("main *,button")' };
for (const net of ['fast', 'slow']) for (let turn = 0; turn < (net === 'fast' ? 3 : 2); turn++) for (const k of names) {
  const r = await visit({ net, root: roots[k] }), row = ((got[`strength ${net}`] ??= {})[k] ??= { page: [], there: [], kb: [] }); row.page.push(r.page); row.there.push(r.there ?? NaN); row.kb.push(r.kb.page + r.kb.solid);
  for (const page of ['ride.html', 'today.html', 'dinner.html']) {
    const site = await host(roots[k]), { down, wait } = NETS[net]; let last = 0; const t0 = Date.now();
    const tab = await open(site.url + page, 412, 915, { flags: ['--ignore-certificate-errors'], ready: 'document.readyState === "complete"', heard: ({ method }) => { if (method === 'Network.loadingFinished') last = Date.now(); }, first: async (send) => { await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: wait, downloadThroughput: down / 8, uploadThroughput: down / 16 }); await send('Emulation.setCPUThrottlingRate', { rate: 4 }); } });
    while (Date.now() - last < 1200) await new Promise((ok) => { setTimeout(ok, 100); });
    const loaded = await tab.run(`Math.round(Math.max(...performance.getEntriesByType('resource').filter((e) => /\\.js/.test(e.name)).map((e) => e.responseEnd)))`), row2 = ((got[`${page} ${net}`] ??= {})[k] ??= { page: [], all: [], kb: [] }); row2.page.push(loaded); row2.all.push(last - t0); row2.kb.push(Math.round([...site.sent.values()].reduce((a, b) => a + b, 0) / 1024)); await tab.close(); site.close();
  }
}
for (const [what, by] of Object.entries(got)) for (const [k, r] of Object.entries(by)) console.log(what.padEnd(18), k.padEnd(10), Object.entries(r).map(([m, l]) => `${m} ${mid(l)} (${l.join(' ')})`).join('  '));
writeFileSync(`${out}/race.json`, JSON.stringify(got)); process.exit(0);
