#!/usr/bin/env node
/**
 * His way onto the bench in the running workout: the first lift, before anything counts, and the rest before it when another lift comes first. A picture at each part
 * of it, and proof that "ready" begins the set while he is still sitting down. Made-up lifter, made-up time.
 *   node tools/lifter3d/way-in-app.mjs --out <dir> [--on full,laptop,tv]
 *     full: a phone with the site installed, full screen with no address bar
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { PIXEL_6 } from '../e2e/devices.mjs';
import { open } from './film.mjs';
import { worldSource } from '../rehearse/world.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = arg('out', 'way-in-app'), SIZE = { full: [412, 888], laptop: [1512, 860], tv: [1920, 1080] }, on = arg('on', 'full,laptop,tv').split(',');
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const installed = async (send) => {
  await send('Emulation.setDeviceMetricsOverride', { ...PIXEL_6.metrics, width: SIZE.full[0], height: SIZE.full[1], deviceScaleFactor: 2 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setUserAgentOverride', { userAgent: PIXEL_6.userAgent, platform: PIXEL_6.platform });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'standalone' }] });
};
mkdirSync(out, { recursive: true });
const site = await serve(), lines = [], wrong = [], wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** One workout. first: the lifts it has, in order. */
async function workout(device, first, name, todo) {
  const [w, h] = SIZE[device], p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, w, h, { first: device === 'full' ? installed : null, before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
  const three = (f) => p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(${f}))`).then(JSON.parse), say = (t) => p.run(`rehearsal.ear.say(${JSON.stringify(t)})`), run = (ms) => p.run(`rehearsal.run(${ms})`);
  const at = () => p.run(`import('/src/strength/in3d.js').then((m) => { const l = document.getElementById('live'), n = m.state().now; return JSON.stringify({ screen: l.dataset.screen, count: l.dataset.count, ex: n?.ex ?? null, on: n?.round?.on ?? null, step: n?.round?.step ?? null }); })`).then(JSON.parse);
  const shot = async (what) => {
    await p.run('rehearsal.held = true; window.noDrawing = false'); await wait(250); await three('(m.again(), null)'); const now = await at();
    writeFileSync(join(out, `${device}-${name}-${what}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    await p.run('rehearsal.held = false; window.noDrawing = true'); lines.push(`${device} ${name} ${what}: ${JSON.stringify(now)}`); console.log(lines.at(-1)); return now;
  };
  const expect = (ok, what) => { if (!ok) { wrong.push(`${device} ${name}: ${what}`); console.error(wrong.at(-1)); } };
  try {
    for (let i = 0; i < 480 && !(await three('m.state()')).ready; i++) { const { why } = await three('m.state()'); if (why) throw new Error(why); await wait(250); }
    await p.run(`Promise.all(['program', 'library'].map((f) => import('/src/strength/' + f + '.js'))).then(([{ DAYS }, { EXERCISES }]) => {
      DAYS.easy.items.splice(0, 99, ...${JSON.stringify(first)}.map((ex) => ({ ex, sets: 2, low: 8, high: 8, reps: 8, weight: EXERCISES[ex].load === 'body' ? 0 : 10, guess: true, light: true })));
      window.dispatchEvent(new Event('domestique:came')); })`);
    for (let i = 0; i < 480 && !(await three(`${JSON.stringify(first)}.every(m.has)`)); i++) await wait(250);
    await p.run(`window.noDrawing = true; document.getElementById('start').click()`); for (let i = 0; i < 20 && (await at()).ex !== first[0]; i++) { await run(2500); if ((await at()).ex !== first[0]) await say('no'); await run(1200); } // nothing hurts, until it is heard
    await todo({ run, say, at, shot, expect, p });
    const errors = JSON.parse(await p.run('JSON.stringify(rehearsal.errors)')); expect(!errors.length, `errors ${JSON.stringify(errors)}`);
  } catch (e) { expect(false, String(e?.message ?? e)); } finally { await p.close(); }
}
/** What the first lift shows, second by second. */
const trace = async (o) => { let was = ''; for (let i = 0; i < 70; i++) { const v = await o.p.run(`import('/src/strength/in3d.js').then((m) => { const l = document.getElementById('live').dataset, r = m.state().now?.round; return JSON.stringify([l.screen, l.lesson, l.beside, l.idle, l.held, m.state().now?.ex, r ? [r.on === undefined ? null : +r.on.toFixed(1), r.step, r.cam] : m.state().now?.look ? 'tour' : null, document.getElementById('steps').textContent.slice(0, 40), document.getElementById('demo-fig').childElementCount, (window.rehearsal.says ?? []).at(-1)?.text?.slice(0, 40)]); })`); if (v !== was) lines.push(`trace ${i} ${v}`); was = v; await o.run(1000); } await o.shot('trace-end'); };
/** On until he is that many seconds into his way, or it is clear that he won't be. */
const until = async ({ run, at }, ok, most = 200, by = 200) => { for (let i = 0; i < most; i++) { const v = await at(); if (ok(v)) return v; await run(by); } return null; };
/** "Ready" until it is heard: said while the coach talks, it is lost, as on a phone. */
const saysUntil = async (o) => { for (let i = 0; i < 8 && (await o.at()).screen !== 'set'; i++) { await o.say('ready'); await o.run(3000); lines.push(`"ready" said ${i + 1} times`); } };
/** How long it takes until that is so, seconds of the workout's own clock, or null: not within 40. */
const seconds = async (o, ok) => { for (let i = 0; i <= 200; i++) { if (ok(await o.at())) return i / 5; await o.run(200); } await o.shot('stuck'); return null; };
const MOMENTS = [['sits', 2.3], ['thighs', 4], ['kicks', 5.8], ['lies', 7.3], ['presses', 10.6]];

/** The bench first: the screen that waits for "ready". */
const opens = async (o) => {
  for (const [what, sec] of MOMENTS) { const v = await until(o, (x) => x.on !== null && x.on >= sec, 120); o.expect(v, `never ${what}`); if (!v) return; await o.shot(what); }
  const lit = await until(o, (x) => x.on === null && x.step === 0, 60); o.expect(lit, 'the first step never lit after it'); await o.shot('first-step');
};
/** "Ready", said while he is still sitting. */
const ready = async (o) => {
  const v = await until(o, (x) => x.on !== null && x.on >= 4.6, 120); o.expect(v, 'never on his way'); await saysUntil(o); const took = await seconds(o, (x) => x.screen === 'set'); lines.push(`"ready" to the set, the first lift: ${took} s`); o.expect(took !== null, '"ready" did not begin the set'); if (took === null) return;
  await o.run(1200); const now = await o.shot('ready-said'); o.expect(now.on === null, 'still sitting in the set');
};
/** Another lift first, so the bench comes in a rest: it is over when the rest is. */
const rests = async (o) => {
  for (let i = 0; i < 600; i++) {
    const v = await o.at(); if (v.ex === 'db-bench' && v.screen === 'rest' && v.on !== null && v.on > 3.5) { await o.shot('in-a-rest'); await o.say('ready'); await o.run(6000); await o.say('ready'); const took = await seconds(o, (x) => x.screen === 'set'); o.expect(took !== null, '"ready" in the rest did not begin the set'); lines.push(`"ready" to the set, in a rest, said twice as the coach asks before a new lift: ${took} s after the second`); await o.run(1200); await o.shot('rest-ready-said'); return; }
    if (v.screen === 'ready' || (v.screen === 'rest' && v.ex !== 'db-bench')) { await o.say('ready'); await o.run(1500); } else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await o.say('done'); await o.run(1500); } else await o.run(700);
  }
  o.expect(false, 'never seen in a rest');
};
const jobs = on.flatMap((d) => [...(process.argv.includes('--trace') ? [() => workout(d, ['db-bench', 'row'], 'trace', trace)] : []), () => workout(d, ['db-bench', 'row'], 'first', opens), ...(d === 'tv' ? [] : [() => workout(d, ['db-bench', 'row'], 'ready', ready), () => workout(d, ['bodyweight-squat', 'db-bench'], 'second', rests)])]);
const next = async () => { while (jobs.length) await jobs.shift()(); };
await Promise.all([next(), next(), next(), next()]);
writeFileSync(join(out, 'said.txt'), [...lines, ...(wrong.length ? wrong.map((x) => `WRONG ${x}`) : ['all as it should be'])].join('\n')); site.close?.(); process.exit(wrong.length ? 1 : 0);
