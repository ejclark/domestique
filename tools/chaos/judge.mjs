#!/usr/bin/env node
/**
 * The strangest workouts that broke no rule, each as a folder's worth for a critic to judge: the picture, what was said
 * around that moment, what went wrong, and the line that plays it again. A script can tell that it is odd, not whether it is bad.
 *
 *   node tools/chaos/judge.mjs <run.json> <folder> [how many, 12]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const me = fileURLToPath(import.meta.url);
if (!process.execArgv.includes('--experimental-vm-modules')) process.exit(spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', me, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
const { Sim } = await import('./sim.mjs');
(await import('./page.mjs')).setExact(true);
const { sayFault } = await import('./faults.mjs');
const { photograph, toHtml } = await import('./picture.mjs');

/** One workout played again, with the screen as it stood `ms` in, and every line within 45 s of it. */
export async function moment({ seed, plan, faults }, ms) {
  const sim = new Sim({ seed, plan, faults });
  const said = [];
  const lines = (who, text) => said.push({ at: sim.world.t, who, text });
  const say = sim.lifter.say.bind(sim.lifter);
  sim.lifter.say = (...a) => { const r = say(...a); lines('he says', r.heard); return r; };
  const press = sim.lifter.press.bind(sim.lifter);
  sim.lifter.press = (...a) => { const r = press(...a); if (r) lines('he presses', a[1] ?? a[0]); return r; };
  const go = sim.lifter.moment.bind(sim.lifter);
  sim.lifter.moment = (s, t) => { go(s, t); lines('screen', [s.label, s.exercise, s.target, s.next, s.wait].filter(Boolean).join(' | ')); };
  sim.trace = (l) => /^!!/.test(l) && lines('goes wrong', l.replace(/^!! \w+: /, ''));
  let html = null;
  const tick = sim.watch.tick.bind(sim.watch);
  sim.watch.tick = () => { tick(); if (!html && sim.world.t >= ms && sim.tab && !sim.tab.closed) { sim.tab.paint(); html = toHtml(sim.tab.document.body); } };
  const hook = sim.world.saysHook;
  sim.world.saysHook = (row) => { lines('it says', row.text); hook(row); };
  await sim.run();
  const near = said.filter((x) => Math.abs(x.at - ms) <= 45000);
  return { html, lines: near.map((x) => `${sim.watch.mins(x.at).padStart(6)}  ${x.who.padEnd(11)} ${x.text}`) };
}

if (process.argv[1] === me) {
  const [file, dir, many = '12'] = process.argv.slice(2);
  const { odd } = JSON.parse(readFileSync(file, 'utf8'));
  const kinds = Object.keys(odd);
  const picked = [];
  const used = new Set();
  for (let k = 0; picked.length < Number(many) && k < 10; k++) for (const kind of kinds) { // a few of each kind, strangest first, no two alike
    const x = odd[kind][k];
    if (!x || used.has(x.seed) || picked.some((p) => p.kind === kind && p.x.what === x.what) || picked.length >= Number(many)) continue;
    used.add(x.seed);
    picked.push({ kind, x });
  }
  mkdirSync(dir, { recursive: true });
  const shots = [];
  const cases = [];
  for (const [i, { kind, x }] of picked.entries()) {
    const id = `odd-${String(i + 1).padStart(2, '0')}`;
    const m = await moment(x, x.t + 1500);
    shots.push({ html: m.html, to: `${dir}/${id}.png` });
    cases.push({ id, kind, how: x.n, at: x.at, picture: `${id}.png`, wrong: x.faults.map(sayFault), lines: m.lines, again: { seed: x.seed, plan: x.plan, faults: x.faults } });
    writeFileSync(`${dir}/${id}.txt`, `${kind} (${Math.round(x.n * 10) / 10}), at ${x.at}\nGoes wrong in this workout:\n${x.faults.map((f) => `  ${sayFault(f)}`).join('\n')}\n\nWithin 45 s of the picture:\n${m.lines.join('\n')}\n`);
  }
  writeFileSync(`${dir}/cases.json`, `${JSON.stringify(cases, null, 1)}\n`);
  console.log(`${cases.length} cases in ${dir}${(await photograph(shots)) ? ', with pictures' : ', no Chrome here for the pictures'}`);
}
