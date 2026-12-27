#!/usr/bin/env node
/**
 * Films the set screen as it runs, 3D lifter and all: a made-up lifter does the easy day, and the reps that are asked for are photographed picture by picture, with the
 * clock turned by hand, so a slow machine makes the same film. Pictures only: ffmpeg joins them where there is one. Runs on GitHub's machine (docs/look.md):
 *   node tools/look/ask.mjs run tools/lifter3d/reps.mjs "{out}" 1:0-14 [--size 1920x1080] [--fps 24] [--lift bodyweight-squat]
 * 1:0-14   set 1 of the lift, from 0 reps done to 14; 2:1-3,3:8-12 for parts of other sets. --at 2.2 only this second of each rep, for a look before a film.
 * Leaves s<set>-<picture>.jpg and film.json: for every picture the number on the screen, the second of the rep, and how lit the cue is.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { worldSource } from '../rehearse/world.js';

const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), [out, parts] = a, [W, H] = opt('--size', '1920x1080').split('x').map(Number), ms = 1000 / Number(opt('--fps', 24)), lift = opt('--lift', 'bodyweight-squat'), only = opt('--at') ? Number(opt('--at')) : null;
const want = Object.fromEntries(parts.split(',').map((p) => { const [set, reps] = p.split(':'), [from, to] = reps.split('-').map(Number); return [set, { from, to }]; }));
mkdirSync(out, { recursive: true });
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const site = await serve();
const p = await open(`${site.url}strength.html?day=easy&lifter=3d-any`, W, H, { before: `sessionStorage.getItem('rehearsal:clock') ?? sessionStorage.setItem('rehearsal:clock', '${Date.UTC(2027, 0, 4, 17, 5)}');${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const in3d = (what) => p.run(`import('/src/strength/in3d.js').then((m) => ${what})`);
for (let i = 0; i < 480 && !(await in3d('m.state().ready')); i += 1) { const why = await in3d('m.state().why'); if (why) throw new Error(why); await new Promise((ok) => setTimeout(ok, 250)); }
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
/** What the screen says now: the label holds the set, the cue how lit it is. */
const now = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'), t = (id) => document.getElementById(id).textContent; return JSON.stringify({ over: !document.getElementById('summary').hidden, screen: l.dataset.screen, count: l.dataset.count, set: /Set (\\d)/.exec(t('label'))?.[1] ?? '', n: Number(document.querySelector('#target .st-n')?.textContent ?? 0), t: document.getElementById('demo-fig').filmed?.t ?? 0, cue: t('set-cue'), lit: Number(document.getElementById('set-cue').style.getPropertyValue('--lit') || 0), say: t('set-say') }); })()`));
const rows = [], rep = Number(await p.run(`import('/src/strength/count.js').then((m) => m.repSec('${lift}'))`));
const snap = async (name, v) => { writeFileSync(join(out, `${name}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64')); rows.push({ name, ...v }); };
const left = new Set(Object.keys(want)), run = (by) => p.run(`rehearsal.run(${by})`);
await p.run('rehearsal.held = true');
for (let i = 0; i < 4000 && left.size; i += 1) {
  const v = await now(), ex = await in3d('m.state().now?.ex');
  if (v.over) break;
  if (v.screen === 'set' && ex === lift && left.has(v.set)) {
    const { from, to } = want[v.set], sec = v.count === 'follow' ? v.t : v.count === 'finished' ? Infinity : -1;
    if (sec >= from * rep && (sec < to * rep || v.count === 'finished')) {
      left.delete(v.set); await p.run('window.noDrawing = false'); await run(ms); // the first picture after a stretch that wasn't drawn is empty
      let k = 0, s = await now();
      while (s.count === 'follow' && s.t < to * rep) {
        const second = s.t % rep, had = k;
        if (only === null || Math.abs(second - only) <= ms / 2000 + 0.001) await snap(`s${v.set}-${String(k).padStart(4, '0')}`, { n: s.n, t: Math.round(s.t * 100) / 100, cue: s.cue, lit: s.lit, say: s.say });
        k = had + 1; await run(ms); s = await now();
      }
      await p.run('window.noDrawing = true'); continue;
    }
    await run(v.count === 'follow' ? Math.max(ms, Math.min(400, (from * rep - sec) * 1000)) : 400 > ms && from === 0 ? ms : 300); continue;
  }
  const say = v.screen === 'ready' ? 'ready' : v.screen === 'set' && ['finished', 'own'].includes(v.count) ? 'done' : '';
  if (say) await p.run(`rehearsal.ear.say('${say}')`);
  await run(say ? 2500 : v.screen === 'rest' ? 3000 : 1000);
}
const errors = await p.run('JSON.stringify(rehearsal.errors)');
writeFileSync(join(out, 'film.json'), `${JSON.stringify({ rep, ms, rows, errors: JSON.parse(errors) }, null, 1)}\n`);
console.log(`${rows.length} pictures`, errors === '[]' ? '' : errors);
process.exit(rows.length && errors === '[]' && !left.size ? 0 : 1);
