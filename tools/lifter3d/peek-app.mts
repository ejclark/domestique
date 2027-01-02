#!/usr/bin/env node
/**
 * "Show me again" in a running set (../../src/strength/peek-ui.ts), in two tabs that run the same made-up workout to the same second: in one it is asked for, in the other
 * nothing is said. A picture at each moment, and proof that the count, the reps and the set that is written down are the same in both.
 * --busy: no pictures, and it is asked for, turned, sent back and tapped away over and over, until the set is over. Any word said while they change sides gives the
 *   coach's own line room, and the next side starts a moment later. So the other tab hears as many words then, about the big lifter,
 *   and since no two words are equally long, only the set written down has to be the same there, its times to half a second. With --tap nothing is said in either, and every moment has to be.
 *   node tools/look/ask.mts run tools/lifter3d/peek-app.mts --out "{out}" [--lift split-squat] [--size 1512x860] [--tap] [--busy]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';
import { worldSource } from '../rehearse/world.ts';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = arg('out', 'peek-app'), ex = arg('lift', 'split-squat'), [W, H] = arg('size', '1512x860').split('x').map(Number), tap = process.argv.includes('--tap'), busy = process.argv.includes('--busy');
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), STEP = 400;
mkdirSync(out, { recursive: true });
const site = await serve();
/** The page in a set of the lift, its count on. */
async function inSet() {
  const p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, W, H, { before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
  const three = (f) => p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(${f}))`).then(JSON.parse);
  for (let i = 0; i < 480 && !(await three('m.state()')).ready; i++) await wait(250);
  await p.run(`Promise.all(['program', 'library'].map((f) => import('/src/strength/' + f + '.js'))).then(([{ DAYS }, { EXERCISES }]) => {
    DAYS.easy.items.splice(0, 99, ...['bodyweight-squat', ${JSON.stringify(ex)}, 'calf-raise-bw'].map((ex) => ({ ex, sets: 1, low: 8, high: 8, reps: 8, weight: EXERCISES[ex].load === 'body' ? 0 : 10, guess: true, light: true })));
    window.dispatchEvent(new Event('domestique:came')); })`);
  for (let i = 0; i < 480 && !(await three(`m.has(${JSON.stringify(ex)})`)); i++) await wait(250);
  await p.run(`rehearsal.held = true; window.noDrawing = true; document.getElementById('start').click()`); // from here on time goes only where it is told to, in both tabs alike
  const at = () => p.run(`(() => { const l = document.getElementById('live'); return JSON.stringify({ screen: l.dataset.screen, count: l.dataset.count ?? null, reps: document.getElementById('target').textContent }); })()`).then(JSON.parse);
  const say = (t) => p.run(`rehearsal.ear.say(${JSON.stringify(t)})`), run = (ms) => p.run(`rehearsal.run(${ms})`);
  for (let i = 0; i < 900; i++) {
    const v = await at(), on = (await three('m.state()')).now?.ex; if (!v.screen) throw new Error('the workout ended before the lift came');
    if (on === ex && v.screen === 'set' && v.count === 'follow') return { p, at, say, run, three };
    if (v.screen === 'ready' || v.screen === 'rest') await say('ready'); else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) await say('done');
    await run(on === ex && v.screen === 'set' ? 100 : 1500);
  }
  throw new Error('the set never began');
}
const [mine, plain] = await Promise.all([inSet(), inSet()]), { p, say } = mine; let n = 0;
const peek = () => p.run(`(() => { const b = document.getElementById('peek'), r = b.getBoundingClientRect(); return JSON.stringify({ up: !b.hidden, box: [r.left, r.top, r.width, r.height].map(Math.round), words: b.textContent }); })()`).then(JSON.parse);
const shot = async (name) => {
  writeFileSync(join(out, `${n++}-${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  await p.run('window.noDrawing = true'); console.log(name, JSON.stringify({ ...(await mine.at()), ...(await peek()) }));
};
/** What happens in the set, by the step it happens at. */
const does = { 2: ['asked', () => (tap ? p.run(`document.getElementById('how').click()`) : say('show me again'))], 5: ['down'], 8: ['buttons', () => p.run(`window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))`)], 11: ['held'], 14: ['front', () => say('from the front')], 18: ['front-later'], 26: ['second'], 50: ['gone'] };
const how = () => p.run(`document.getElementById('how').click()`), shut = () => p.run(`{ const b = document.getElementById('peek'); if (!b.hidden) b.click(); }`), both = (t, other) => () => Promise.all([say(t), plain.say(other)]);
const BUSY = tap ? [how, shut, how, how, shut] : [both('show me again', 'side view'), both('from the front', 'side view'), both('back', 'side view'), both('back', 'side view'), how, both('closer', 'side view'), both('show me again', 'side view'), shut];
/** The sets written down so far: what a workout is saved from. */
const written = (t) => t.p.run(`import('/src/strength/open-lift.js').then((m) => JSON.stringify(m.loadOpen(localStorage)?.session.log ?? null))`).then(JSON.parse)
  .then((log) => log?.map((r) => Object.fromEntries(Object.entries<number>(r).map(([k, v]) => [k, v > 1e12 ? v - log[0].go : v])))); // times from the first set on: the two tabs were not opened in the same moment
const apart = [], before = (await written(plain))?.length ?? 0; let ended = null, ups = 0; const over = new Set();
for (let i = 0; i < 700 && !ended; i++) {
  const [name, act] = busy ? [null, i % 4 === 2 && !over.size && BUSY[((i - 2) / 4) % BUSY.length]] : (does[i] ?? []); if (act) await act();
  if (name) await p.run('window.noDrawing = false'); await Promise.all([mine.run(STEP), plain.run(STEP)]); const [a, b] = await Promise.all([mine.at(), plain.at()]);
  if (!(busy && !tap) && JSON.stringify(a) !== JSON.stringify(b)) apart.push(`${(i * STEP) / 1000} s: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
  if (name) await shot(name); if (busy) ups += (await peek()).up; if (a.screen !== 'set' && b.screen !== 'set') ended = a; for (const [t, v] of [[mine, a], [plain, b]]) if (['finished', 'own'].includes(v.count) && v.screen === 'set') { over.add(t); await t.say('done'); }
}
const near = (x, y) => x?.length === y?.length && x?.every((r, i) => JSON.stringify({ ...r, t: 0 }) === JSON.stringify({ ...y[i], t: 0 }) && Math.abs(r.t - y[i].t) <= (busy && !tap ? 500 : 0));
const sets = await Promise.all([written(mine), written(plain)]); if (!near(...sets)) apart.push(`written down: ${JSON.stringify(sets[0])} against ${JSON.stringify(sets[1])}`);
if (!ended) apart.push('the set never ended'); else if (!((sets[0]?.length ?? 0) > before)) apart.push('and no set was written down');
console.log('written down:', JSON.stringify(sets[0]?.slice(before)), busy ? `| the small picture was up at ${ups} moments` : '');
const errors = await p.run('JSON.stringify(rehearsal.errors)');
console.log(apart.length ? `NOT the same set in ${apart.length} moments:\n${apart.slice(0, 40).join('\n')}` : 'the same set in both tabs, to the last moment', '| errors:', errors, '| after it:', JSON.stringify(ended));
await Promise.all([mine.p.close(), plain.p.close()]); site.close(); process.exit(apart.length || errors !== '[]' ? 1 : 0);
