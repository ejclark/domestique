#!/usr/bin/env node
/**
 * Chaos for the lifting coach: thousands of made-up workouts on the real page, each with something going wrong, held
 * against rules that must always hold (rules.mts). Plain scripts, no AI, no network, no browser, nobody's real lifts.
 *
 *   node tools/chaos/run.mts                          200 workouts, a new start each day; causes, worst first
 *   node tools/chaos/run.mts --minutes 20             as many as fit
 *   node tools/chaos/run.mts --n 50 --from 1          seeds 1 to 50, the same every time
 *   node tools/chaos/run.mts --only away,sleeps       only these faults; --clean: none at all
 *   node tools/chaos/run.mts --seed 17 --show         one workout, line by line; --case '<json>' for a cut-down one
 *   node tools/chaos/run.mts --plant <name>           with a fixed bug put back (plants.mts), to prove the rules fire
 *   node tools/chaos/run.mts --known                which breaks on file still break; --app <folder>: another copy of the app
 *   --json, --out <folder>                            for a machine; --gate: exit 1 on a cause not in known.json
 *
 * How it fits together: docs/chaos.md.
 */
import { fork, spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAULTS, sayFault } from './faults.mts';
import { RULES } from './rules.mts';

const FLAGS = ['--experimental-vm-modules', '--no-warnings'];
const WORKER = fileURLToPath(new URL('./worker.mts', import.meta.url));
const KNOWN = new URL('./known.json', import.meta.url);

type Args = Partial<Record<'app'|'case'|'seed'|'out'|'from'|'n'|'minutes'|'only'|'plant'|'shrink', string> & Record<'known'|'show'|'clean'|'no-shrink'|'json'|'gate', string|true>>;
export const readArgs = (argv: string[]): Args => Object.fromEntries(argv.map((a, i) => [a, argv[i + 1]]).filter(([a]) => a.startsWith('--')).map(([a, v]) => [a.slice(2), v && !v.startsWith('--') ? v : true])) as Args;

/**
 * Many workouts, side by side.
 * @param o played: gets the result before the failures are cut down
 * */
export async function chaos({ n = 200, minutes = 0, from = 1, only = null, clean = false, plant = null, seeds = null, cases = null, jobs = Math.max(1, availableParallelism()), shrinkEach = 3, loud = false, played = null }: {n?: number, minutes?: number, from?: number, only?: string[]|null, clean?: boolean, plant?: string|null, seeds?: (number|string)[]|null, jobs?: number, shrinkEach?: number, cases?: Loose[]|null, played?: (r: Loose) => void; loud?: boolean } = {}): Promise<{runs: number, broke: number, ms: number, simMin: number, sets: number, struck: Record<string, number>, causes: Loose[]}> {
  const t0 = Date.now();
  const list = cases ?? seeds?.map((seed) => ({ seed })) ?? null;
  let k = 0;
  const next = () => {
    if (list) return list[k] ? { ...list[k++] } : null;
    if (minutes ? Date.now() - t0 > minutes * 60000 : k >= n) return null;
    return { seed: from + k++ };
  };
  const out = { runs: 0, broke: 0, simMin: 0, sets: 0, struck: {}, odd: {} };
  const found = new Map(); // rule:key -> { n, first: [{seed, plan, faults, broke}] }
  const crew = [];
  const lane = () => new Promise<void>((ok, fail) => {
    let kid = null;
    let done = 0;
    const start = () => {
      kid = fork(WORKER, [], { execArgv: FLAGS, serialization: 'json' });
      crew.push(kid);
      done = 0;
      kid.on('message', (r) => {
        if (r.error) { kid.kill(); return fail(new Error(r.error)); }
        done += 1;
        out.runs += 1;
        if (loud && out.runs % 200 === 0) console.error(`${out.runs} workouts, ${out.broke} broke a rule, ${found.size} ways, ${Math.round((Date.now() - t0) / 1000)} s`);
        out.simMin += r.minutes;
        out.sets += r.sets;
        for (const f of r.faults) out.struck[f.kind] = (out.struck[f.kind] ?? 0) + 1;
        if (r.broke.length) out.broke += 1;
        if (!r.broke.some((b) => b.key !== 'checkin-empty')) for (const [k, v] of Object.entries<number[]>(r.odd)) { // strange, and no rule broke: the ten strangest of each kind, for the judges
          const best = (out.odd[k] ??= []);
          best.push({ ...v, seed: r.seed, plan: r.plan, faults: r.faults });
          best.sort((a, b) => b.n - a.n);
          best.length = Math.min(best.length, 10);
        }
        for (const b of r.broke) {
          const id = `${b.rule}:${b.key}`;
          const c = found.get(id) ?? { id, rule: b.rule, key: b.key, n: 0, first: [] };
          c.n += 1;
          if (c.first.length < 8) c.first.push({ seed: r.seed, plan: r.plan, faults: r.faults, broke: b });
          found.set(id, c);
        }
        give();
      });
    };
    const give = () => {
      const job = next();
      if (!job) { kid.kill(); return ok(); }
      if (done >= 150) { kid.kill(); start(); } // a room is never quite given back
      kid.send({ do: 'play', job: { ...job, ...(clean && { faults: [] }), only }, plant });
    };
    start();
    give();
  });
  await Promise.all(Array.from({ length: jobs }, lane));
  const causes = [...found.values()];
  played?.({ ...out, ms: Date.now() - t0, causes: causes.map((c) => ({ ...c })) }); // cutting them down takes as long again: what is known by now is worth keeping
  if (shrinkEach) {
    const todo = causes.flatMap((c) => { c.short = []; return c.first.slice().sort((a, b) => a.faults.length - b.faults.length).slice(0, shrinkEach).map((x) => ({ c, x })); });
    const bee = () => new Promise<void>((ok) => {
      const kid = fork(WORKER, [], { execArgv: FLAGS, serialization: 'json' });
      const give = () => { const j = todo.shift(); if (!j) { kid.kill(); return ok(); } kid.once('message', (r: { short?: object }) => { if (r.short) j.c.short.push(r.short); give(); }); kid.send({ do: 'shrink', job: j.x, name: j.c.id, plant }); };
      give();
    });
    await Promise.all(Array.from({ length: jobs }, bee));
  }
  for (const c of causes) {
    c.short?.sort((a, b) => a.faults.length - b.faults.length);
    c.hurts = RULES[c.rule].hurts;
    const best = c.short?.[0];
    c.likely = best ? (best.faults.length ? Math.min(...best.faults.map((f) => FAULTS[f.kind].likely)) - (best.faults.length - 1) * 0.5 : 4) : 1; // needs nothing to go wrong: every workout
    c.score = Math.round(c.hurts * Math.max(0.5, c.likely) * 10) / 10;
  }
  causes.sort((a, b) => b.score - a.score || b.n - a.n);
  return { ...out, ms: Date.now() - t0, causes };
}

/** Causes on file as open, so a gate fails only on a new one. */
export const known = (): Record<string, {what: string, row?: string, case?: Loose}> => JSON.parse(readFileSync(KNOWN, 'utf8')).open;

/** Is this cause on file? "*:two-tabs" stands for whatever rule that one breaks. @param id "rule:key" */
export const onFile = (id: string, open = known()) => open[id] ?? open[`*:${id.slice(id.indexOf(':') + 1)}`] ?? null;

/** Does each break on file still break? */
export async function recheck(): Promise<{id: string, what: string, still: boolean}[]> {
  const list = Object.entries(known()).filter(([, k]) => k.case);
  const out = [];
  const one = async () => { for (let j = list.shift(); j; j = list.shift()) { const r = await chaos({ cases: [j[1].case], jobs: 1, shrinkEach: 0 }); out.push({ id: j[0], what: j[1].what, still: r.causes.some((c) => c.id === j[0] || `*:${c.key}` === j[0]) }); } };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism()) }, one));
  return out.sort((a, b) => a.still - b.still || a.id.localeCompare(b.id));
}

/** A result as lines. */
export function words(r) {
  const L = [`${r.runs} workouts, ${r.sets} sets, ${Math.round(r.simMin / 60)} hours on the made-up clock, in ${Math.round(r.ms / 1000)} s. ${r.broke} broke a rule, ${r.causes.length} ways.`];
  for (const c of r.causes) {
    L.push('', `${c.id}  (${c.n} of ${r.runs}; hurts ${c.hurts}, likely ${c.likely}, score ${c.score})`, `  rule: ${RULES[c.rule].says}`);
    for (const s of c.short?.length ? c.short : c.first.slice(0, 1)) L.push(`  seed ${s.seed}, ${s.plan.day}${s.plan.superset ? ' superset' : ''}${s.plan.echo ? ' echo' : ''}, at ${s.broke.min}: ${s.faults.map(sayFault).join(' | ') || 'nothing went wrong'}`, `    ${s.broke.detail}`);
  }
  return L.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = readArgs(process.argv.slice(2));
  if (a.app) process.env.CHAOS_APP = resolve(a.app);
  if (a.known) {
    for (const k of await recheck()) console.log(`${k.still ? 'still ' : 'GONE  '} ${k.id}  ${k.what}`);
    process.exit(0);
  }
  if (a.show || a.case) {
    const r = spawnSync(process.execPath, [...FLAGS, fileURLToPath(new URL('./show.mts', import.meta.url)), JSON.stringify(a.case ? JSON.parse(a.case) : { seed: Number(a.seed) || a.seed, ...(a.clean && { faults: [] }) }), String(a.plant ?? '')], { stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }
  if (a.out) mkdirSync(a.out, { recursive: true }); // before the long part, so a bad place is found out now
  const from = Number(a.from ?? Math.floor(Date.now() / 86400000) * 100000);
  const r = await chaos({ n: Number(a.n ?? 200), minutes: Number(a.minutes ?? 0), from, only: a.only ? a.only.split(',') : null, clean: Boolean(a.clean), plant: a.plant ?? null, seeds: a.seed ? [Number(a.seed) || a.seed] : null, shrinkEach: a['no-shrink'] ? 0 : Number(a.shrink ?? 2), loud: true, played: a.out ? (x) => writeFileSync(`${a.out}/run-${from}.json`, JSON.stringify(x, null, 1)) : null });
  if (a.out) { writeFileSync(`${a.out}/run-${from}.json`, JSON.stringify(r, null, 1)); writeFileSync(`${a.out}/run-${from}.txt`, `${words(r)}\n`); }
  console.log(a.json ? JSON.stringify(r) : words(r));
  if (a.gate) {
    const open = known();
    const fresh = r.causes.filter((c) => !onFile(c.id, open));
    console.log(fresh.length ? `\nNEW: ${fresh.map((c) => c.id).join(', ')}` : '\nNothing new: every break is on file (known.json).');
    process.exitCode = fresh.length ? 1 : 0;
  }
}
