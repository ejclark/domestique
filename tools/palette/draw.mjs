#!/usr/bin/env node
/**
 * The garage's look on the real lifting pages, before it is in the app: the page is copied, tools/palette/garage.patch is laid over the copy, and the copy is photographed.
 * The app itself is never touched. Made-up lifter only. Runs on GitHub's machine (docs/look.md):
 *   node tools/look/ask.mjs run tools/palette/draw.mjs --only lift --out "{out}" --camera --ref <commit with the page> --from <this branch>
 *   --only lift       a rest with each --line (chalk,light,air), and a set
 *          stills     the lifts' own pictures in the new room: --ids row,rdl or all
 *          <a walk>   any walk of tools/critic/states.mjs, by its name: recap-full, recap-skipped, weeks-in ...; the lifts' pictures are drawn in the new room first
 *   --size tv,phone   for the walks
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('../../', import.meta.url)), PATCH = join(HERE, 'tools/palette/garage.patch');
/** Seconds left in the rest before the row, and seconds into its set, at which a picture is taken: a step is lit, and the weight is on its way. */
const REST = [36], SET = [13];
/** The pale blue of an arc, for the line that is light. */
const ARC = '#a8e4ff';

/** The rest before the row and the row itself, with the 3D lifter: the processor draws him here, so only while a picture is taken (as tools/critic/rest.mjs does). */
async function lifting(copy, to, critic, lines) {
  const [{ open, hands, SIZES }, { laptop }, { Cdp, findChrome, launch }] = await Promise.all([critic('states.mjs'), critic('walk.mjs'), import(pathToFileURL(join(copy, 'tools/e2e/run.mjs')).href)]);
  const site = await laptop(copy, { practice: false }), chrome = join(mkdtempSync(join(tmpdir(), 'chrome-')), 'chrome');
  writeFileSync(chrome, `#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --disable-gpu ] || a+=("$x"); done\nexec "${findChrome()}" --enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist "\${a[@]}"\n`, { mode: 0o755 });
  const browser = await launch(chrome), took = [];
  try {
    const p = await open(await Cdp.open(browser.ws), site.url, { device: SIZES.tv, now: Date.UTC(2027, 0, 4, 15), path: 'strength.html?day=easy&lifter=3d-any' });
    await p.evaluate(`(() => { const g = WebGL2RenderingContext.prototype; window.drawIt = false; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'clear']) { const real = g[n]; g[n] = function (...o) { if (window.drawIt) real.apply(this, o); }; } })()`);
    const h = hands(p), live = `document.getElementById('live').dataset`, snap = async (name) => { await p.evaluate('window.drawIt = true, rehearsal.run(60).then(() => { window.drawIt = false; })'); await p.evaluate('looker.loaded()'); writeFileSync(join(to, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); took.push(name); };
    await p.waitFor(`import('/src/strength/in3d.js').then((m) => m.state().ready)`, 'the 3D lifter', 90000);
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light'); await h.run(6);
    const now = () => p.evaluate(`(() => { const c = /^(\\d+):(\\d\\d)$/.exec(document.getElementById('clock').textContent.trim()); return { screen: ${live}.screen, held: ${live}.held, count: ${live}.count, lift: document.getElementById('exercise').textContent, next: document.querySelector('.st-next-name')?.textContent ?? '', left: c ? +c[1] * 60 + +c[2] : null }; })()`);
    for (let n = 0, rest = [...REST]; n < 900; n += 1) {
      const v = await now();
      if (v.screen === 'set' && /row/i.test(v.lift)) break;
      if (v.screen === 'set') { await h.until(`${live}.count === 'finished' || ${live}.screen !== 'set'`, 100); await h.run(1); await h.say('done'); }
      else if (v.held === 'true' || v.screen === 'ready') await h.say('ready');
      else if (/row/i.test(v.next)) { if (v.left !== null && v.left <= rest[0]) { const at = rest.shift(); for (const line of lines) { await p.evaluate(`(() => { const d = document.documentElement; d.dataset.line = '${line}'; d.style.setProperty('--cue', '${line === 'light' ? ARC : '#ffffff'}'); })()`); await new Promise((r) => { setTimeout(r, 600); }); await snap(`rest-${at}-${line}`); } } await h.run(0.5); } else await h.run(3);
    }
    await h.until(`${live}.count === 'follow'`, 60);
    for (const [i, s] of SET.entries()) { await h.run(s - (SET[i - 1] ?? 0)); await snap(`set-${s}`); }
    return { took, state: await p.evaluate(`import('/src/strength/in3d.js').then((m) => { const s = m.state(); return { on: s.on, ready: s.ready, why: s.why }; })`), errors: p.errors };
  } finally { await browser.stop(); site.close(); }
}

/** @param {{root: string, out: string, only: string[], lines: string[], sizes: string[], ids: string}} o */
async function draw({ root, out, only, lines, sizes, ids }) {
  const copy = join(mkdtempSync(join(tmpdir(), 'garage-')), 'site'); mkdirSync(out, { recursive: true });
  cpSync(root, copy, { recursive: true, filter: (p) => !/\/(\.git|node_modules)(\/|$)/.test(p) });
  if (existsSync(PATCH) && !existsSync(join(copy, 'garage.css'))) execFileSync('git', ['apply', '--whitespace=nowarn', PATCH], { cwd: copy, stdio: 'inherit' });
  const page = join(copy, 'src/strength/stills.js'); writeFileSync(page, readFileSync(page, 'utf8').replace('loading="lazy"', 'loading="eager"')); // some were still on their way when the picture was taken
  const critic = (file) => import(pathToFileURL(join(copy, 'tools/critic', file)).href), said = {};
  if (only.includes('lift')) said.lift = await lifting(copy, out, critic, lines);
  const walks = only.filter((w) => !['lift', 'stills'].includes(w)), stills = join(out, 'stills');
  if (only.includes('stills') || walks.length) {
    execFileSync(process.execPath, ['tools/lifter3d/stills.mjs', ...(ids === 'all' ? ['--all'] : [ids]), '--out', stills], { cwd: copy, stdio: 'inherit' });
    for (const f of readdirSync(stills)) for (const d of ['', 'big/']) copyFileSync(join(stills, f), join(copy, 'src/lifter3d/stills', d, f.replace('.png', '.webp'))); // a browser goes by what is in the file
  }
  if (walks.length) { const { states, WALKS } = await critic('states.mjs'); said.walks = await states({ root: copy, out, sizes, walks: WALKS.filter((w) => walks.includes(w.name)) }); }
  return said;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), list = (f, d) => opt(f, d).split(',');
  const said = await draw({ root: resolve(opt('--root', HERE)), out: resolve(opt('--out', 'out')), only: list('--only', 'lift'), lines: list('--line', 'chalk,light,air'), sizes: list('--size', 'tv'), ids: opt('--ids', 'split-squat,row,db-bench,rdl,leg-extension,ez-curl,lateral-raise,band-pull-apart,hip-thrust,incline-press') });
  console.log(JSON.stringify(said, null, 1).slice(0, 6000));
}
