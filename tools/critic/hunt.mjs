#!/usr/bin/env node
/**
 * Which faults do the free checks stop by themselves? Each fault of a list goes into a checkout of its own and the checks a release waits for run on it:
 *
 *   node tools/critic/hunt.mjs --faults <list.json> --do unit|e2e|ride|walk [--ids H01,H02] [--together] [--only "<a scenario>"] [--part 1/3] [--errands] [--version <commit>] [--out <dir>]
 *
 * A fault: {id, page, kind, what, edits: [{file, from, to}]}; from null: at the end of the file. --together puts all of them into one checkout: what passes there passes for
 * each, and only what fails is run again one by one. "none" among the ids is the page as it stands, --version another commit's page (asked by today's walk and questions). e2e, ride and walk need a browser: node tools/look/ask.mjs run tools/critic/hunt.mjs ...
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Put faults into a checkout. @param {string} root @param {object[]} faults */
export function plant(root, faults) {
  for (const f of faults) for (const { file, from, to } of f.edits) {
    const was = readFileSync(join(root, file), 'utf8');
    if (from !== null && was.split(from).length !== 2) throw new Error(`${f.id}: its text is not in ${file} once`);
    writeFileSync(join(root, file), from === null ? was + to : was.replace(from, () => to));
  }
}

/** A checkout of its own. The history goes along: some tests ask git. */
function copy(faults, ref) {
  const root = join(mkdtempSync(join(tmpdir(), 'hunt-')), 'app');
  cpSync(ROOT, root, { recursive: true, filter: (f) => !/node_modules/.test(f) });
  if (ref) for (const args of [['fetch', '-q', '--depth', '1', 'origin', ref], ['checkout', '-qf', 'FETCH_HEAD']]) { const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' }); if (r.status) throw new Error(`git ${args[0]} ${ref}: ${r.stderr}`); }
  plant(root, faults);
  return root;
}

const run = (root, args, ms) => {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: ms, maxBuffer: 128e6, env: { ...process.env, CI: '', CRITIC_GATE: '' } });
  return { code: r.status ?? 124, said: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};

/** What each kind of check says is broken, by name. */
const DO = {
  unit: (root, { files }) => {
    const r = run(root, ['--test', `--test-concurrency=${cpus().length}`, '--test-reporter=tap', ...files], 900000);
    return [...r.said.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]).filter((n) => !/ # TODO/.test(n));
  },
  e2e: (root, { only, part }) => {
    const r = run(root, ['tools/e2e/run.mjs', '--require', ...(only ? ['--only', only] : []), ...(part ? ['--part', part] : [])], 900000);
    const bad = [...r.said.matchAll(/^FAIL {2}(.*?) {2}\d+ ms {2}(.*)$/gm)].map((m) => `${m[1]} :: ${m[2].slice(0, 300)}`);
    return bad.length || r.code === 0 ? bad : [`the run itself ended with ${r.code}: ${r.said.slice(-300)}`];
  },
  ride: (root) => {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/screens-today.test.js'], { cwd: root, encoding: 'utf8', timeout: 300000, env: { ...process.env, SCREENS: '1' }, maxBuffer: 64e6 });
    return [...r.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]);
  },
};

/** A walk, without its pictures: a look brings home a few MB. */
async function walked(root, page, out, errands = false) {
  const { walk } = await import('./walk.mjs');
  const { load } = await import('./gate.mjs');
  const s = load(ROOT).screens[page];
  for (let n = 0; ; n += 1) {
    try { await walk({ root, out, as: s.walk, size: s.size, onLaptop: Boolean(s.laptop), asked: true, ...(errands && { errands, size: undefined, onLaptop: false }) }); break; } catch (e) { if (n) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'broke.txt'), e.message); return [{ q: 'walk', s: 0, state: '', what: `the walk itself broke: ${e.message}` }]; } }
  }
  for (const f of readdirSync(out)) if (f.endsWith('.png')) rmSync(join(out, f));
  const { ask } = await import('./questions.mjs');
  return ask(out);
}

async function main(a) {
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const list = JSON.parse(readFileSync(resolve(opt('--faults')), 'utf8'));
  const what = opt('--do'), out = opt('--out', mkdtempSync(join(tmpdir(), 'hunted-')));
  const ids = opt('--ids')?.split(',') ?? list.map((f) => f.id);
  const of = (id) => (id === 'none' ? [] : list.filter((f) => f.id === id));
  const jobs = a.includes('--together') ? [{ id: ids.join('+'), faults: ids.flatMap(of) }] : ids.map((id) => ({ id, faults: of(id), page: of(id)[0]?.page }));
  mkdirSync(out, { recursive: true });
  const told = {}, errands = a.includes('--errands');
  for (const j of jobs) {
    const root = copy(j.faults, opt('--version'));
    if (what === 'walk') { told[j.id] = []; for (const page of errands ? ['strength.html'] : j.page ? [j.page] : ['strength.html', 'ride.html']) told[j.id].push(...(await walked(root, page, join(out, j.page ? j.id : `${j.id}-${page.replace('.html', '')}`), errands)).map((b) => `${b.q}: ${b.what}`)); }
    else told[j.id] = [...new Set(DO[what](root, { files: opt('--files')?.split(',') ?? ['test/*.test.js', 'test/*/*.test.js', 'test/*/*/*.test.js'], only: opt('--only'), part: opt('--part') }))];
    rmSync(root, { recursive: true, force: true });
    if (told[j.id]) console.log(`${j.id}: ${told[j.id].length ? told[j.id].join('\n    ') : 'nothing stops it'}`);
  }
  writeFileSync(join(out, `${what}.json`), JSON.stringify(told, null, 1));
}

if (process.argv[1] && existsSync(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
