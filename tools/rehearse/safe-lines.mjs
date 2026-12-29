#!/usr/bin/env node
/**
 * Before the first heavy press on the back: do the two safety lines stand there from the first second of the rest until the set, in one place, clear of the lifter, the clock,
 * the steps and the buttons? Four workouts: the bench alone, a squat before it, a warm-up of its own before it, and a curl with a loaded bar. Made-up lifter, made-up time.
 *   node tools/rehearse/safe-lines.mjs --out <dir> [--on full,laptop,tv]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { PIXEL_6 } from '../e2e/devices.mjs';
import { open } from '../lifter3d/film.mjs';
import { worldSource } from './world.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = arg('out', 'safe-lines'), SIZE = { full: [412, 888], laptop: [1512, 860], tv: [1920, 1080] }, on = arg('on', 'full,laptop,tv').split(',');
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
const installed = async (send) => {
  await send('Emulation.setDeviceMetricsOverride', { ...PIXEL_6.metrics, width: SIZE.full[0], height: SIZE.full[1], deviceScaleFactor: 2 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setUserAgentOverride', { userAgent: PIXEL_6.userAgent, platform: PIXEL_6.platform });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'standalone' }] });
};
mkdirSync(out, { recursive: true });
const site = await serve(), lines = [], wrong = [], wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Where everything that can be read stands, and what lies over the lines. */
const LOOK = `(() => { const l = document.getElementById('live'), safe = document.getElementById('safe'), seen = (n) => { const r = n.getBoundingClientRect(), c = getComputedStyle(n); return !n.closest('[hidden]') && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0 && r.width > 2 && r.height > 2; };
  const parts = [...safe.querySelectorAll('b, span > span')].filter(seen).map((n) => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); }), box = parts.length ? [Math.min(...parts.map((r) => r.left)), Math.min(...parts.map((r) => r.top)), Math.max(...parts.map((r) => r.right)), Math.max(...parts.map((r) => r.bottom))].map(Math.round) : null;
  const texts = (n) => [...n.querySelectorAll('*')].filter((m) => !safe.contains(m) && [...m.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim()) && !m.closest('.st-off, .st-grip') && seen(m));
  const over = box ? texts(document.body).filter((m) => { const g = document.createRange(); g.selectNodeContents(m); const r = g.getBoundingClientRect(); return r.width > 2 && getComputedStyle(m).clipPath === 'none' && r.left < box[2] && r.right > box[0] && r.top < box[3] && r.bottom > box[1]; }).map((m) => m.textContent.trim().slice(0, 30)) : [];
  return JSON.stringify({ rows: parts.length / 2, tall: box ? Math.round((box[3] - box[1]) / (parts.length / 2)) : 0, screen: l.dataset.screen, held: l.dataset.held, busy: l.dataset.busy, count: l.dataset.count, name: document.getElementById('next').textContent.slice(0, 40), safe: seen(safe) || box ? safe.innerText.replace(/\\s+/g, ' ') : '', shown: !safe.hidden, box, px: box ? parseFloat(getComputedStyle(safe).fontSize) * (safe.getBoundingClientRect().width / (safe.offsetWidth || 1)) : 0, over, page: [innerWidth, innerHeight, document.documentElement.scrollHeight] }); })()`;

async function workout(device, name, items) {
  const [w, h] = SIZE[device], p = await open(`${site.url}strength.html?day=easy&lifter=3d-any`, w, h, { first: device === 'full' ? installed : null, before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
  const three = (f) => p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(${f}))`).then(JSON.parse), say = (t) => p.run(`rehearsal.ear.say(${JSON.stringify(t)})`), run = (ms) => p.run(`rehearsal.run(${ms})`), at = () => p.run(LOOK).then(JSON.parse);
  const expect = (ok, what) => { if (!ok) { wrong.push(`${device} ${name}: ${what}`); console.error(wrong.at(-1)); } };
  const shot = async (what) => {
    await p.run('rehearsal.held = true; window.noDrawing = false'); await wait(250); await three('(m.again(), null)'); const now = await at();
    writeFileSync(join(out, `${device}-${name}-${what}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    await p.run('rehearsal.held = false; window.noDrawing = true'); lines.push(`${device} ${name} ${what}: ${JSON.stringify(now)}`); console.log(lines.at(-1)); if (now.box) expect(now.tall < now.px * 1.6, `${what}: a row breaks onto a second line`); expect(!now.over.length, `${what}: over it ${now.over.join(', ')}`); expect(now.page[2] <= now.page[1] + 1, `${what}: the page scrolls`); return now;
  };
  try {
    for (let i = 0; i < 480 && !(await three('m.state()')).ready; i++) await wait(250);
    await p.run(`Promise.all(['program', 'library'].map((f) => import('/src/strength/' + f + '.js'))).then(([{ DAYS }, { EXERCISES }]) => {
      DAYS.easy.items.splice(0, 99, ...${JSON.stringify(items)}.map((it) => ({ sets: 2, low: 8, high: 8, reps: 8, weight: EXERCISES[it.ex].load === 'body' ? 0 : 20, guess: true, light: true, ...it })));
      window.dispatchEvent(new Event('domestique:came')); })`);
    for (let i = 0; i < 480 && !(await three(`${JSON.stringify(items.map((x) => x.ex))}.every(m.has)`)); i++) await wait(250);
    await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
    const seen = {}, places = new Set();
    for (let i = 0; i < 500; i++) {
      const v = await at();
      if (v.box) places.add(v.box.join());
      if (v.shown && !seen.first) { seen.first = await shot('first-second'); seen.at = i; }
      if (v.shown && v.box && seen.first && !seen.clear && i > seen.at + 3) seen.clear = await shot('a-moment-later');
      if (v.shown && v.box && v.held === 'true' && !seen.held) seen.held = await shot('waits-for-ready');
      if (seen.first && v.screen === 'set') { await run(1200); const s = await shot('in-the-set'); expect(!s.shown, 'still there in the set'); break; }
      if (waits(v) || (seen.held && seen.clear) || (v.screen === 'ready' && seen.clear)) { await say(v.screen === 'ready' && !seen.first && !v.shown ? 'no' : 'ready'); await run(1500); if (v.screen === 'ready' && !v.shown) { await say('ready'); await run(1500); } }
      else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await say('done'); await run(1500); } else await run(900);
    }
    expect(seen.first && seen.clear, 'never seen'); expect(places.size <= 1, `it moved: ${[...places].join(' | ')}`);
    const errors = JSON.parse(await p.run('JSON.stringify(rehearsal.errors)')); expect(!errors.length, `errors ${JSON.stringify(errors)}`);
  } catch (e) { expect(false, String(e?.message ?? e)); } finally { await p.close(); }
}
/** Nothing of the bench's first set is up yet, and the page waits for a word. */
function waits(v) { return !v.shown && (v.screen === 'ready' || v.screen === 'rest'); }

const bench = { ex: 'db-bench' }, KINDS = { alone: [bench, { ex: 'row' }], after: [{ ex: 'bodyweight-squat' }, bench], warmed: [{ ...bench, warm: 8 }, { ex: 'row' }], bar: [{ ex: 'bodyweight-squat' }, { ex: 'ez-curl', weight: 40 }] };
const jobs = on.flatMap((d) => Object.entries(KINDS).map(([name, items]) => () => workout(d, name, items)));
const next = async () => { while (jobs.length) await jobs.shift()(); };
await Promise.all([next(), next(), next(), next()]);
writeFileSync(join(out, 'said.txt'), [...lines, ...(wrong.length ? wrong.map((x) => `WRONG ${x}`) : ['all as it should be'])].join('\n')); site.close?.(); process.exit(wrong.length ? 1 : 0);
