#!/usr/bin/env node
/**
 * Every app's first page at night, a real ride and a real set, photographed on one version of the site (docs/palette.md, "The household"). Runs on GitHub's machine:
 *   node tools/look/ask.mjs run tools/palette/sky.mjs --out "{out}" --camera --ref <commit> --from <this branch>      once per version, for a before and an after
 *   --at index.html,ride.html   the pages     --size tv,phone     --day   by daylight
 * words.json: every line of words that stands on the bare sky with its colour and contrast there, the lowest first. opens.json: first paint and load on a slow phone.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('../../', import.meta.url)), a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const root = resolve(opt('--root', HERE)), out = resolve(opt('--out', 'out')), scheme = a.includes('--day') ? 'light' : 'dark', PAGES = 'index.html,ride.html,today.html,dinner.html,devices.html,strength.html';
const { Cdp, findChrome, launch, serve } = await import(pathToFileURL(join(root, 'tools/e2e/run.mjs')).href), { deviceOf, pictureName } = await import(pathToFileURL(join(root, 'tools/look/shots.mjs')).href);
/** A sensor radio, so that the ride page shows its first page and not its warning. */
const READY = `Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { getAvailability: async () => true, getDevices: async () => [], requestDevice: async () => { throw new Error('none'); }, addEventListener() {} } });`;
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** The words in sight that stand on nothing but the page: their box, their colour. */
const BARE = `(() => { const list = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.bottom > innerHeight || b.top < 0) continue;
    if (!n.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let on = n.parentElement, bare = true; for (; on && on !== document.body; on = on.parentElement) { const s = getComputedStyle(on); if (s.backgroundImage !== 'none' || !/, 0\\)$|transparent/.test(s.backgroundColor)) { bare = false; break; } }
    if (bare) list.push({ words: n.data.trim().slice(0, 60), colour: getComputedStyle(n.parentElement).color, px: parseFloat(getComputedStyle(n.parentElement).fontSize), box: [b.left, b.top, b.width, b.height].map(Math.round) }); }
  return JSON.stringify(list); })()`;
/** The page's own ground in those boxes: words made invisible, a photograph, read back in the page a 16 px patch at a time. */
const lightest = (png, boxes) => `(async () => { const i = new Image(); i.src = 'data:image/png;base64,${png}'; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const k = i.width / innerWidth;
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return JSON.stringify(${JSON.stringify(boxes)}.map((t) => { const [l, y, w, h] = t.box.map((v) => Math.round(v * k)), s = Math.round(16 * k); let top = 0;
    for (let yy = y; yy < y + h; yy += s) for (let xx = Math.max(0, l); xx < l + w; xx += s) { const d = x.getImageData(xx, yy, s, s).data; let m = 0; for (let n = 0; n < d.length; n += 4) m += lum(d[n], d[n + 1], d[n + 2]); top = Math.max(top, m / (d.length / 4)); }
    const [r, g, b] = t.colour.match(/[\\d.]+/g).map(Number), ink = lum(r, g, b); return { ...t, contrast: Math.round(((Math.max(ink, top) + 0.05) / (Math.min(ink, top) + 0.05)) * 100) / 100 }; })); })()`;

mkdirSync(out, { recursive: true });
const site = await serve(root), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), errors = [], words = [], opens = [];
const open = async (at, size) => { const p = await cdp.page(deviceOf(size)); await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: READY });
  await p.go(`${site.url}${at}`); await p.waitFor("document.readyState === 'complete'", at); await wait(1800); return p; };
const shoot = async (p) => (await p.shot({ format: 'png' })).data, keep = (name, png) => writeFileSync(join(out, name), Buffer.from(png, 'base64'));
const done = async (p, what) => { errors.push(...p.errors.map((e) => `${what}: ${e}`)); await p.close(); };
try {
  for (const size of opt('--size', 'tv,phone').split(',')) {
    for (const at of opt('--at', PAGES).split(',')) {
      const p = await open(at, size); keep(pictureName(at, size), await shoot(p));
      const bare = JSON.parse(await p.evaluate(BARE)); await p.evaluate("(() => { const s = document.createElement('style'); s.textContent = '* { color: transparent !important; text-shadow: none !important; }'; document.head.append(s); })()"); await wait(700);
      words.push(...JSON.parse(await p.evaluate(lightest(await shoot(p), bare))).map((w) => ({ at, size, ...w }))); await done(p, `${at} ${size}`);
    }
    // the two feet that stay in sight: something has to scroll under them, and the front door's last line
    const setup = await open('ride.html', size); await setup.evaluate("document.getElementById('setup-bike').click()"); await wait(1200); keep(`a-start.${size}.png`, await shoot(setup)); await setup.evaluate('scrollBy(0, 160)'); await wait(500); keep(`a-start-scrolled.${size}.png`, await shoot(setup)); await done(setup, `start ${size}`);
    const door = await open('index.html', size); await door.evaluate('scrollTo(0, 1e5)'); await wait(700); keep(`a-door-foot.${size}.png`, await shoot(door)); await done(door, `door ${size}`);
    const ride = await open('ride.html', size); await ride.evaluate("document.getElementById('demo').click()"); await wait(6000); keep(`a-ride.${size}.png`, await shoot(ride)); await done(ride, `ride ${size}`);
    const set = await open('strength.html', size); await set.evaluate("document.getElementById('start').click()"); await wait(6000); keep(`a-set.${size}.png`, await shoot(set)); await done(set, `set ${size}`);
  }
  for (const at of ['index.html', 'ride.html', 'today.html']) for (let n = 0; n < 5; n++) {
    const p = await cdp.page(deviceOf('phone')); await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await p.send('Network.enable');
    await p.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.go(`${site.url}${at}?n=${n}`); await p.waitFor("document.readyState === 'complete'", at, 60000); await wait(500);
    opens.push({ at, ...JSON.parse(await p.evaluate("JSON.stringify({ paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0), load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd) })")) }); await p.close();
  }
} finally { await browser.stop(); site.close(); }
words.sort((x, y) => x.contrast - y.contrast); writeFileSync(join(out, 'words.json'), JSON.stringify(words, null, 1)); writeFileSync(join(out, 'opens.json'), JSON.stringify(opens, null, 1));
console.log(JSON.stringify({ errors, lowest: words.slice(0, 8).map((w) => [w.at, w.size, w.words, w.contrast]) }));
