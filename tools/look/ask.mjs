#!/usr/bin/env node
/**
 * Ask GitHub for a browser (ADR 0103, docs/look.md): nobody starts one from a shell. It starts the workflow `browser` on a commit that is
 * on GitHub, waits, and brings home what came out. Whatever is asked is one of our own tools; {out} in its words is the folder that is kept.
 *
 *   node tools/look/ask.mjs critic [--page ride.html]                         the walk, then the critics' prompts (or a free receipt)
 *   node tools/look/ask.mjs e2e [--device all] [--only "a whole lift"]        the browser run, or part of it
 *   node tools/look/ask.mjs states --size phone,laptop,tv [--walk weeks-in] [--only progress]      lifting screens, with a made-up lifter
 *   node tools/look/ask.mjs shots --at today.html --size phone,1512x860 [--seed tools/look/night.json]  any page (that seed: by night)
 *   node tools/look/ask.mjs run tools/rehearse/laptop.mjs --out "{out}"        any tool of ours that needs a browser
 *   node tools/look/ask.mjs fetch <key>                                       a look asked for before
 *   ... --camera                                                              the tool of --from's branch looks at --ref's page: before and after with one camera
 *   ... --minutes 45                                                          a look longer than 20 minutes, 60 at most
 *   ... --machine mac                                                       on a Mac, not on Linux
 *   ... --ref <commit> (HEAD)   --to <dir>   --wait <seconds> (480; 0: only ask)   --from <branch> (main: whose browser.yml runs)
 *
 * The commit has to be on GitHub: a held draft may go up unread (`node tools/ci/push.mjs --draft`). Exit 0: it ran and passed; 1: it ran and failed; 2: not done.
 */
import { AGAIN } from '../critic/critic.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { askProblem, keyOf, keyProblem, refOf } from './look.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REPO = process.env.PIXEL_REPO || 'ejclark/domestique';
const OURS = ['--ref', '--to', '--wait', '--from', '--minutes', '--machine'];

/** What is told to this tool, and what goes on to the one that is asked for. @param {string[]} argv */
export function split(argv) {
  const mine = {}, words = [];
  for (let i = 0; i < argv.length; i += 1) argv[i] === '--camera' ? (mine.camera = true) : OURS.includes(argv[i]) ? (mine[argv[i].slice(2)] = argv[(i += 1)]) : words.push(argv[i]);
  return { mine, words };
}

/** The ask behind a short name. @param {string[]} words @param {object} pages tools/critic/screens.json @returns {{ask: string[], page?: string}} */
export function askFor([kind, ...rest], pages = {}) {
  if (kind === 'critic') {
    const page = rest.includes('--page') ? rest[rest.indexOf('--page') + 1] : 'strength.html';
    const s = pages[page];
    if (!s?.walk) throw new Error(`${page} has no walk (tools/critic/screens.json)`);
    return { page, ask: ['tools/critic/walk.mjs', '--out', '{out}', '--as', s.walk, ...(s.size ? ['--size', s.size] : []), ...(s.laptop ? ['--laptop'] : []), ...(rest.includes('--solid') ? ['--solid'] : []), '--ask'] };
  }
  if (kind === 'e2e') return { ask: ['tools/e2e/run.mjs', '--require', ...rest] };
  if (kind === 'states') return { ask: ['tools/critic/states.mjs', '--out', '{out}', ...rest] };
  if (kind === 'shots') return { ask: ['tools/look/shots.mjs', '--out', '{out}', ...rest] };
  if (kind === 'run') return { ask: rest };
  throw new Error('ask for critic, e2e, states, shots, run <tool> or fetch <key>');
}

const run = (cmd, args, cwd = process.cwd()) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256e6 }).trim();
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Bring a look home. @returns {string|null} the folder, or null while it isn't there */
function fetchLook(key, to) {
  const sha = run('git', ['ls-remote', 'origin', refOf(key)]).split('\t')[0];
  if (!sha) return null;
  run('git', ['fetch', '-q', '--no-write-fetch-head', 'origin', refOf(key)]);
  mkdirSync(to, { recursive: true });
  execFileSync('tar', ['-x', '-C', to], { input: execFileSync('git', ['archive', '--format=tar', sha], { maxBuffer: 256e6 }) });
  return to;
}

async function main(argv, nth = 1) {
  const { mine, words } = split(argv);
  const { pages } = JSON.parse(readFileSync(join(ROOT, 'tools/critic/screens.json'), 'utf8'));
  const old = words[0] === 'fetch' ? words[1] : null;
  if (old && keyProblem(old)) throw new Error(keyProblem(old));
  let key = old, page = null;
  if (!old) {
    const want = askFor(words, pages);
    if (mine.camera) want.ask.push('--root', '{root}');
    const wrong = askProblem(want.ask);
    if (wrong) throw new Error(wrong);
    if (mine.machine && mine.machine !== 'mac') throw new Error(`--machine ${mine.machine}: mac, or leave it out for Linux`);
    if (mine.minutes && !(Number(mine.minutes) >= 1 && Number(mine.minutes) <= 60)) throw new Error(`--minutes ${mine.minutes}: 1 to 60`);
    page = want.page ?? null;
    const sha = run('git', ['rev-parse', mine.ref ?? 'HEAD']);
    try { run('gh', ['api', `repos/${REPO}/commits/${sha}`, '--jq', '.sha']); } catch { throw new Error(`${sha.slice(0, 8)} isn't on GitHub yet. A held draft may go up unread: node tools/ci/push.mjs --draft`); }
    if (page && !mine.ref && run('git', ['status', '--porcelain'])) throw new Error('commit first: the walk is of the commit, and its receipt only fits that');
    key = keyOf({ branch: run('git', ['rev-parse', '--abbrev-ref', mine.ref ?? 'HEAD']), sha, now: Date.now() });
    if (keyProblem(key)) throw new Error(`${key}: ${keyProblem(key)}`);
    run('gh', ['api', '-X', 'POST', `repos/${REPO}/actions/workflows/browser.yml/dispatches`, '-f', `ref=${mine.from ?? 'main'}`, '-f', `inputs[ref]=${sha}`, '-f', `inputs[key]=${key}`, '-f', `inputs[ask]=${JSON.stringify(want.ask)}`, ...(mine.minutes ? ['-f', `inputs[minutes]=${mine.minutes}`] : []), ...(mine.machine ? ['-f', `inputs[machine]=${mine.machine}`] : [])]);
    console.log(`asked: ${key}\nlater: node tools/look/ask.mjs fetch ${key}`);
  }
  const to = resolve(mine.to ?? join(tmpdir(), 'looks', key));
  const until = Date.now() + Number(mine.wait ?? (old ? 0 : 480)) * 1000;
  let got = fetchLook(key, to);
  while (!got && Date.now() < until) { await pause(10000); got = fetchLook(key, to); }
  if (!got) { console.log(`not there yet: ${key}`); return 2; }
  if (!old && page) writeFileSync(join(to, 'page.txt'), page);
  const of = existsSync(join(to, 'page.txt')) ? readFileSync(join(to, 'page.txt'), 'utf8') : existsSync(join(to, 'walked.json')) ? JSON.parse(readFileSync(join(to, 'walked.json'), 'utf8')).page : null;
  const r = existsSync(join(to, 'result.json')) ? JSON.parse(readFileSync(join(to, 'result.json'), 'utf8')) : { code: 1 };
  const log = existsSync(join(to, 'log.txt')) ? readFileSync(join(to, 'log.txt'), 'utf8').trim() : '';
  console.log(`${r.code ? `it failed (${r.code})` : 'it passed'}, ${r.seconds ?? '?'} s. All of it: ${to}\n${log.split('\n').slice(-12).map((l) => l.slice(0, 300)).join('\n')}`);
  if (!r.code && of) {
    const said = run(process.execPath, [join(ROOT, 'tools/critic/critic.mjs'), '--page', of, '--walked', to]);
    if (!old && nth < 5 && said.startsWith(AGAIN)) { console.log(`${said.split('\n')[0]} Asking for it.`); return main(argv, nth + 1); } // a reader costs 150,000 tokens, a walk nothing
    console.log(said);
  }
  return r.code ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`✗ ${String(e.stderr || e.message).trim()}`); process.exitCode = 2; });
}
