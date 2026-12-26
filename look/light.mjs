// One bench press in the running app with the light on: three moments of a set at his window size.
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from '../tools/e2e/run.mjs';
import { open } from '../tools/lifter3d/film.mjs';
import { worldSource } from '../tools/rehearse/world.js';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const site = await serve(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const p = await open(`${site.url}strength.html?day=easy&lifter=3d-any&light=rises`, 1512, 860, { before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const m = (js) => p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(${js}))`).then(JSON.parse);
for (let i = 0; i < 480 && !(await m('m.state()')).ready; i++) await wait(250);
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
const got = new Set(); let since = 0;
for (let i = 0; i < 1500 && got.size < 3; i++) {
  const v = JSON.parse(await p.run(`JSON.stringify({ ...document.getElementById('live').dataset })`)); if (!v.screen) break;
  const s = await m('m.state()'), bench = s.now?.ex === 'db-bench' && v.screen === 'set' && v.count === 'follow';
  if (bench) { const { k, back } = await m('m.where()'); const want = k > 0.97 ? 'low' : k < 0.03 ? 'high' : back && k > 0.35 && k < 0.65 ? 'halfway' : null; if (want && !got.has(want)) { got.add(want); await p.run('rehearsal.held = true; window.noDrawing = false'); await wait(300); await m('m.again()').catch(() => 0); await wait(100); const r = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(`${out}/app-${want}.jpg`, Buffer.from(r.result.data, 'base64')); await p.run('rehearsal.held = false; window.noDrawing = true'); console.error('seen', want); } }
  since = v.screen === 'rest' ? since + 1 : 0;
  if (v.screen === 'ready') { await p.run(`rehearsal.ear.say('ready')`); await p.run('rehearsal.run(2500)'); }
  else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await p.run(`rehearsal.ear.say('done')`); await p.run('rehearsal.run(2500)'); }
  else if (since > 45) { since = 0; await p.run(`rehearsal.ear.say('ready')`); await p.run('rehearsal.run(2500)'); }
  else await p.run(`rehearsal.run(${bench ? 150 : 2000})`);
}
await p.close(); process.exit(0);
