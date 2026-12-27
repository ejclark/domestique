#!/usr/bin/env node
/**
 * Does the lifting page always open? Many visits, each in a Chrome that has seen nothing before, and what stood still in one that didn't get ready.
 *   node tools/lifter3d/opens.mjs [slow|fast|free] [visits] [--at https://…/] [--cpu 4] [--together 1] [--past 30] [--line slow]
 * --at: the site itself; without it this checkout, served as Pages does. --past: seconds until a page counts as stuck; it then gets a minute more, and a reload.
 * --line: our own server is slow, and Chrome is left alone (say `free`): Chrome's own brake on the network can hang by itself.
 */
import { open } from './film.mjs';
import { host, NETS } from './phone.mjs';

/** What a page has asked for and not been given, from Chrome's own network events. */
export function traffic() {
  const asked = new Map(), went = [];
  let last = 0;
  return {
    heard({ method, params: p }) {
      if (method === 'Network.requestWillBeSent') asked.set(p.requestId, { url: p.request.url, at: p.timestamp, got: false });
      else if (method === 'Network.responseReceived' && asked.has(p.requestId)) Object.assign(asked.get(p.requestId), { got: p.response.status });
      else if (method === 'Network.loadingFinished') asked.delete(p.requestId);
      else if (method === 'Network.loadingFailed') { went.push({ url: asked.get(p.requestId)?.url, why: p.errorText }); asked.delete(p.requestId); } else return;
      last = Math.max(last, p.timestamp);
    },
    open: () => [...asked.values()].map((r) => ({ url: r.url.replace(/^.*?\/\/[^/]+/, ''), headers: r.got, quietFor: Math.round((last - r.at) * 10) / 10 })),
    failed: () => went,
  };
}
const READY = `document.documentElement?.dataset.ready === 'strength'`;
const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** One visit. @returns {{ms: number|null, stuck?: object}} */
export async function visit(url, { net = 'slow', cpu = 4, past = 30 } = {}) {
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
    Object.assign(stuck, { waiting: t.open().slice(0, 12), waits: t.open().length, failed: t.failed() });
    stuck.later = await until(60); // did it only take long?
    if (!stuck.later) { await p.send('Page.reload'); await rest(500); stuck.afterReload = await until(past); }
    return { ms: null, took: Date.now() - from, stuck };
  } finally { await p.close(); }
}

if (process.argv[1]?.endsWith('opens.mjs')) {
  const words = [], o = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) o[a.slice(2)] = process.argv[++i]; else words.push(a); }
  const net = words[0] ?? 'slow', many = Number(words[1] ?? 10), site = o.at ? { url: o.at, close() {} } : await host(undefined, NETS[o.line] ?? null), out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Number(o.together ?? 1) }, async () => { while (next < many) { next += 1; out.push(await visit(`${site.url}strength.html`, { net, ...(o.cpu && { cpu: +o.cpu }), ...(o.past && { past: +o.past }) }).catch((e) => ({ ms: null, stuck: { error: String(e.message) } }))); } }));
  site.close();
  const good = out.filter((r) => r.ms).map((r) => r.ms).sort((a, b) => a - b), bad = out.filter((r) => !r.ms);
  for (const b of bad) console.log(JSON.stringify(b).slice(0, 4000));
  console.log(`${o.at ?? 'this checkout'}, ${net}${o.line ? `, a ${o.line} line` : ''}: ${good.length} of ${out.length} opened, ready after ${(good[0] / 1000).toFixed(1)} to ${(good.at(-1) / 1000).toFixed(1)} s, the middle one ${(good[good.length >> 1] / 1000).toFixed(1)} s; ${bad.length} stuck`);
  process.exit(bad.length ? 1 : 0);
}
