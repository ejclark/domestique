#!/usr/bin/env node
/**
 * Live through a workout as a lifter or rider would, and write down what they'd meet, in order: every line said out loud,
 * every change on the screen with how long it stayed up, and a picture at each new moment. No tokens: a clock turned by
 * hand (tools/rehearse/world.ts), so half an hour takes about a minute. The critics (critic.mts) read what this leaves.
 *
 *   node tools/critic/walk.mts --out <dir>                       this checkout, the lifting page
 *   node tools/critic/walk.mts --out <dir> --root <checkout>     another checkout, old or new
 *   ... --as lift|ride   --size 1512x860   --laptop (the lifting page from the owner's own server, tools/local)   --minutes 14
 *   --day f3a: another workout than the easy day; kinds.mts says which show every kind of lift
 *   --ask: then walks once more for the script's own questions (questions.mts) and leaves what they say no to in asked.json. A walk of its own: looking that closely takes time, and the readers' walk has to be the same every time
 *   --errands: by somebody who doesn't do as planned, on a phone (errands.mts); for the questions, no reader is given it
 *   --solid: with the 3D lifter, as his laptop draws him, not the flat figure that stands in where there is no graphics card
 *
 * Leaves, when it is walked for the questions, seen.gz.txt (every moment as an eye meets it) and kept.json (what the page saved). Always walked.json (the page and its version), walk.jsonl, walk.txt (the same, to read), sizes.txt (how much of the screen each part takes), for a ride talk.txt (the coach's lines, talk.mts), and NN.png beside them;
 * control.png is one screen spoilt on purpose, to check that a reader looks (critic.mts).
 */
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mjs';
import { worldSource } from '../rehearse/world.js';
import { LIFT, RIDE } from './scripts.mjs';
import { MESSY_LIFT } from './errands.mjs';
import { looker } from './look.js';
import { seer } from './seer.js';
import { steady } from './steady.js';
import { talkText } from './talk.mjs';
import { sizesText, toText } from './text.mjs';
import { filesOf, fingerprint, load } from './gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** The device a size stands for: a phone under 600 px wide, else a laptop window. */
function deviceFor(size) {
  const [width, height] = size.split('x').map(Number);
  const base = width < 600 ? PIXEL_6 : MAC_LAPTOP;
  return { ...base, metrics: { ...base.metrics, width, height, deviceScaleFactor: width < 600 ? 2 : 1 } };
}

/** The day every walk happens on: one clock, so the same page gives the same walk. A Monday, 3 PM UTC, in 2035. */
const DAY = Date.UTC(2035, 0, 1, 15);

/** Four letters drawn into each picture and written down nowhere but as a hash: only somebody who opened it can name them (gate.mts). */
const newCode = () => process.env.WALK_CODE ?? Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[randomInt(23)]).join('');
export const codeHash = (picture, code) => createHash('sha256').update(`${picture}:${String(code).toUpperCase()}`).digest('hex').slice(0, 16);

/** --solid: the 3D lifter, as his laptop draws him. No graphics card here, so the processor does it (as in rest.mts) ... */
function drawsSolid(chrome) {
  const own = join(mkdtempSync(join(tmpdir(), 'walk-')), 'chrome');
  writeFileSync(own, `#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --disable-gpu ] || a+=("$x"); done\nexec "${chrome}" --enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist "\${a[@]}"\n`, { mode: 0o755 });
  return own;
}
/** ... and only for the pictures that are kept: in between everything runs but the drawing. */
const SKIP = `{ const g = WebGL2RenderingContext.prototype; window.drawIt = false; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'clear']) { const real = g[n]; g[n] = function (...o) { if (window.drawIt) real.apply(this, o); }; } }`;

/** The lifting page as the owner's laptop serves it, with somebody made up to think for the coach. */
export async function laptop(root, { practice = true }                         = {}) {
  const { createLocal } = await import(pathToFileURL(join(root, 'tools/local/serve.mjs')).href);
  const port = 30000 + Math.floor(Math.random() * 20000);
  const say = "Here I answer you in my own words.";
  const local = createLocal({ root, port, practice, keeper: { save: async () => ({ kept: [], open: false }) }, ask: async () => ({ text: JSON.stringify({ say, sets: [], weight: 'same', act: 'none' }), parts: { allMs: 1900 } }) });
  await local.listen();
  return { url: `http://localhost:${port}/`, close: () => { local.server.closeAllConnections(); local.server.close(); } };
}

export async function walk({ root = ROOT, out, as = 'lift', size, onLaptop = false, minutes = 14, solid = false, day = 'easy', errands = false, asked = errands, chrome = findChrome() }                                                                                                                                                                                             )                                                                {
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  const from = Date.now();
  const device = deviceFor(size ?? (as === 'lift' && onLaptop ? '1512x860' : `412x${PAGE_HEIGHT}`));
  if (existsSync(out)) rmSync(join(out, 'walk.jsonl'), { force: true });
  mkdirSync(out, { recursive: true });
  const site = onLaptop ? await laptop(root) : await serve(root);
  const browser = await launch(solid ? drawsSolid(chrome) : chrome);
  const cdp = await Cdp.open(browser.ws);
  const rows = [], seen = [];
  let kept        = {}, pics = 0;
  try {
    const p = await cdp.page(device, { warmUp: as === 'lift' && !errands }), page = as === 'ride' ? 'ride.html' : 'strength.html';
    const held = asked || load(ROOT).screens[page].steady; // the lifting page's last reading was of a walk on the machine's clock: it turns with its next one (docs/critics.md)
    const files = filesOf(root, page, load(ROOT).screens[page].also).filter((f) => /\.m?[jt]s$/.test(f));
    /** Until the page says so: what it loads comes in by the machine's clock, what it waits for by ours. */
    if (held) p.waitFor = async (is, what) => {
      for (let i = 0; i < 1200 && !await p.evaluate(`document.readyState === 'complete' && location.protocol !== 'about:'`).catch(() => false); i += 1) await new Promise((ok) => setTimeout(ok, 25));
      await p.evaluate(`Promise.all(${JSON.stringify(files)}.map((f) => new Promise((ok) => document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: '/' + f.replace(/ts$/, 'js'), onload: ok, onerror: ok })))))`); // what the page fetches later is there the moment it asks
      for (let i = 0; i < 240; i += 1) {
        for (let n = 0; n < 12; n += 1) { if (await p.evaluate(`steady.step().then(() => Boolean(${is}))`)) return; await new Promise((ok) => setTimeout(ok, 25)); } // the machine first, for a third of a second: our clock moves only when the page waits for it
        await p.evaluate('rehearsal.run(125)');
      }
      throw new Error(`${what} never came (tools/critic/walk.mts)`);
    };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) sessionStorage.setItem('rehearsal:clock', sessionStorage.getItem('rehearsal:clock') ?? '${DAY}');${held ? `if (location.protocol.startsWith('http')) (${steady})();` : ''}${worldSource()}${held ? 'if (window.rehearsal) rehearsal.held = true;' : ''}` }); // our clock stands from the first line on: how long a page takes to load changes nothing
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${as === 'ride' ? 'window.lookerByText = true;' : ''}(${looker})();${asked ? `(${seer})()` : ''}` });
    if (solid) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: SKIP });
    const sec = () => p.evaluate(`Math.round((rehearsal.now() - ${DAY}) / 1000)`);
    const add = (row) => { rows.push({ ...(asked && { m: seen.length }), ...row }); return row; }; // m: how many moments were seen before it (questions.mts)
    const take = async (why, { spoilt = false }                       = {}) => {
      await p.evaluate('rehearsal.held = true');
      await p.evaluate('looker.loaded()');
      if (solid) await p.evaluate('window.drawIt = true, rehearsal.run(60).then(() => { window.drawIt = false; })');
      if (as === 'ride') rows.push(...(await p.evaluate('looker.pass(0, () => false)')).rows); // a view fades in on real time and our clock is pretend: without this the picture had it and the words now and then not, and the same page paid for a reader
      const drawn = await p.evaluate('looker.drawnAs()');
      const sizes = await p.evaluate('looker.sizes()');
      const code = newCode();
      const name = `${String((pics += 1)).padStart(2, '0')}.png`;
      await p.evaluate(`looker.mark('${code}')`);
      writeFileSync(join(out, name), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      await p.evaluate("looker.mark('')");
      add({ s: await sec(), who: 'PICTURE', what: name, why, sizes, look: createHash('sha256').update(drawn).digest('hex').slice(0, 16), code: codeHash(name, code), sections: await p.evaluate('looker.sections()') });
      if (spoilt) {
        const c = newCode();
        await p.evaluate(`looker.cover(true), looker.mark('${c}')`);
        writeFileSync(join(out, 'control.png'), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
        await p.evaluate("looker.cover(false), looker.mark('')");
        add({ s: await sec(), who: 'CONTROL', what: 'control.png', code: codeHash('control.png', c) });
      }
      return name;
    };
    /** Let time pass; everything heard or seen meanwhile is written down. Stops at `until` (in the page), or when the screen changes. */
    const pass = async (sec, { until = 'false' }                     = {}) => {
      const got = await p.evaluate(`looker.pass(${sec * 1000}, () => (${until}))`);
      rows.push(...got.rows);
      if (asked) seen.push(...await p.evaluate('window.seenRows.splice(0)'));
      return got.stopped;
    };
    /** The page is up: from here only our hand turns the clock, and it stands at the same moment however long the loading took. */
    const settle = () => p.evaluate(`rehearsal.held = true, rehearsal.run(Math.max(1, Math.ceil((rehearsal.now() - ${DAY}) / 10000)) * 10000 - (rehearsal.now() - ${DAY}))`);
    await (errands ? MESSY_LIFT : as === 'ride' ? RIDE : LIFT)({ p, url: site.url, pass, take, add, sec, settle, minutes, onLaptop, solid, day, count: () => seen.length });
    kept = await p.evaluate('Object.fromEntries(Object.entries(localStorage))');
    const errors = await p.evaluate('rehearsal.errors');
    if (errors.length || p.errors.length) add({ s: 0, who: 'PAGE ERROR', what: [...errors, ...p.errors][0] });
  } finally {
    await browser.stop();
    site.close();
  }
  rows.sort((a, b) => a.s - b.s);
  if (as === 'ride') {
    const code = newCode();
    writeFileSync(join(out, 'talk.txt'), await talkText(rows, root, code));
    rows.push({ s: rows.at(-1).s, who: 'CONTROL', what: 'talk.txt', code: codeHash('talk.txt', code) });
  }
  writeFileSync(join(out, 'walk.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync(join(out, 'walk.txt'), toText(rows, device.metrics));
  writeFileSync(join(out, 'sizes.txt'), sizesText(rows));
  if (asked) writeFileSync(join(out, 'seen.gz.txt'), gzipSync(seen.map((r) => JSON.stringify({ ...r, s: Math.round((r.at - DAY) / 100) / 10, at: undefined })).join('\n') + '\n').toString('base64')); // for questions.mts
  if (asked) writeFileSync(join(out, 'kept.json'), JSON.stringify(kept));
  const page = as === 'ride' ? 'ride.html' : 'strength.html';
  writeFileSync(join(out, 'walked.json'), `${JSON.stringify({ page, fingerprint: fingerprint(root, page, load(ROOT).screens[page].also) })}\n`); // which version this was, for a walk made on another machine (critic.mts --walked)
  return { moments: rows.length, pictures: pics, seconds: Math.round((Date.now() - from) / 1000) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, d ) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  if (!opt('--out')) { console.error('--out <dir> is needed'); process.exit(1); }
  const o = { root: resolve(opt('--root', ROOT)), out: resolve(opt('--out')), as: opt('--as', 'lift'), size: opt('--size'), onLaptop: a.includes('--laptop'), solid: a.includes('--solid'), day: opt('--day', 'easy'), errands: a.includes('--errands'), minutes: Number(opt('--minutes', 14)) };
  const go = async () => {
    const r = await walk(o);
    if (!a.includes('--ask')) return r;
    const dir = mkdtempSync(join(tmpdir(), 'asked-')), { ask } = await import('./questions.mjs');
    await walk({ ...o, out: dir, asked: true });
    writeFileSync(join(o.out, 'asked.json'), JSON.stringify(ask(dir)));
    return r;
  };
  go()
    .then((r) => { console.log(JSON.stringify(r)); process.exit(0); }, (e) => { console.error(e.message); process.exit(1); });
}
