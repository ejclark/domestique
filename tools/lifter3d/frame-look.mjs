#!/usr/bin/env node
/**
 * Pictures of the whole easy day as it runs with the 3D lifter in it, for putting beside a drawing: getting in, mid-set, the last rep and the rest of each lift,
 * then the end. Between the pictures nothing is drawn, so it takes about two minutes. Runs on GitHub's machine (docs/look.md):
 *   node tools/look/ask.mjs run tools/lifter3d/frame-look.mjs "{out}" 1512x860 [curl,db-bench]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { worldSource } from '../rehearse/world.js';

const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
/** A day like this one, done last week with two curls fewer: there is something to beat. */
const LAST = `if (!localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', JSON.stringify({ days: 4, usual: { at: 1, weights: {} } }));`;
const [out, size = '1512x860', only = ''] = process.argv.slice(2), [W, H] = size.split('x').map(Number), lifts = only ? only.split(',') : null;
mkdirSync(out, { recursive: true });
const site = await serve();
const p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, W, H, { before: `${worldSource({})};${SKIP}${LAST}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const in3d = (what) => p.run(`import('/src/strength/in3d.js').then((m) => ${what})`);
for (let i = 0; i < 480 && !(await in3d('m.state().ready')); i += 1) { const why = await in3d('m.state().why'); if (why) throw new Error(why); await new Promise((ok) => setTimeout(ok, 250)); }
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
const at = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'); return JSON.stringify({ end: !document.getElementById('summary').hidden, screen: l.dataset.screen, count: l.dataset.count, soon: l.dataset.soon, n: document.querySelector('#target .st-n')?.textContent }); })()`));
let n = 0;
const shoot = async (name) => {
  await p.run('rehearsal.held = true; window.noDrawing = false'); await new Promise((ok) => setTimeout(ok, 700)); await in3d('m.again()');
  n += 1; writeFileSync(join(out, `${String(n).padStart(2, '0')}-${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  console.log(name); await p.run('rehearsal.held = false; window.noDrawing = true');
};
const got = new Set();
for (let i = 0; i < 1500; i += 1) {
  const v = await at(), ex = (await in3d('m.state().now?.ex')) ?? 'nobody', key = v.end ? 'end' : `${ex}-${v.screen}-${v.screen === 'rest' ? (v.soon === 'true' ? 'soon' : 'early') : v.count}${v.count === 'follow' && Number(v.n) >= 5 ? '-half' : ''}`;
  if (!got.has(key) && (v.end || !lifts || lifts.includes(ex))) { got.add(key); await shoot(key); }
  if (v.end) break;
  const say = v.screen === 'ready' ? 'ready' : v.screen === 'set' && ['finished', 'own'].includes(v.count) ? 'done' : '';
  if (say) await p.run(`rehearsal.ear.say('${say}')`);
  await p.run(`rehearsal.run(${say ? 2500 : v.screen === 'rest' ? 4000 : 1500})`);
  if (v.screen === 'rest' && i % 6 === 5) { await p.run(`rehearsal.ear.say('ready')`); await p.run('rehearsal.run(2000)'); }
}
const errors = await p.run('JSON.stringify(rehearsal.errors)'); if (errors !== '[]') console.log('errors in the page:', errors);
process.exit(got.has('end') && errors === '[]' ? 0 : 1);
