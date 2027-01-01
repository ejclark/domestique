#!/usr/bin/env node
/**
 * Which faults do the free checks stop by themselves? Each fault of a list goes into a checkout of its own and the checks a release waits for run on it:
 *
 *   node tools/critic/hunt.mts --faults <list.json> --do unit|e2e|ride|walk [--ids H01,H02] [--together] [--only "<a scenario>"] [--part 1/3] [--errands] [--pictures] [--version <commit>] [--out <dir>]
 *
 * A fault: {id, page, kind, what, edits: [{file, from, to}]}; from null: at the end of the file. --together puts all of them into one checkout: what passes there passes for
 * each, and only what fails is run again one by one. "none" among the ids is the page as it stands, --version another commit's page (asked by today's walk and questions). e2e, ride and walk need a browser: node tools/look/ask.mts run tools/critic/hunt.mts ...
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comparePng } from '../deploy-shots/png.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Put faults into a checkout. */
export function plant(root: string, faults: Loose[]) {
  for (const f of faults) for (const { file, from, to } of f.edits) {
    const was = readFileSync(join(root, file), 'utf8');
    if (from !== null && was.split(from).length !== 2) throw new Error(`${f.id}: its text is not in ${file} once`);
    writeFileSync(join(root, file), from === null ? was + to : was.replace(from, () => to));
  }
}

/** A checkout of its own. The history goes along: some tests ask git. */
function copy(faults, ref?) {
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
    const r = run(root, ['tools/e2e/run.mts', '--require', ...(only ? ['--only', only] : []), ...(part ? ['--part', part] : [])], 900000);
    const bad = [...r.said.matchAll(/^FAIL {2}(.*?) {2}\d+ ms {2}(.*)$/gm)].map((m) => `${m[1]} :: ${m[2].slice(0, 300)}`);
    return bad.length || r.code === 0 ? bad : [`the run itself ended with ${r.code}: ${r.said.slice(-300)}`];
  },
  ride: (root) => {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/screens-today.test.ts'], { cwd: root, encoding: 'utf8', timeout: 300000, env: { ...process.env, SCREENS: '1' }, maxBuffer: 64e6 });
    return [...r.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]);
  },
};

/**
 * Does a fault show, and how much of the screen does it take? Its walk's pictures beside those of the page as it stands: pictures.json has, for each, the
 * share of the screen that is another colour, and the picture that changed most stays, before and after. A plant that changes no picture is a dud, not a miss.
 */
function differ(like, out) {
  const all = readdirSync(out).filter((f) => /^\d+\.png$/.test(f) && existsSync(join(like, f))).map((f) => { const d = comparePng(readFileSync(join(like, f)), readFileSync(join(out, f))); return { f, share: d.changed / d.total, strong: d.strong / d.total, box: d.box }; });
  writeFileSync(join(out, 'pictures.json'), JSON.stringify(all));
  const worst = [...all].sort((a, b) => b.strong - a.strong)[0];
  if (worst?.strong) for (const [as, dir] of [['before', like], ['after', out]]) cpSync(join(dir, worst.f), join(out, `worst-${as}.png`));
}

/** A walk, without its pictures: a look brings home a few MB. */
async function walked(root, page, out, errands = false, { like, keep }: { like?: any; keep?: any } = {}) {
  const { walk } = await import('./walk.mts');
  const { load } = await import('./gate.mts');
  const s = load(ROOT).screens[page];
  for (let n = 0; ; n += 1) {
    try { await walk({ root, out, as: s.walk, size: s.size, onLaptop: Boolean(s.laptop), asked: true, ...(errands && { errands, size: undefined, onLaptop: false }) }); break; } catch (e) { if (n) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'broke.txt'), e.message); return [{ q: 'walk', s: 0, state: '', what: `the walk itself broke: ${e.message}` }]; } }
  }
  if (like) differ(like, out);
  if (!keep) for (const f of readdirSync(out)) if (f.endsWith('.png') && !f.startsWith('worst')) rmSync(join(out, f));
  const { ask } = await import('./questions.mts');
  return ask(out);
}

async function main(a) {
  const opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const list = JSON.parse(readFileSync(resolve(opt('--faults')), 'utf8'));
  const what = opt('--do'), out = opt('--out', mkdtempSync(join(tmpdir(), 'hunted-')));
  const ids = opt('--ids')?.split(',') ?? list.map((f) => f.id);
  const of = (id) => (id === 'none' ? [] : list.filter((f) => f.id === id));
  const jobs = a.includes('--together') ? [{ id: ids.join('+'), faults: ids.flatMap(of) }] : ids.map((id) => ({ id, faults: of(id), page: of(id)[0]?.page }));
  mkdirSync(out, { recursive: true });
  const told: Loose = {}, errands = a.includes('--errands');
  const pages = (j) => (errands ? ['strength.html'] : j.page ? [j.page] : ['strength.html', 'ride.html']), clean = (page) => (a.includes('--pictures') ? join(out, `clean-${page.replace('.html', '')}`) : undefined);
  if (a.includes('--pictures')) {
    process.env.WALK_CODE = 'SAME'; // a code of its own on every picture would be a difference of its own
    const root = copy([]);
    for (const page of new Set(jobs.flatMap(pages))) await walked(root, page, clean(page), errands, { keep: true });
    rmSync(root, { recursive: true, force: true });
  }
  for (const j of jobs) {
    const root = copy(j.faults, opt('--version'));
    if (what === 'walk') { told[j.id] = []; for (const page of pages(j)) told[j.id].push(...(await walked(root, page, join(out, j.page ? j.id : `${j.id}-${page.replace('.html', '')}`), errands, { like: clean(page) })).map((b) => `${b.q}: ${b.what}`)); }
    else told[j.id] = [...new Set(DO[what](root, { files: opt('--files')?.split(',') ?? ['test/*.test.ts', 'test/*/*.test.ts', 'test/*/*/*.test.ts'], only: opt('--only'), part: opt('--part') }))];
    rmSync(root, { recursive: true, force: true });
    if (told[j.id]) console.log(`${j.id}: ${told[j.id].length ? told[j.id].join('\n    ') : 'nothing stops it'}`);
  }
  if (a.includes('--pictures')) for (const d of readdirSync(out).filter((x) => x.startsWith('clean-'))) for (const f of readdirSync(join(out, d))) if (f.endsWith('.png')) rmSync(join(out, d, f));
  writeFileSync(join(out, `${what}.json`), JSON.stringify(told, null, 1));
}

if (process.argv[1] && existsSync(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
