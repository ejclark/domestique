#!/usr/bin/env node
/** For one day: the walks that went red, in the gap and out of it.   node tools/look/ask.mts run tools/e2e/gap-walk.mts --camera --ref <commit> --from <branch> */
import { build } from './swap.mts';
import { inTheGap, leftEarlyScenario } from './left-early.mts';
import { pausedScenario } from './paused.mts';
import { e2e, serve } from './run.mts';

process.env.AS_RELEASED = '1';
const at = process.argv.indexOf('--root'), site = await serve(`${await build(at > 0 ? process.argv[at + 1] : new URL('../../', import.meta.url).pathname, 'aaaaaaa')}/`);
type Was = { results?: { ok: boolean, ms: number, why?: string }[] };
const say = (what: string, r: Was) => console.log(`${what}: ${r.results?.map((x) => `${x.ok ? 'pass' : 'FAIL'} ${x.ms} ms ${x.why ?? ''}`.slice(0, 260)).join(' / ')}`);
const walk = (url: string|undefined, one: object) => e2e({ url, scenarios: [one] }) as Promise<Was>;
for (let n = 0; n < 3; n += 1) {
  const run = async (p: Parameters<typeof leftEarlyScenario.run>[0], base: string) => {
    const was = await leftEarlyScenario.run(p, base).then(() => null, (e: Error) => e); // its site is gone now: no signal
    await p.evaluate(`window.booted = false; setTimeout(() => location.reload())`).catch(() => {});
    console.log('the same page again with no signal:', await p.waitFor('window.booted', 'it', 5000).then(() => 'opens', () => 'does not open')); if (was) throw was;
  };
  say('a page opened in the gap', await walk(site.url, { name: leftEarlyScenario.name, run }));
}
for (let n = 0; n < 2; n += 1) { const gap = await inTheGap(site.url); say('the pause walk, in the gap', await walk(gap.url, pausedScenario)); console.log('met:', gap.met()); gap.close(); }
say('the pause walk, as it is', await walk(site.url, pausedScenario));
site.close(); process.exit(0);
