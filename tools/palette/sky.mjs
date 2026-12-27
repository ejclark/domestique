#!/usr/bin/env node
/**
 * The household's night behind each app's first page, before it is in any app: real pages in night mode, photographed as they are and with tools/palette/sky.css laid over a copy.
 * Runs on GitHub's machine (docs/look.md): node tools/look/ask.mjs run tools/palette/sky.mjs --out "{out}" --camera --ref <commit> --from <this branch>
 *   --at index.html,ride.html   the pages     --size tv,phone     sky.<size>.png is the sky alone
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('../../', import.meta.url)), file = (f) => readFileSync(join(HERE, 'tools/palette', f));
const CSS = `${file('sky.css')}\n:root { --night: url("data:image/webp;base64,${file('night.webp').toString('base64')}"); }`;
const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), root = resolve(opt('--root', HERE)), out = resolve(opt('--out', 'out'));
const { Cdp, findChrome, launch, serve } = await import(pathToFileURL(join(root, 'tools/e2e/run.mjs')).href), { deviceOf, pictureName } = await import(pathToFileURL(join(root, 'tools/look/shots.mjs')).href);
/** Night, whatever the machine likes, and a sensor radio, so that the ride page shows its first page and not its warning. */
const READY = `Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { getAvailability: async () => true, getDevices: async () => [], requestDevice: async () => { throw new Error('none'); }, addEventListener() {} } });`;
const LAY = `(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(CSS)}; document.head.append(s); })()`, wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

mkdirSync(out, { recursive: true });
const site = await serve(root), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), errors = [];
try {
  for (const size of opt('--size', 'tv,phone').split(',')) for (const at of [...opt('--at', 'index.html,ride.html,strength.html?day=easy,today.html,dinner.html').split(','), 'sky']) {
    const p = await cdp.page(deviceOf(size)), snap = async (name) => writeFileSync(join(out, name), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: READY });
    await p.go(`${site.url}${at === 'sky' ? 'index.html' : at}`); await p.waitFor("document.readyState === 'complete'", at); await wait(1800);
    if (at !== 'sky') await snap(`before-${pictureName(at, size)}`);
    await p.evaluate(LAY); if (at === 'sky') await p.evaluate("[...document.body.children].forEach((n) => { n.style.visibility = 'hidden'; })"); await wait(900);
    await snap(at === 'sky' ? `sky.${size}.png` : `after-${pictureName(at, size)}`);
    errors.push(...p.errors.map((e) => `${at} ${size}: ${e}`)); await p.close();
  }
} finally { await browser.stop(); site.close(); }
console.log(JSON.stringify({ errors }));
