#!/usr/bin/env node
/**
 * Every moment of a live scene, looked at by plain code before he sees it: on the big screen's own page, in headless Chrome.
 *
 *   node tools/local/live-check.mjs scene.tv.json […]     exit 1 when something is wrong, each fault with its first second
 *
 * Any scene: nothing but the scene itself in the first second and while the picture changes size as it plays (a screenshot, a zoom,
 * full screen). Its clock stands still meanwhile, so every picture must look like the last one. The 3D lifter as well: two whole loops,
 * ten moments a second, nothing missing, nothing extra, nothing through him (live-watch.js).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { createLocal } from './serve.mjs';
import { drawing3d } from './live.mjs';

const SMALL = [96, 54];
/** How far two small pictures are apart, 0..1: the share of points that changed clearly. */
export const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 1) if (Math.abs(a[i] - b[i]) > 24) n += 1; return n / a.length; };
/**
 * Pictures that don't belong, while time stands still: then every one must look like the last, when all has settled.
 * @param {{ at: number, grey: number[] }[]} shots @returns {number[]} when each came
 */
export const strangers = (shots, { most = 0.02 } = {}) => shots.slice(0, -1).filter((s) => apart(s.grey, shots.at(-1).grey) > most).map((s) => s.at);
/** A blank picture, or nearly: hardly any point differs from the most usual grey. */
export const blank = (grey) => { const n = {}; for (const g of grey) n[g >> 3] = (n[g >> 3] ?? 0) + 1; return Math.max(...Object.values(n)) / grey.length > 0.995; };

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

export async function check(file, { port = 8900 + Math.floor(Math.random() * 900), chrome = findChrome() } = {}) {
  const scene = readFileSync(file, 'utf8');
  const { id } = JSON.parse(scene);
  const faults = [];
  const local = createLocal({ port, practice: true, ask: null, keeper: null });
  await local.listen();
  const browser = await launch(drawing3d(chrome));
  try {
    const p = await (await Cdp.open(browser.ws)).page(null);
    const size = (width, height) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await size(960, 540);
    await p.go(`http://localhost:${port}/docs/picks/index.html`);
    await p.waitFor("document.documentElement.dataset.ready === 'tv'", 'the big screen');
    await p.evaluate(`(() => { const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(scene)}], ${JSON.stringify(basename(file))}, { type: 'application/json' })); const h = document.getElementById('hand'); h.files = d.files; h.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.waitFor(`tv.state().here.includes(${JSON.stringify(id)})`, 'the scene in the box');
    await p.evaluate(`tv.show(${JSON.stringify(id)})`);
    await p.waitFor('tv.state().mock?.ready || tv.state().mock?.failed', 'the scene');
    const { failed, screen, watched } = await p.evaluate('tv.state().mock'); // now: the next answers are the clock's, and shorter
    if (failed) return { id, faults: [`it doesn't start: ${failed}`] };
    const grab = async () => {
      const at = Date.now();
      const { data } = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
      const grey = await p.evaluate(`(async () => { const i = new Image(); i.src = 'data:image/jpeg;base64,${data}'; await i.decode(); const c = new OffscreenCanvas(${SMALL}), x = c.getContext('2d'); x.drawImage(i, 0, 0, ${SMALL}); const d = x.getImageData(0, 0, ${SMALL}).data, out = []; for (let k = 0; k < d.length; k += 4) out.push(Math.round(0.21 * d[k] + 0.72 * d[k + 1] + 0.07 * d[k + 2])); return out; })()`);
      return { at, grey, data };
    };
    const shots = [];
    /** What he would see in the next seconds, with the scene's own clock stopped. */
    const still = async (what, ms) => {
      const from = Date.now(), seen = [];
      while (Date.now() - from < ms) seen.push(await grab());
      seen.push(await grab());
      const odd = strangers(seen).filter((at) => at !== seen[0].at && at - from > 150); // the browser stretches the last picture until the scene has drawn at its new size
      if (odd.length) faults.push(`a picture that doesn't belong shows ${what}: ${odd.length} of ${seen.length}, first ${((odd[0] - from) / 1000).toFixed(1)} s in`);
      if (odd.length) { const at = join(tmpdir(), `${id}-${what.replace(/\W+/g, '-')}`); for (const [k, s] of [['odd', seen.find((x) => x.at === odd[0])], ['settled', seen.at(-1)]]) writeFileSync(`${at}-${k}.jpg`, Buffer.from(s.data, 'base64')); faults[faults.length - 1] += `; look at ${at}-odd.jpg and -settled.jpg`; }
      shots.push(...seen.map(({ grey }) => ({ grey })));
    };
    await p.evaluate('tv.do({ play: false })');
    await wait(650); // it fades in for 0.6 s
    await still('just after it comes up', 1500);
    for (const [w, h] of [[900, 500], [960, 540]]) { await size(w, h); await still(`when the picture changes size (${w} by ${h})`, 3500); }
    await p.evaluate('tv.do({ play: true })');
    if (shots.some((s) => blank(s.grey))) faults.push('an empty picture');
    const three = screen === 'gym' && watched;
    if (screen === 'gym' && !watched) faults.push('it was made before its moments could be looked at: build it again (live.mjs)');
    let moments = 0;
    if (three) {
      await p.evaluate('tv.do({ watch: true })');
      await p.waitFor('tv.state().mock?.watch || tv.state().mock?.refused', 'two whole loops', 120000);
      const { watch, refused } = await p.evaluate('({ watch: tv.state().mock.watch, refused: tv.state().mock.refused })');
      if (!watch) faults.push(`its moments can't be looked at: ${refused}`);
      else {
        moments = watch.live.frames + watch.loops.frames;
        for (const [what, [at, n]] of Object.entries(watch.live.faults)) faults.push(`${what}: ${n} of ${watch.live.frames} pictures drawn, first at ${at} s`);
        for (const [what, [at, n]] of Object.entries(watch.loops.faults)) faults.push(`${what}: ${n} of ${watch.loops.frames} moments, first at ${at} s`);
      }
    }
    return { id, faults, shots: shots.length, moments };
  } finally { await browser.stop(); local.server.closeAllConnections(); local.server.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('node tools/local/live-check.mjs scene.tv.json […]'); process.exit(2); }
  const all = [];
  for (const f of files) all.push(await check(resolve(f)).catch((err) => ({ id: basename(f), faults: [`the check stopped: ${err.message}`] }))); // one at a time: side by side each draws too few pictures
  for (const { id, faults, shots, moments } of all) console.log(faults.length ? `${id}: ${faults.length} wrong\n${faults.map((f) => `  - ${f}`).join('\n')}` : `${id}: nothing wrong in ${shots} pictures${moments ? ` and ${moments} moments of him` : ''}`);
  process.exitCode = all.some((a) => a.faults.length) ? 1 : 0;
}
