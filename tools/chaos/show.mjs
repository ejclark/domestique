/** One workout, line by line: what he does, what it says, what is on the screen, what goes wrong and which rule breaks. Started by run.mjs --show. */
import { Sim } from './sim.mjs';
import { sayFault } from './faults.mjs';
import { setPlant } from './page.mjs';
import { PLANTS } from './plants.mjs';

/** @param {{seed: number|string, plan?: object, faults?: object[]}} job @param {(line: string) => void} print @returns {Promise<object>} */
export async function show(job, print) {
  const sim = new Sim({ ...job, trace: (l) => print(`       ${l}`) });
  const at = () => sim.watch.mins().padStart(6);
  const { lifter, world } = sim;
  const wrap = (o, k, line) => { const f = o[k].bind(o); o[k] = (...a) => { const r = f(...a); print(`${at()} ${line(r, ...a)}`); return r; }; };
  wrap(lifter, 'say', (r) => `HE SAYS   ${r.heard}${r.heard === r.what ? '' : `   (said "${r.what}")`}`);
  wrap(lifter, 'press', (r, id) => `HE TAPS   ${id}${r ? '' : ' (not on the screen)'}`);
  wrap(lifter, 'leave', (r, s) => `HE LEAVES for ${s} s`);
  wrap(lifter, 'stopLift', () => { const s = lifter.sets.at(-1); return s ? `WEIGHTS DOWN  ${s.reps} of ${s.asked} reps at ${s.weight}` : 'WEIGHTS DOWN'; });
  wrap(lifter, 'moment', (r, s) => `SCREEN ${lifter.m.name}: ${[s.label, s.exercise, s.target, s.next, s.wait, s.progress, s.left].filter(Boolean).join(' | ')}`);
  const hook = world.saysHook;
  world.saysHook = (row) => { print(`${at()} IT SAYS   ${row.text}`); hook(row); };
  print(`plan ${JSON.stringify(sim.plan)}`);
  for (const f of sim.faults) print(`  ${sayFault(f)}`);
  return sim.run();
}

const [, me, job, plant] = process.argv;
if (me?.endsWith('show.mjs')) {
  if (plant) setPlant(PLANTS[plant]);
  const r = await show(JSON.parse(job), (l) => console.log(l));
  console.log(`\n${r.minutes} min, ${r.sets} sets done. ${r.broke.length ? r.broke.map((b) => `\n${b.min} ${b.rule}:${b.key}\n   ${b.detail}`).join('') : 'No rule broke.'}`);
}
