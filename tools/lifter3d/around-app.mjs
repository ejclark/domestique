#!/usr/bin/env node
/**
 * The lifter from any side in the running workout (../../src/strength/look-round.js): said, dragged and pressed, in a rest and in a set, with a picture after each, and proof that
 * the set and the clock never heard of it. Made-up lifter, made-up time.
 *   node tools/lifter3d/around-app.mjs --out <dir> [--lifts split-squat,row] [--size 1512x860]
 *   ... --buttons     only the buttons for a view, in a rest and in a set of each lift: do they stand clear of him all through the rep? Laptop and TV.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { worldSource } from '../rehearse/world.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = arg('out', 'around-app'), ids = arg('lifts', 'split-squat,row').split(','), [W, H] = arg('size', '1512x860').split('x').map(Number);
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
mkdirSync(out, { recursive: true });
const site = await serve(), p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, W, H, { before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const three = (f) => p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(${f}))`).then(JSON.parse), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
for (let i = 0; i < 480 && !(await three('m.state()')).ready; i++) await wait(250);
await p.run(`Promise.all(['program', 'library'].map((f) => import('/src/strength/' + f + '.js'))).then(([{ DAYS }, { EXERCISES }]) => {
  DAYS.easy.items.splice(0, 99, ...['bodyweight-squat', ...${JSON.stringify(ids)}].map((ex) => ({ ex, sets: 1, low: 8, high: 8, reps: 8, weight: EXERCISES[ex].load === 'body' ? 0 : 10, guess: true, light: true })));
  window.dispatchEvent(new Event('domestique:came')); })`);
for (let i = 0; i < 480 && !(await three(`${JSON.stringify(ids)}.every(m.has)`)); i++) await wait(250);
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
const at = () => p.run(`(() => { const l = document.getElementById('live'); return JSON.stringify({ screen: l.dataset.screen, count: l.dataset.count, reps: document.getElementById('target').textContent }); })()`).then(JSON.parse);
const say = (t) => p.run(`rehearsal.ear.say(${JSON.stringify(t)})`), run = (ms) => p.run(`rehearsal.run(${ms})`);
let n = 0; const lines = [], spoke = () => p.run('JSON.stringify((rehearsal.says ?? []).slice(-1).map((x) => x.text))').then(JSON.parse);
const shot = async (name) => {
  await p.run('rehearsal.held = true; window.noDrawing = false'); await wait(250); await three('(m.again(), null)');
  writeFileSync(join(out, `${String(n++).padStart(2, '0')}-${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  await p.run('rehearsal.held = false; window.noDrawing = true'); lines.push(`${name}: ${await three('m.viewNow()') ?? 'its own'} ${JSON.stringify(await at())}${name.endsWith('asked') ? ` said: ${await spoke()}` : ''}`); console.log(lines.at(-1));
};
const drag = (x) => p.run(`(() => { const f = document.getElementById('demo-fig'), b = f.getBoundingClientRect(), y = b.top + b.height / 2, e = (t, dx) => f.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: b.left + b.width / 2 + dx, clientY: y })); e('pointerdown', 0); e('pointermove', ${x / 2}); e('pointermove', ${x}); e('pointerup', ${x}); })()`);
const did = new Set(); let since = 0;
for (let i = 0; i < 900 && did.size < ids.length * 2; i++) {
  const v = await at(), ex = (await three('m.state()')).now?.ex; if (!v.screen) break; const key = `${ex} ${v.screen}`;
  if (ids.includes(ex) && ['rest', 'set'].includes(v.screen) && !did.has(key) && (v.screen === 'rest' ? ++since > 3 : v.count === 'follow')) {
    did.add(key); since = 0;
    if (process.argv.includes('--buttons')) {
      const out_ = () => p.run("document.getElementById('demo-fig').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))"); await run(2500); await out_(); await run(300); await out_(); await shot(`${ex}-${v.screen}-buttons`);
      const saw = JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => { const him = m.reachNow(), at = [...document.querySelectorAll('.st-look:not([hidden]) .st-look-to:not([hidden])')].map((b) => b.getBoundingClientRect()), wide = document.getElementById('stage').getBoundingClientRect().height * 0.04;
        return JSON.stringify({ there: at.length, points: him.length, words: [...document.querySelectorAll('#live *')].filter((e) => !e.closest('.st-look') && !e.children.length && e.textContent.trim() && e.getBoundingClientRect().width > 6 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).filter((e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].some((w) => at.some((b) => Math.min(b.right, w.right) > Math.max(b.left, w.left) && Math.min(b.bottom, w.bottom) > Math.max(b.top, w.top + w.height * 0.15))); }).map((e) => e.textContent.trim().slice(0, 30)), near: Math.round(Math.min(...at.flatMap((b) => him.map(([x, y]) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)))))), wide: Math.round(wide) }); })`));
      console.log(ex, v.screen, JSON.stringify(saw)); lines.push(`${ex} ${v.screen} ${JSON.stringify(saw)}`); if (!saw.points || saw.words.length || (saw.there && saw.near < saw.wide) || (!saw.there && v.screen === 'rest')) { console.error(`${ex}, ${v.screen}: the buttons lie on him or on words, or aren't there`); process.exitCode = 1; }
      continue;
    }
    await run(1500); await shot(`${ex}-${v.screen}-opens`);
    for (const t of ['from the front', 'zoom in', 'go back']) { await say(t); await run(2200); await shot(`${ex}-${v.screen}-${t.replace(/ /g, '-')}`); }
    if (v.screen === 'set') { await run(9000); await shot(`${ex}-set-later`); await drag(-160); await run(900); await shot(`${ex}-set-dragged`); await say('normal view'); await run(1500); }
    else { await say(ex === 'row' ? 'should the weight go in an arc or straight up' : 'does my back knee touch the floor'); await run(5000); await shot(`${ex}-rest-asked`); await p.run(`document.getElementById('demo-fig').dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))`); await run(300); await shot(`${ex}-rest-buttons`); }
    continue;
  }
  if (v.screen === 'ready') { await say('ready'); await run(2500); } else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await say('done'); await run(2500); }
  else if (v.screen === 'rest' && did.has(key)) { await say('ready'); await run(2500); } else await run(ids.includes(ex) ? 500 : 2000);
}
const errors = JSON.parse(await p.run('JSON.stringify(rehearsal.errors)')); await p.close(); writeFileSync(join(out, 'said.txt'), [...lines, `errors: ${JSON.stringify(errors)}`].join('\n'));
if (errors.length || did.size < ids.length * 2) { console.error(`errors ${JSON.stringify(errors)}, seen ${[...did]}`); process.exitCode = 1; }
site.close?.(); process.exit();
