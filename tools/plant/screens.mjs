#!/usr/bin/env node
/**
 * Plant one fault at a time into good screens. No model. The pictures get numbers that say nothing; the answers go into a
 * file of their own, for the scorer only.
 *
 *   node tools/plant/screens.mjs --bases <folder,folder> --out <folder> --key <file.json> [--seed 1] [--each 3] [--clean 40] [--double 20] [--only id,id] [--set tonight]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { dark, laptop, SIZE } from './bases.mjs';
import { dice, heldBack, shuffle } from './dice.mjs';
import { frame, MOVES } from './draw.mjs';
import { missing, NEEDS } from './check-screen.mjs';
import { body } from './check-body.mjs';

const args = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const out = resolve(opt('--out'));
const seed = opt('--seed', '1');
const each = Number(opt('--each', 3));
const cleans = Number(opt('--clean', 40));
const doubles = Number(opt('--double', 20));
const only = opt('--only')?.split(',');
const { SCREEN } = await import(opt('--set') === 'tonight' ? './faults-tonight.mjs' : './faults-screen.mjs');
mkdirSync(out, { recursive: true });

const plain = (name) => (name ?? '').replace(/ \(.*\)$/, '');
const idOf = Object.fromEntries(Object.values(MOVES).map((m) => [plain(m.name), m.id]));
/** Every distinct moment, with the lift it shows. */
const already = new Set();
const bases = opt('--bases').split(',')
  .flatMap((dir) => JSON.parse(readFileSync(join(dir, 'bases.json'), 'utf8')).map((b, i, all) => ({ ...b, before: all.slice(0, i).findLast((x) => x.screen === 'set') })).map((b) => ({ ...b, dir, day: basename(dir), liftId: idOf[plain(b.lift)] })))
  .filter((b) => {
    const k = [b.screen, b.count, b.lift, b.next?.split(',')[0], b.label?.slice(0, 9), b.id === '01' ? b.day : ''].join('|');
    if (args.includes('--no-stills') && /id="live"[^>]*data-stills="true"/.test(readFileSync(join(b.dir, `${b.id}.html`), 'utf8'))) return false;
    return !already.has(k) && already.add(k);
  });
const back = heldBack(SCREEN);
const r = dice(`screens-${seed}`);
const jobs = [];
const fits = (f) => bases.filter((b) => (b.liftId || !f.draw || b.screen !== 'set') && f.where(b));
for (const f of SCREEN) {
  if (only && !only.includes(f.id)) continue;
  for (const b of shuffle(fits(f), r).slice(0, each)) jobs.push({ base: b, faults: [f] });
}
if (!only) {
  const strong = SCREEN.filter((f) => !f.draw);
  for (let n = 0, tries = 0; n < doubles && tries < 500; tries++) { // two at once: does one hide the other?
    const b = bases[Math.floor(r() * bases.length)];
    const can = shuffle(strong.filter((f) => f.where(b)), r);
    const parts = (f) => f.js.match(/[#.][a-z-]{3,}/g) ?? [];
    const other = can.find((f) => !parts(f).some((x) => parts(can[0]).includes(x)) && f.kind !== can[0].kind && back.has(f.id) === back.has(can[0].id));
    if (other) { jobs.push({ base: b, faults: [can[0], other] }); n++; }
  }
  for (const b of shuffle(bases.filter((x) => ['set', 'rest', 'ready'].includes(x.screen) || (opt('--set') && x.id === '01')), r).slice(0, cleans)) jobs.push({ base: b, faults: [] });
}

const site = await laptop();
const browser = await launch(findChrome());
const cdp = await Cdp.open(browser.ws);
const kept = [];
const hash = (buf) => createHash('sha256').update(buf).digest('hex');
const cleanOf = new Map();
const HELP = `const shown = (e) => e.checkVisibility({ checkVisibilityCSS: true }) && e.getClientRects().length > 0;
const $$ = (s) => [...document.querySelectorAll(s)].filter(shown); const $ = (s) => $$(s)[0] ?? null;`;

async function worker(queue) {
  const p = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, ...SIZE, deviceScaleFactor: 1 } });
  await dark(p);
  await p.go(`${site.url}strength.css`);
  const show = async (b) => {
    const { frameTree } = await p.send('Page.getFrameTree');
    const html = readFileSync(join(b.dir, `${b.id}.html`), 'utf8').replace(/<head([^>]*)>/, `<head$1><base href="${site.url}"><style>*,*::before,*::after{transition:none!important;animation:none!important}.st-rep path{fill:none}</style>`);
    await p.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    await p.evaluate(`Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.sheet || new Promise((ok) => { l.onload = l.onerror = ok; }))).then(() => document.fonts.ready).then(() => new Promise((ok) => setTimeout(ok, 60))).then(() => 1)`);
  };
  const shot = async () => Buffer.from((await p.shot({ format: 'png' })).data, 'base64');
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { base: b, faults } = job;
    const name = `${b.day}-${b.id}`;
    await show(b);
    if (!cleanOf.has(name)) cleanOf.set(name, hash(await shot()));
    let ok = true;
    const drawn = [];
    const x = dice(`${seed}-${name}-${faults.map((f) => f.id)}`);
    for (const f of faults) {
      const want = f.draw?.(b, x);
      const made = want ? [want].flat().map((w) => ({ lift: w.lift, f: frame(w) })) : [];
      const figs = made.map((m) => m.f.svg);
      drawn.push(...made.flatMap((m) => body(m.lift, m.f)));
      const rolls = Array.from({ length: 6 }, () => x());
      ok &&= await p.evaluate(`(() => { ${HELP} const rolls = ${JSON.stringify(rolls)}; const r = () => rolls.shift() ?? 0.5; const figs = ${JSON.stringify(figs)}; const fig = figs[0]; ${f.js} })()`)
        .then(Boolean, (e) => { console.error(f.id, name, e.message); return false; });
    }
    const buf = await shot();
    if (ok && faults.length && hash(buf) === cleanOf.get(name)) { ok = false; console.error(`${faults.map((f) => f.id)} on ${name}: nothing to see`); }
    const code = ok ? [...missing(await p.evaluate(NEEDS)), ...drawn] : [];
    if (ok) kept.push({ job, buf, name, code });
  }
}
try {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: 4 }, () => worker(queue)));
} finally {
  await browser.stop();
  site.close();
}

const label = (m) => m.name + m.job.faults.map((f) => f.id);
kept.sort((m, n) => (label(m) < label(n) ? -1 : 1));
const momentOf = (b) => {
  if (b.screen === 'set') return { follow: 'in the middle of a set', finished: 'just finished a set' }[b.count] ?? 'about to begin a set';
  return b.screen === 'rest' ? `resting between sets${opt('--set') && b.before ? `. The set before it was ${b.before.lift}, ${b.before.target.replace(/^\d+ \/ /, '')}` : ''}` : b.id === '01' ? 'about to start today\'s workout' : 'before the first set';
};
const rows = shuffle(kept, dice(`names-${seed}`)).map(({ job: { base: b, faults }, buf, name, code }, i) => {
  const id = `s${seed}-${String(i + 1).padStart(3, '0')}`;
  writeFileSync(join(out, `${id}.png`), buf);
  return { id, base: name, screen: b.screen, moment: momentOf(b), held: faults.some((f) => back.has(f.id)), faults: faults.map((f) => ({ id: f.id, kind: f.kind, hurts: f.hurts, subtle: Boolean(f.subtle), what: f.what })), code };
});
writeFileSync(resolve(opt('--key')), `${JSON.stringify(rows, null, 1)}\n`);

const known = new Set(rows.filter((x) => !x.faults.length).flatMap((x) => x.code.map((c) => c.why)));
const extra = (x) => x.code.filter((c) => !known.has(c.why));
const types = {};
for (const x of rows) for (const f of x.faults) (types[f.kind] ??= new Set()).add(f.id);
const n = (test) => rows.filter(test).length;
console.log(`${rows.length} screens: ${n((x) => !x.faults.length)} clean, ${n((x) => x.faults.length === 2)} double, ${n((x) => x.held)} held back. Types: ${Object.entries(types).map(([k, v]) => `${k} ${v.size}`).join(', ')}`);
for (const h of [false, true]) {
  const l = rows.filter((x) => x.faults.length === 1 && x.held === h);
  console.log(`Plain code, ${h ? 'held back' : 'not held back'}: ${l.filter((x) => extra(x).length).length} of ${l.length}${h && !args.includes('--open') ? '' : `; not seen: ${l.filter((x) => !extra(x).length).map((x) => `${x.faults[0].id} (${x.id})`).join(', ')}`}`);
}
console.log(`Said of the clean ones: ${[...known].join(' | ') || 'nothing'}`);
const made = new Set(rows.flatMap((x) => x.faults.map((f) => f.id)));
const never = SCREEN.filter((f) => !made.has(f.id) && (!only || only.includes(f.id))).map((f) => f.id);
if (never.length) console.log(`Never planted: ${never.join(', ')}`);
process.exit(0);
