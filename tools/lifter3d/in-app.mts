#!/usr/bin/env node
/**
 * Does a workout notice when the 3D lifter goes? A whole workout by voice, once with the flat figure and once for every way 3D can fail,
 * on the test's own clock; what is saved must be the same to the last number. The graphics card's drawing is left out (it is not what is
 * asked here), so it runs anywhere; everything up to it is real.
 *   node tools/lifter3d/in-app.mts [mid-set,mid-rest,..] [--json]
 */
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';
import { worldSource } from '../rehearse/world.ts';
import { lifter } from '../rehearse/lifter.ts';

const NO_DRAWING = `for (const c of [WebGL2RenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) c.prototype[f] = function () { if (window.breakIt) throw new Error('the graphics driver broke'); };`;
/** Ways to go wrong. mode: the switch in the address; before: put in the page first; when: the moment to act, act: what happens then; why: what in3d.ts must say. */
export const WAYS = {
  flat: { mode: 'flat' },
  'all of it in 3D': { mode: '3d-any', stays: true, man: 'drawn' },
  'the film man, all of it': { mode: '3d-any&man=film', stays: true, man: 'film' },
  'the film man, his files missing': { mode: '3d-any&man=film', stays: true, man: 'drawn', before: `const f0 = window.fetch; window.fetch = (u, o) => (/lifter3d\\/man/.test(String(u)) ? Promise.reject(new Error('no such file')) : f0(u, o));` },
  'mid-set': { mode: '3d-any', when: `document.getElementById('live').dataset.screen === 'set' && document.getElementById('live').dataset.count === 'follow'`, act: `document.querySelector('#demo-fig canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`, why: /let go/ },
  'mid-rest': { mode: '3d-any', when: `document.getElementById('live').dataset.screen === 'rest'`, act: 'window.breakIt = true', why: /driver broke/ },
  'at load, file missing': { mode: '3d-any', before: `const f0 = window.fetch; window.fetch = (u, o) => (/lifter3d\\/body/.test(String(u)) ? Promise.reject(new Error('no such file')) : f0(u, o));`, why: /no such file/ },
  'at load, never answers': { mode: '3d-any', before: `const f0 = window.fetch; window.fetch = (u, o) => (/lifter3d\\/body/.test(String(u)) ? new Promise(() => {}) : f0(u, o));`, never: true },
  'no 3D in this browser': { mode: '3d-any', before: `const g0 = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : g0.call(this, k, o); };`, why: /./ },
  // told apart at once by the name of the card; and one that says it is a card, and then draws too slowly on the page
  'no graphics card': { mode: '3d', why: /processor|no graphics card/ },
  'too slow': { mode: '3d', before: `{ const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); }; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`, why: /pictures a second/ },
};
const SETUP = `localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: { 'db-bench': 35, row: 40 } } }));`;
/** What was saved, without the times of day. */
const bare = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['at', 'id', 'start', 'end', 'startedAt', 'endedAt', 'savedAt', 'from', 'to'].includes(k) ? undefined : v)));

export async function walk(base, way) {
  const w = WAYS[way], p = await open(`${base}strength.html?look=easy&lifter=${w.mode}`, 900, 560, { before: `${worldSource({})};${NO_DRAWING};${w.before ?? ''};if (!localStorage.getItem('domestique:strength:v2')) { ${SETUP} }`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
  try {
    const state = async () => JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`));
    for (let i = 0; i < 240; i++) { const s = await state(); if (s.ready || s.why || w.mode === 'flat' || (w.never && i > 8)) break; await new Promise((ok) => setTimeout(ok, 250)); }
    const loaded = await state();
    // seen: how long he was there in 3D; the moment to break it is watched for on the page's own clock
    await p.run(`window.seen = { solid: 0, flat: 0, broke: null }; setInterval(() => { const f = document.getElementById('demo-fig'); if (f.querySelector('canvas')) { seen.solid++; if (!seen.broke && ${w.when ?? 'false'} && seen.solid > 40) { seen.broke = document.getElementById('live').dataset.screen; seen.solidThen = seen.solid; ${w.act ?? ''}; } } else if (f.querySelector('svg')) seen.flat++; }, 100)`);
    await p.run(`document.getElementById('start').click()`);
    const r = JSON.parse(await p.run(`(${lifter})({ maxMin: 60 }).then((r) => JSON.stringify({ sets: r.sets, over: r.over, timedOut: r.timedOut }))`));
    const saved = JSON.parse(await p.run(`localStorage.getItem('domestique:strength:v2')`)).sessions ?? [];
    return { way, loaded, end: await state(), seen: JSON.parse(await p.run('JSON.stringify(seen)')), ...r, saved: bare(saved), errors: JSON.parse(await p.run('JSON.stringify(rehearsal.errors)')) };
  } finally { await p.close(); }
}
/** What is wrong with a walk beside the flat one, in words. */
export function faults(got, flat) {
  const w = WAYS[got.way], out = [];
  if (!got.over) out.push(`the workout never finished (${got.sets} sets)`);
  if (got.saved.length !== 1) out.push(`${got.saved.length} workouts saved`);
  if (JSON.stringify(got.saved) !== JSON.stringify(flat.saved)) out.push('what was saved is not what the flat figure saves');
  if (got.errors.length) out.push(`errors: ${got.errors.slice(0, 2).join(' / ')}`);
  if (w.why && !w.why.test(got.end.why)) out.push(`it should have stopped, and says: "${got.end.why}"`);
  if (w.when && (!got.seen.broke || got.seen.solid > got.seen.solidThen + 3)) out.push(`he was still there in 3D after it broke (${JSON.stringify(got.seen)})`);
  if ((w.stays || w.when) && !got.seen.solid) out.push('he never showed in 3D');
  if (w.man && got.loaded?.man !== w.man) out.push(`it should be the ${w.man} man, and is: ${got.loaded?.man}`);
  if (w.stays && got.end.why) out.push(`3D stopped by itself: ${got.end.why}`);
  if (w.mode !== 'flat' && !w.stays && !got.seen.flat) out.push('the flat figure never came back');
  return out;
}
if (process.argv[1]?.endsWith('in-app.mts')) {
  const only = process.argv[2] && !process.argv[2].startsWith('--') ? Object.keys(WAYS).filter((w) => w !== 'flat' && process.argv[2].includes(w)) : Object.keys(WAYS).slice(1), site = await serve(), all: Loose = {}, todo = ['flat', ...only];
  const lane = async () => { for (let way = todo.shift(); way; way = todo.shift()) { const t = Date.now(); all[way] = await walk(site.url, way).catch((e) => ({ way, saved: [], errors: [String(e)], end: {}, seen: {} })); all[way].took = Math.round((Date.now() - t) / 1000); } };
  await Promise.all(Array.from({ length: 4 }, lane));
  let bad = 0; for (const way of ['flat', ...only]) { const f = faults(all[way], all.flat); bad += f.length; console.log(`${f.length ? 'FAULT' : 'ok   '} ${way}: ${all[way].sets} sets, ${all[way].saved[0]?.setsDone ?? 0} saved; 3D on screen ${Math.round((all[way].seen.solid ?? 0) / 10)} s, flat ${Math.round((all[way].seen.flat ?? 0) / 10)} s; ${all[way].end.why || 'no stop'} (${all[way].took} s)${f.map((x) => `\n        ${x}`).join('')}`); }
  if (process.argv.includes('--json')) console.log(JSON.stringify(all.flat.saved));
  process.exit(bad ? 1 : 0);
}
