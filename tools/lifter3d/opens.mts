#!/usr/bin/env node
/**
 * Does the lifting page always open? Many visits, each in a Chrome that has seen nothing before, and what stood still in one that didn't get ready.
 *   node tools/lifter3d/opens.mts [slow|fast|free] [visits] [--at https://…/] [--cpu 4] [--together 1] [--past 30] [--line slow] [--page made-up]
 * --at: the site itself; without it this checkout, served as Pages does. --past: seconds until a page counts as stuck; it then gets a minute more, and a reload.
 * --line: our own server is slow, and Chrome is left alone (say `free`): Chrome's own brake on the network can hang by itself.
 * --page made-up: a page that isn't ours at all, of 290 small files: does it hang there too?
 */
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from './film.mts';
import { host, NETS, traffic } from './phone.mts';

const READY = `document.documentElement?.dataset.ready === 'strength'`;
/** As many files as the lifting page and as big, two hosts, and nothing of ours. */
function madeUp() {
  const dir = mkdtempSync(join(tmpdir(), 'made-up-')), pad = Array.from({ length: 110 }, (_, i) => `export const v${i} = ${JSON.stringify(createHash('sha256').update(String(i * 7919)).digest('hex'))};`).join('\n');
  for (let i = 0; i < 290; i += 1) writeFileSync(join(dir, `m${i}.js`), `${[1, 2, 3, 4, 5, 6, 7, 8].map((k) => i * 8 + k).filter((n) => n < 290).map((n) => `import './m${n}.js';`).join('\n')}\n// ${i}\n${pad.slice(0, 5200).replace(/[^\n]*$/, "")}\n`);
  writeFileSync(join(dir, 'strength.html'), `<!doctype html><title>made up</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700&display=swap"><p style="font-family:Manrope">made up</p><script type="module">import './m0.js'; document.documentElement.dataset.ready = 'strength';</script>`);
  return dir;
}
const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** One visit. */
export async function visit(url, { net = 'slow', cpu = 4, past = 30 }: { net?: string; cpu?: number; past?: number } = {}): Promise<{ms: number|null, stuck?: Loose; took?: number}> {
  const t = traffic(), from = Date.now(), n = NETS[net];
  const p = await open(url, 412, 915, {
    ready: 'true', heard: t.heard, flags: ['--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required'],
    first: async (send) => {
      await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true });
      if (n) await send('Network.emulateNetworkConditions', { offline: false, latency: n.wait, downloadThroughput: n.down / 8, uploadThroughput: n.down / 16 });
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true }); await send('Emulation.setCPUThrottlingRate', { rate: cpu });
    },
  });
  const until = async (s) => { for (const end = Date.now() + s * 1000; Date.now() < end; await rest(50)) if (await p.run(READY)) return Math.round(await p.run('performance.now()')); return null; };
  try {
    const ms = await until(past);
    if (ms) return { ms };
    const stuck = JSON.parse(await p.run(`JSON.stringify({ at: location.href, state: document.readyState, title: document.title, text: document.body?.innerText.slice(0, 160), clock: performance.now(), files: performance.getEntriesByType('resource').length })`));
    Object.assign(stuck, { waiting: t.open().slice(0, 12), waits: t.open().length, failed: t.failed(), quiet: t.quiet(), frozen: t.frozen() });
    stuck.later = await until(60); // did it only take long?
    if (!stuck.later) { await p.send('Page.reload'); await rest(500); stuck.afterReload = await until(past); }
    return { ms: null, took: Date.now() - from, stuck };
  } finally { await p.close(); }
}

if (process.argv[1]?.endsWith('opens.mts')) {
  const words = [], o: Loose = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) o[a.slice(2)] = process.argv[++i]; else words.push(a); }
  const net = words[0] ?? 'slow', many = Number(words[1] ?? 10), site = o.at ? { url: o.at, close() {} } : await host(o.page === 'made-up' ? madeUp() : undefined, NETS[o.line] ?? null), out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Number(o.together ?? 1) }, async () => { while (next < many) { next += 1; out.push(await visit(`${site.url}strength.html`, { net, ...(o.cpu && { cpu: +o.cpu }), ...(o.past && { past: +o.past }) }).catch((e) => ({ ms: null, stuck: { error: String(e.message) } }))); } }));
  site.close();
  const good = out.filter((r) => r.ms).map((r) => r.ms).sort((a, b) => a - b), bad = out.filter((r) => !r.ms);
  for (const b of bad) console.log(JSON.stringify(b).slice(0, 4000));
  console.log(`${o.at ?? (o.page ? 'a made-up page' : 'this checkout')}, ${net}${o.line ? `, a ${o.line} line` : ''}: ${good.length} of ${out.length} opened, ready after ${(good[0] / 1000).toFixed(1)} to ${(good.at(-1) / 1000).toFixed(1)} s, the middle one ${(good[good.length >> 1] / 1000).toFixed(1)} s; ${bad.length} stuck`);
  process.exit(bad.length ? 1 : 0);
}
