#!/usr/bin/env node
/**
 * Films the set screen as it runs, 3D lifter and all: a made-up lifter does the easy day, and the reps that are asked for are photographed picture by picture, with the
 * clock turned by hand, so a slow machine makes the same film. Pictures only: ffmpeg joins them where there is one. Runs on GitHub's machine (docs/look.md):
 *   node tools/look/ask.mts run tools/lifter3d/reps.mts "{out}" 1:0-14 [--size 1920x1080] [--fps 24] [--lift bodyweight-squat] [--sets 3]
 * 1:0-14   set 1 of the lift, from 0 reps done to 14; 2:1-3,3:8-12 for parts of other sets. --at 2.2 only this second of each rep, for a look before a film.
 * --rests 2,3: also the rest before those sets of it, a picture a second for its lesson and a few after, r<set>-<picture>.jpg; --reps 4 for shorter sets on the way there.
 * Leaves s<set>-<picture>.jpg and film.json: for every picture the number on the screen, the second of the rep, and how lit the cue is. --where 1: also where each of the
 * lift's marks is, on the glass and in the room, so another mark can be tried on the pictures without filming again.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';
import { worldSource } from '../rehearse/world.ts';

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), [out, parts] = a, [W, H] = opt('--size', '1920x1080').split('x').map(Number), ms = 1000 / Number(opt('--fps', 24)), lift = opt('--lift', 'bodyweight-squat'), only = opt('--at') ? Number(opt('--at')) : null, reps = Number(opt('--reps', 10)), rests = opt('--rests', '').split(',').filter(Boolean).map(Number);
const want = Object.fromEntries(parts.split(',').map((p) => { const [set, reps] = p.split(':'), [from, to] = reps.split('-').map(Number); return [set, { from, to }]; }));
mkdirSync(out, { recursive: true });
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const site = await serve();
const p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, W, H, { before: `sessionStorage.getItem('rehearsal:clock') ?? sessionStorage.setItem('rehearsal:clock', '${Date.UTC(2027, 0, 4, 17, 5)}');${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const in3d = (what) => p.run(`import('/src/strength/in3d.js').then((m) => ${what})`);
for (let i = 0; i < 480 && !(await in3d('m.state().ready')); i += 1) { const why = await in3d('m.state().why'); if (why) throw new Error(why); await new Promise((ok) => setTimeout(ok, 250)); }
if (lift !== 'bodyweight-squat') { // one short set of squats, then this lift: the way there is minutes shorter, and no weight has to be asked
  await p.run(`Promise.all(['program', 'library'].map((f) => import('/src/strength/' + f + '.js'))).then(([{ DAYS }, { EXERCISES }]) => {
    DAYS.easy.items.splice(0, 99, { ex: 'bodyweight-squat', sets: 1, low: 8, high: 8, reps: 8, weight: 0, light: true }, { ex: '${lift}', sets: ${Number(opt('--sets', 3))}, low: ${reps}, high: ${reps}, reps: ${reps}, weight: EXERCISES['${lift}'].load === 'body' ? 0 : 20, guess: true, light: true });
    window.dispatchEvent(new Event('domestique:came')); })`);
  for (let i = 0; i < 240 && !(await in3d(`m.has('${lift}')`)); i += 1) await new Promise((ok) => setTimeout(ok, 250));
}
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
/** What the screen says now: the label holds the set, the cue how lit it is. */
const now = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'), t = (id) => document.getElementById(id).textContent; return JSON.stringify({ over: !document.getElementById('summary').hidden, screen: l.dataset.screen, held: l.dataset.held === 'true', count: l.dataset.count, set: /Set (\\d)/.exec(t('label'))?.[1] ?? '', n: Number(document.querySelector('#target .st-n')?.textContent ?? 0), t: document.getElementById('demo-fig').filmed?.t ?? 0, cue: t('set-cue'), lit: Number(document.getElementById('set-cue').style.getPropertyValue('--lit') || 0), say: t('set-say') }); })()`));
const rows = [], rep = Number(await p.run(`import('/src/strength/count.js').then((m) => m.repSec('${lift}'))`));
const snap = async (name, v) => { writeFileSync(join(out, `${name}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64')); rows.push({ name, ...v }); };
let went = 0; const rested = new Set(), left = new Set(Object.keys(want)), run = (by) => p.run(`rehearsal.run(${by})`);
await p.run('rehearsal.held = true');
for (let i = 0; i < 1600 && left.size; i += 1) {
  const v = await now(), ex = await in3d('m.state().now?.ex');
  if (v.over) break;
  if (v.screen === 'set' && ex === lift && v.set) went = Number(v.set);
  if (v.screen === 'set' && ex === lift && left.has(v.set)) {
    const { from, to } = want[v.set], sec = v.count === 'follow' ? v.t : v.count === 'finished' ? Infinity : -1;
    if (sec >= from * rep && (sec < to * rep || v.count === 'finished')) {
      left.delete(v.set); await p.run('window.noDrawing = false'); await run(ms); // the first picture after a stretch that wasn't drawn is empty
      let k = 0, s = await now(); const where = () => p.run(`Promise.all([import('/src/strength/in3d.js'), import('/src/lifter3d/set-spots.js')]).then(([m, { SET_SPOTS }]) => JSON.stringify(Object.fromEntries(Object.entries(SET_SPOTS['${lift}'] ?? {}).map(([n, s]) => [n, { px: m.spotNow(n), at: s.at(m.state().now.solved), line: s.line(m.state().now.solved) }]))))`);
      while (s.count === 'follow' && s.t < to * rep) {
        const second = s.t % rep, had = k;
        if (only === null || Math.abs(second - only) <= ms / 2000 + 0.001) await snap(`s${v.set}-${String(k).padStart(4, '0')}`, { n: s.n, t: Math.round(s.t * 100) / 100, cue: s.cue, lit: s.lit, say: s.say, ...(opt('--where', '') && { where: JSON.parse(await where()) }) });
        k = had + 1; await run(ms); s = await now();
      }
      await p.run('window.noDrawing = true'); continue;
    }
    await run(v.count === 'follow' ? Math.max(ms, Math.min(400, (from * rep - sec) * 1000)) : 400 > ms && from === 0 ? ms : 300); continue;
  }
  if (rests.includes(went + 1) && v.screen === 'rest' && !rested.has(went + 1)) {
    const to = Number(await p.run(`document.getElementById('clock')?.textContent.replace(/[^0-9:]/g, '').split(':').reduce((a, b) => a * 60 + Number(b), 0) ?? 0`));
    if (to > 38) { await run(1000); continue; }
    rested.add(went + 1); await p.run('window.noDrawing = false'); await run(ms);
    for (let k = 0; k < 14; k += 1) { const s = await now(); if (s.screen !== 'rest') break; await snap(`r${went + 1}-${String(k).padStart(2, '0')}`, { ex, steps: await p.run(`[...document.getElementById('steps').children].map((li) => (li.dataset.on === 'true' ? '>' : '') + li.textContent).join('|')`) }); await run(k < 9 ? 1000 : 3000); }
    await p.run('window.noDrawing = true'); continue;
  }
  const say = v.screen === 'ready' || v.held ? 'ready' : v.screen === 'set' && ['finished', 'own'].includes(v.count) ? 'done' : '';
  if (i % 200 === 199) console.log(JSON.stringify({ i, ex, ...v })); // where it is, for one that never arrives
  if (say) await p.run(`rehearsal.ear.say('${say}')`);
  await run(say ? 2500 : v.screen === 'rest' ? 3000 : 1000);
}
const errors = await p.run('JSON.stringify(rehearsal.errors)');
writeFileSync(join(out, 'film.json'), `${JSON.stringify({ rep, ms, rows, errors: JSON.parse(errors) }, null, 1)}\n`);
console.log(`${rows.length} pictures`, errors === '[]' ? '' : errors);
process.exit(rows.length && errors === '[]' && !left.size ? 0 : 1);
