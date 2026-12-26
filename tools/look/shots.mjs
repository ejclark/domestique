#!/usr/bin/env node
/**
 * Pictures of any page at any size, with what a made-up person would have saved. Runs on GitHub's machine: node tools/look/ask.mjs shots ...
 *
 *   --at today.html,strength.html#progress   the pages   --size phone,side,laptop,tv or 412x831
 *   --seed <file.json>   what the page finds in its storage, {"key": value}   --long   the whole page, not only the window
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { SIZES } from '../critic/states.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** A size by name, or as 1512x860: under 600 px wide it is a phone. @param {string} size */
export function deviceOf(size) {
  if (SIZES[size]) return SIZES[size];
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(size);
  if (!m) throw new Error(`no size ${size}: ${Object.keys(SIZES).join(', ')} or 412x831`);
  const [width, height] = [Number(m[1]), Number(m[2])];
  const base = width < 600 ? PIXEL_6 : MAC_LAPTOP;
  return { ...base, metrics: { ...base.metrics, width, height, deviceScaleFactor: width < 600 ? 2 : 1 } };
}

/** @param {string} at @param {string} size */
export const pictureName = (at, size) => `${at.replace(/\.html/, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'home'}.${size}.png`;

export async function shots({ out, at, sizes, seed = {}, long = false, root = ROOT, chrome = findChrome() }) {
  if (!chrome) throw new Error('no Chrome found: this runs on GitHub (tools/look/ask.mjs)');
  mkdirSync(out, { recursive: true });
  const site = await serve(root);
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const made = [];
  try {
    for (const size of sizes) for (const where of at) {
      const p = await cdp.page(deviceOf(size));
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) for (const [k, v] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));` });
      await p.go(`${site.url}${where}`);
      await p.waitFor("document.readyState === 'complete'", where);
      await new Promise((ok) => { setTimeout(ok, 1500); });
      const name = pictureName(where, size);
      writeFileSync(join(out, name), Buffer.from((await p.shot({ format: 'png', captureBeyondViewport: long })).data, 'base64'));
      made.push({ name, errors: p.errors });
      await p.close();
    }
  } finally {
    await browser.stop();
    site.close();
  }
  return made;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2);
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  shots({ out: resolve(opt('--out', 'out')), at: opt('--at', 'index.html').split(','), sizes: opt('--size', 'phone,laptop').split(','), root: resolve(opt('--root', ROOT)), seed: opt('--seed') ? JSON.parse(readFileSync(opt('--seed'), 'utf8')) : {}, long: a.includes('--long') })
    .then((m) => { console.log(JSON.stringify(m, null, 1)); process.exitCode = m.some((x) => x.errors.length) ? 1 : 0; }, (e) => { console.error(e.message); process.exitCode = 1; });
}
