#!/usr/bin/env node
/** Walks the film tryout page in a real browser: node tools/look/ask.mjs run tools/look/film-sync/walk.mjs --out "{out}" --page <tar.gz as base64> --plan <json>
 * The page's code comes in the words, the film beside this file. plan: [{size, dpr, slow, steps: [["wait", ms], ["eval", js], ["shot", name], ["drag", x1, y1, x2, y2], ["tap", x, y], ["perf", ms], ["film", name, pictures, rate, acts]]}] */
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../../e2e/run.mjs'; import { MAC_LAPTOP, PIXEL_6 } from '../../e2e/devices.mjs';
const a = process.argv, opt = (f) => a[a.indexOf(f) + 1], out = opt('--out'), root = mkdtempSync(join(tmpdir(), 'film-')); mkdirSync(out, { recursive: true });
cpSync(fileURLToPath(new URL('./film/', import.meta.url)), root, { recursive: true }); execFileSync('tar', ['xz', '-C', root], { input: Buffer.from(opt('--page'), 'base64') });
const site = await serve(root), browser = await launch(findChrome(), { solid: true }), cdp = await Cdp.open(browser.ws), said = []; const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
for (const d of JSON.parse(opt('--plan'))) {
  const [w, h] = d.size.split('x').map(Number), base = w < 600 ? PIXEL_6 : MAC_LAPTOP, p = await cdp.page({ ...base, metrics: { ...base.metrics, width: w, height: h, deviceScaleFactor: d.dpr ?? 1 } });
  if (d.slow) await p.send('Emulation.setCPUThrottlingRate', { rate: d.slow }); await p.go(`${site.url}index.html${d.at ?? ''}`); try { await p.waitFor('lift.K || lift.error', 'the film', 40000); } catch (e) { said.push(e.message); }
  const err = await p.evaluate('lift.error ?? ""'); if (err) said.push(err); const mouse = (type, x, y, more = {}) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...more });
  for (const [what, ...r] of d.steps) {
    if (what === 'wait') await pause(r[0]); if (what === 'eval') said.push(`${r[0].slice(0, 60)} -> ${JSON.stringify(await p.evaluate(r[0]))}`);
    if (what === 'shot') writeFileSync(join(out, `${r[0]}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    if (what === 'tap') { await mouse('mousePressed', r[0], r[1]); await pause(60); await mouse('mouseReleased', r[0], r[1]); }
    if (what === 'drag') { const [x1, y1, x2, y2] = r; await mouse('mousePressed', x1, y1); for (let i = 1; i <= 24; i += 1) { await mouse('mouseMoved', x1 + ((x2 - x1) * i) / 24, y1 + ((y2 - y1) * i) / 24, { buttons: 1 }); await pause(16); } if (r[4]) writeFileSync(join(out, `${r[4]}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); await mouse('mouseReleased', x2, y2); }
    // a clip, turned by hand picture by picture, so that a slow machine still films it at full speed: ["film", name, pictures, pictures a second, {"30": js to run at that picture}]
    if (what === 'film') for (let i = 0; i < r[1]; i += 1) { if (r[3]?.[i]) await p.evaluate(`${r[3][i]}, 1`); await p.evaluate(`lift.turn(${1 / r[2]})`); writeFileSync(join(out, `${r[0]}-${String(i).padStart(4, '0')}.jpg`), Buffer.from((await p.shot({ format: 'jpeg', quality: 88 })).data, 'base64')); }
    if (what === 'perf') { await p.evaluate('void (lift.perf.length = 0)'); await pause(r[0]); said.push(`${d.size} slow ${d.slow ?? 1}: ${await p.evaluate('(() => { const q = lift.perf, g = q.slice(1).map((x, i) => x[0] - q[i][0]).sort((x, y) => x - y), w = q.map((x) => x[1]).sort((x, y) => x - y), at = (l, s) => Math.round(l[Math.floor(l.length * s)] * 10) / 10; return `pictures a second ${Math.round(1000 / (g.reduce((x, y) => x + y, 0) / g.length))}, script ms half ${at(w, .5)}, worst 5% ${at(w, .95)}`; })()')}`); }
  }
  said.push(`errors ${JSON.stringify(p.errors)}`); await p.close();
}
console.log(said.join('\n')); await browser.stop(); site.close();
