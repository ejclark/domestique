/** One lane of run.mjs: plays or shrinks what it is handed, one at a time, and sends back what broke. */
import { play } from './sim.mjs';
import { shrink } from './shrink.mjs';
import { setPlant } from './page.mjs';
import { PLANTS } from './plants.mjs';

process.on('disconnect', () => process.exit()); // the run was stopped: nobody left to play for
process.on('message', async ({ do: what, job, name, plant }) => {
  try {
    setPlant(plant ? PLANTS[plant] ?? (() => { throw new Error(`no plant "${plant}": ${Object.keys(PLANTS).join(', ')}`); })() : null);
    process.send(what === 'play' ? await play(job) : { short: await shrink(job, name) });
  } catch (e) {
    process.send({ error: `seed ${job.seed}: ${e?.stack ?? e}` });
  }
});
