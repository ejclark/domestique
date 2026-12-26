// Pictures of the running workout from a change that isn't on any branch yet: the rest before a new lift and the set, flat and in 3D, at his window sizes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from '../tools/e2e/run.mjs';
import { open } from '../tools/lifter3d/film.mjs';
import { worldSource } from '../tools/rehearse/world.js';
const out = process.argv[2], before = process.argv[3] === 'before'; mkdirSync(out, { recursive: true });
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const site = await serve();
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
for (const [name, W, H, mode] of before ? [['tv-before', 1920, 1080, '3d-any']] : [['tv-after', 1920, 1080, '3d-any'], ['laptop-flat', 1280, 744, 'flat'], ['half-flat', 1000, 700, 'flat'], ['phone-flat', 412, 780, 'flat'], ['phone-3d', 412, 780, '3d-any']]) {
  try {
    const p = await open(`${site.url}strength.html?day=easy&lifter=${mode}`, W, H, { before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
    const st = async () => JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`));
    if (mode !== 'flat') for (let i = 0; i < 480 && !(await st()).ready; i++) await wait(250);
    await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
    const at = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'); return JSON.stringify({ ...l.dataset, list: document.getElementById('steps').dataset.list, on: [...document.querySelectorAll('#steps li')].findIndex((x) => x.dataset.on === 'true'), next: document.querySelector('.st-next-name')?.textContent }); })()`));
    const step = (ms) => p.run(`rehearsal.run(${ms})`);
    const shoot = async (what) => { await p.run('rehearsal.held = true; window.noDrawing = false'); await wait(300); if (mode !== 'flat') await p.run(`import('/src/strength/in3d.js').then((m) => m.again())`); await wait(100); const r = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${out}/${name}-${what}.jpg`, Buffer.from(r.result.data, 'base64')); await p.run('rehearsal.held = false; window.noDrawing = true'); console.error('seen', name, what); };
    const got = new Set(); let since = 0;
    for (let i = 0; i < 900 && got.size < 9; i++) {
      const v = await at(); if (!v.screen) break;
      const lift = (v.next ?? '').replace(/\W+/g, '-').toLowerCase();
      const want = v.screen === 'set' && v.count === 'follow' ? 'set' : v.screen === 'rest' && v.lesson === 'true' && v.on >= 0 && v.list !== 'true' ? `rest-lesson-${lift}` : v.screen === 'rest' && (v.list === 'true' || before) ? (v.on >= 0 ? `rest-lit-${lift}` : v.lesson !== 'true' ? `rest-list-${lift}` : null) : null;
      if (want && !got.has(want)) { got.add(want); await shoot(want); }
      since = v.screen === 'rest' ? since + 1 : 0;
      if (v.screen === 'ready') { await p.run(`rehearsal.ear.say('ready')`); await step(2500); }
      else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await p.run(`rehearsal.ear.say('done')`); await step(2500); }
      else if (since > 70) { since = 0; await p.run(`rehearsal.ear.say('ready')`); await step(2500); }
      else await step(1500);
    }
    console.error(name, [...got].join(' '), JSON.stringify(await p.run('JSON.stringify(rehearsal.errors)')));
    await p.close();
  } catch (e) { console.error(name, 'failed:', e.message); }
}
process.exit(0);
