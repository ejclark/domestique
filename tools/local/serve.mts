#!/usr/bin/env node
/**
 * The lifting app on the owner's own machine, with the coach's thinking done by Claude Code on his plan (ADR 0075).
 *
 *   npm run gym                   serve it, open to this machine only, and follow this branch on GitHub
 *   npm run talk                  only thinking out loud with Claude (how-said-talk.html, ADR 0151), on an address of its own
 *   node tools/local/serve.mts    the same, without following; --day easy, --practice (saves nothing), --port 8765, --no-claude
 *
 * Three things are added to the page as it is served, and none is in the app: a mark that says the laptop answers for the
 * coach (src/strength/mind.ts), a script that brings changes in while the lifter rests (page.ts), and copies of the lifts on
 * disk (keep.mts). Only this machine can connect, and only the page this server served can ask anything of it.
 */
import { execFile, spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, watch } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { keepAwake } from './awake.mts';
import { createClaude, planEnv } from './claude.mts';
import { createKeeper } from './keep.mts';
import { coachReady } from './ready.mts';
import { js, onDisk, served, trouble } from '../ts/js.mts';
import { ANSWER_MS as TALK_MS, SCHEMA as TALK_SCHEMA, SYSTEM as TALK_SYSTEM, readTurn as readTalkTurn, talkText } from './talk.mts';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Practice has its own, so its browser storage is its own too. */
export const PRACTICE_PORT = 8766;
/** And so has the talk, beside a gym that is open. */
export const TALK_PORT = 8767;
/** Never another by itself: what the browser saves belongs to the address, port and all. */
export const PORT = 8765;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream', '.woff2': 'font/woff2' };
/** The listeners' own files, 75 MB, are in no checkout: they come from the public site, where the same page has them from. */
const EARS = { from: 'https://ejclark.github.io/domestique/', path: /^(?:two-mics\/)?voice\/[\w-]+(?:\.[\w-]+)*\.(onnx|txt|mjs|[jt]s|wasm)$/, types: { onnx: 'application/octet-stream', txt: 'text/plain; charset=utf-8', mjs: 'text/javascript; charset=utf-8', js: 'text/javascript; charset=utf-8', wasm: 'application/wasm' } };
const MAX_BODY = 2_000_000; // a page's lifts, all of them
/** The window of the public site that signs this laptop in (src/home/laptop.ts, ADR 0104). Google knows no other address of ours. */
export const DOOR = 'https://ejclark.github.io/domestique/devices.html#laptop';
/** What goes on to the home online, by method: the list, one lift, signing out here, and a note about the app (ADR 0116). Never a ride, a new sign-in or the account. */
const ONWARD = { GET: /^\/(since\/\d{1,15}|row\/lift\/[\w-]{1,40})$/, PUT: /^\/row\/lift\/[\w-]{1,40}$/, DELETE: /^\/signin$/, POST: /^\/note$/ };
const HOLD_MS = 25_000;

/** What the page may load: the app's own files and nothing hidden. @returns the path from the root */
export function appPath(url): string|null {
  let p;
  try { p = decodeURIComponent(new URL(url, 'http://localhost').pathname); } catch { return null; }
  if (p.endsWith('/')) p += 'index.html';
  const parts = p.split('/').slice(1);
  if (parts.some((x) => !x || x.startsWith('.') || /[\\\0]/.test(x))) return null;
  if (!TYPES[extname(p)] || (parts.length > 1 && !['src', 'icons', 'docs', 'metrics'].includes(parts[0]))) return null;
  if (p === '/sw.js') return null; // a page from a cache would outlive this server
  return parts.join('/');
}

/** This program as it is on the disk now. A running one keeps the code it began with, so after an update the two can differ. */
const OWN = ['serve.mts', 'keep.mts', 'claude.mts', 'awake.mts', 'talk.mts'].map((f) => new URL(`./${f}`, import.meta.url));
const ownCode = () => OWN.map((f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } }).join('\n');
const BEGAN = ownCode();

const text = (v, max) => typeof v === 'string' && v.length <= max;
/** A turn, and only a turn: the page sends words, never a prompt, a model or a setting. */
export function readTurn(j): import('../../src/strength/mind.ts').Turn|null {
  if (!text(j?.said, 8000) || !text(j.situation, 8000) || !Array.isArray(j.history) || j.history.length > 40) return null;
  if (!j.history.every((h) => text(h?.said, 8000) && text(h.reply, 4000))) return null;
  return { said: j.said, situation: j.situation, history: j.history.map(({ said, reply }) => ({ said, reply })) };
}

const same = (a, b) => typeof a === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * @param o
 *   practice: an address of its own that starts empty each time the server does, and no files
 *
 *   behind: an update changed this program since it was started, and the page says so (page.ts)
 *   home: the home online, for lifts (ADR 0104); null or practice: the pages have none
 *   talk: the same for how-said-talk.html, which then has the mark (ADR 0151); ears: where the listeners' files come from
 *   ask null: the page is as the public one, and uses the lifter's own key if there is one
 */
export function createLocal({ root = ROOT, port = PORT, ask, talk = null, ears = fetch, keeper, mark = randomBytes(24).toString('base64url'), practice = false, home = null, say = () => {}, behind = () => ownCode() !== BEGAN }: {root?: string, port?: number, ask: ((turn: Loose) => Promise<Loose>)|null, keeper: {save: (o: Loose) => Promise<Loose>}, mark?: string, practice?: boolean, home?: {url: string, door: string, get?: typeof fetch}|null, say?: (s: string) => void; talk?: any; ears?: any; behind?: (...a: any[]) => any }) {
  let version = 1;
  let changed = []; // since the server began: { v, path }
  const waiting = new Set<() => void>();
  const loaded = new Set(['strength.html']);

  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const news = (since) => ({ version, changed: [...new Set(changed.filter((c) => c.v > since).map((c) => c.path))] });

  const body = async (req) => {
    let n = 0;
    const got = [];
    for await (const c of req) {
      if ((n += c.length) > MAX_BODY) throw new Error('too long');
      got.push(c);
    }
    return JSON.parse(Buffer.concat(got).toString('utf8'));
  };

  const post = async (req, res, path) => {
    // another site can make this browser send a request here; it can't read the mark, and says where it comes from
    if (req.headers.origin !== `http://localhost:${port}` || !same(req.headers['x-coach-laptop'], mark) || !/^application\/json/.test(req.headers['content-type'] ?? '')) return json(res, 403, { error: 'request' });
    let j;
    try { j = await body(req); } catch { return json(res, 400, { error: 'request' }); }
    if (path === '/local/coach') {
      const turn = readTurn(j);
      if (!turn || !ask) return json(res, 400, { error: 'request' });
      const { text: words, error, detail, parts } = await ask(turn);
      say(words ? `Coach answered in ${(parts.allMs / 1000).toFixed(1)} s` : `Coach had no answer: ${TROUBLE[error] ?? error}${detail ? `\n  Claude Code said: ${detail}` : ''}`);
      return json(res, 200, words ? { text: words, parts } : { error, parts });
    }
    if (path === '/local/talk') {
      const turn = readTalkTurn(j);
      if (!turn || !talk) return json(res, 400, { error: 'request' });
      const { text: words, error, detail, parts } = await talk(turn);
      say(words ? `Claude answered in ${(parts.allMs / 1000).toFixed(1)} s` : `Claude had no answer: ${TROUBLE[error] ?? error}${detail ? `\n  Claude Code said: ${detail}` : ''}`);
      return json(res, 200, words ? { text: words, parts } : { error, parts });
    }
    if (path === '/local/keep') return json(res, 200, practice ? { kept: [], open: false } : await keeper.save(j));
    if (path === '/local/changes') {
      const since = Number(j?.version) || version;
      if (since < version) return json(res, 200, news(since));
      const done = () => { clearTimeout(timer); waiting.delete(done); if (!res.writableEnded) json(res, 200, news(since)); };
      const timer = setTimeout(done, HOLD_MS);
      waiting.add(done);
      return res.on('close', () => { clearTimeout(timer); waiting.delete(done); });
    }
    return json(res, 404, { error: 'request' });
  };

  const online = practice ? null : home;
  /** On to the home online and back, as it is: the browser may not ask it from this address, and this server may. Only for the page served here, with its sign-in. */
  const pass = async (req, res, path) => {
    const { authorization } = req.headers;
    if (!online || !ONWARD[req.method]?.test(path)) return json(res, 404, { error: 'request' });
    if (req.headers['sec-fetch-site'] !== 'same-origin' || !/^Bearer \w+$/.test(authorization ?? '')) return json(res, 403, { error: 'request' });
    const sent = [];
    let n = 0;
    for await (const c of req) {
      if ((n += c.length) <= MAX_BODY) sent.push(c); // read to its end either way, so that the answer arrives
    }
    if (n > MAX_BODY) return json(res, 413, { error: 'too big' });
    if (req.method === 'POST') { // a private note and nothing else: no page here has anything for the public list
      let op;
      try { ({ op } = JSON.parse(Buffer.concat(sent).toString('utf8'))); } catch { /* not a note */ }
      if (op !== 'keep') return json(res, 403, { error: 'request' });
    }
    const headers = Object.fromEntries(['x-changed', 'x-gone'].filter((k) => req.headers[k]).map((k) => [k, req.headers[k]]));
    let back, bytes;
    try {
      back = await (online.get ?? fetch)(online.url + path, { method: req.method, headers: { ...headers, authorization }, ...(['PUT', 'POST'].includes(req.method) && { body: Buffer.concat(sent) }), signal: AbortSignal.timeout(15_000), redirect: 'error' });
      bytes = Buffer.from(await back.arrayBuffer());
    } catch {
      return json(res, 502, { error: 'no answer' }); // no internet: the lift stays here, and the page tries again
    }
    res.writeHead(back.status, { 'content-type': back.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    return res.end(bytes);
  };

  const get = async (req, res) => {
    if (new URL(req.url, 'http://localhost').pathname === '/local/page.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      return res.end(js(await readFile(new URL('./page.ts', import.meta.url), 'utf8')));
    }
    const ear = new URL(req.url, 'http://localhost').pathname.slice(1).match(EARS.path);
    if (ear && talk) {
      if ((req.headers['sec-fetch-site'] ?? 'same-origin') !== 'same-origin') return json(res, 403, { error: 'request' }); // another site may not have this laptop fetch for it
      const back = await ears(EARS.from + ear[0], { redirect: 'error' }).catch(() => null);
      if (!back?.ok) { res.writeHead(502, { 'content-type': TYPES['.txt'] }); return res.end('No answer from the public site'); }
      const bytes = Buffer.from(await back.arrayBuffer());
      res.writeHead(200, { 'content-type': EARS.types[ear[1]], 'content-length': bytes.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' });
      return res.end(bytes);
    }
    const path = appPath(req.url);
    let data = null;
    if (path) {
      const file = await realpath(onDisk(join(root, path)) ?? '').catch(() => null);
      if (file?.startsWith((await realpath(root)).replace(/\/?$/, sep))) data = served(file);
    }
    if (!data) { res.writeHead(404, { 'content-type': TYPES['.txt'] }); return res.end('Not here'); }
    loaded.add(path);
    // every page, for all of them share one saved sign-in: Google signs people in on the public site only, so here there is no home or one by way of this server
    const where = path.endsWith('.html') ? `<script>globalThis.domestiqueHome = ${JSON.stringify(online ? { home: `http://localhost:${port}/local/home`, door: online.door, kinds: ['lift'], place: 'laptop' } : { home: null })};</script>` : '';
    if (where && path !== 'strength.html') data = data.toString('utf8').replace('</head>', () => `${where}${talk && path === 'how-said-talk.html' ? `<meta name="coach-laptop" content="${mark}">` : ''}</head>`);
    if (path === 'strength.html') {
      // before any of the app's own code: what an earlier practice left goes, and a change in the middle of this one keeps it
      const fresh = practice ? `<script>if (localStorage.getItem('practice') !== '${mark}') { localStorage.clear(); sessionStorage.clear(); indexedDB.deleteDatabase('domestique-lifts'); localStorage.setItem('practice', '${mark}'); }</script><meta name="local-practice" content="yes">` : '';
      const add = `${fresh}${ask ? `<meta name="coach-laptop" content="${mark}">` : ''}<meta name="local-mark" content="${mark}" data-version="${version}"${behind() ? ' data-behind' : ''}>${where}<script>addEventListener('beforeunload', (e) => { if (globalThis.localReload) e.stopImmediatePropagation(); });</script><script type="module" src="/local/page.js"></script></head>`; // first in line, so page.ts can load the page again with no "Leave site?" on the screen
      data = data.toString('utf8').replace('</head>', () => add);
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin', 'x-frame-options': 'DENY' });
    return res.end(data);
  };

  const server = createServer((req, res) => {
    const { host } = req.headers;
    // a name someone else points at this machine is not ours (DNS rebinding)
    if (host === `127.0.0.1:${port}` && req.method === 'GET') { res.writeHead(302, { location: `http://localhost:${port}${req.url.startsWith('/') && !req.url.startsWith('//') ? req.url : '/'}` }); return res.end(); }
    if (host !== `localhost:${port}`) return json(res, 403, { error: 'request' });
    const path = req.url.split('?')[0];
    const work = path.startsWith('/local/home/') ? pass(req, res, path.slice('/local/home'.length)) : req.method === 'POST' ? post(req, res, path) : req.method === 'GET' ? get(req, res) : json(res, 405, { error: 'request' });
    return Promise.resolve(work).catch((err) => { say(`Error: ${err.message}`); if (!res.headersSent) json(res, 500, { error: 'busy' }); else res.end(); });
  });

  return {
    mark,
    server,
    /** This machine only. */
    listen: () => new Promise<void>((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok)),
    /** Files changed: tell the page, when it uses one of them. @param paths from the root */
    touch(paths: string[]) {
      const ours = paths.map((p) => p.replace(/\.ts$/, '.js')).filter((p) => loaded.has(p)); // the page knows a script by its browser's name
      if (!ours.length) return [];
      version += 1;
      changed = [...changed, ...ours.map((path) => ({ v: version, path }))].slice(-500);
      for (const done of [...waiting]) done();
      return ours;
    },
  };
}

/* ---------- from the command line ---------- */

const STAYS = 'Leave this window open. Control and C stops it.';
/** Only the talk: no lifts, no files kept, nothing of the gym. */
const onlyTalk = (argv) => argv.includes('--talk');

const TROUBLE = { key: "Claude Code isn't signed in. In another Terminal tab, run `claude auth login`, then ask the coach again. Nothing here needs restarting.", limit: 'your Claude plan has reached its limit for now', old: 'this Claude Code is too old. Run `claude update`, then start this again.', missing: '`claude` was not found in this window', slow: 'it took over 12 seconds', busy: 'Claude is busy', declined: 'Claude declined' };
const run = promisify(execFile);

/** A script with a typing mistake in it never reaches the screen. One that an update took away has none: held against it, no update would come in again. */
export async function sound(paths: string[], root): Promise<string|null> {
  for (const p of paths.filter((x) => /\.[jt]s$/.test(x) && existsSync(join(root, x)))) {
    const bad = trouble(join(root, p)); if (bad) return `${p}: ${bad}`;
  }
  return null;
}

/** Tell the page about saved files, a moment after the last of them. */
function watchFiles(local, root, onPath) {
  let paths = new Set<string>();
  let timer = null;
  const flush = async () => {
    const now = [...paths];
    const bad = await sound(now, root);
    if (bad) return void console.log(`Held back, the screen keeps what it has. ${bad}`); // the next save of it goes with these
    paths = new Set();
    await onPath(now);
    const seen = local.touch(now);
    if (seen.length) console.log(`Changed: ${seen.join(', ')}. On screen ${seen.every((x) => x.endsWith('.css')) ? 'now' : 'at the next rest'}.`);
  };
  watch(root, { recursive: true }, (_, name) => {
    const path = name && relative(root, join(root, name)).split(sep).join('/');
    if (!path || !appPath(`/${path.replace(/\.ts$/, '.js')}`)) return;
    paths.add(path);
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
  });
}

/** Take in what is pushed to this branch: once before the page opens (8 seconds at most, a slow net never keeps the page from him), then while one is open. Only ever forward, and never over the owner's own edits: git refuses. */
async function follow(root, busy) {
  const git = (...a) => run('git', ['-C', root, ...a], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).then((r) => r.stdout.trim());
  const branch = await git('rev-parse', '--abbrev-ref', 'HEAD').catch(() => 'HEAD');
  if (branch === 'HEAD') return null;
  let told = '';
  const look = async (first) => {
    try {
      if (first === true || busy()) {
        await git('fetch', '--quiet', 'origin', branch);
        await git('merge', '--ff-only', '--quiet', 'FETCH_HEAD');
        told = '';
      }
    } catch (err) {
      const why = String(err.stderr || err.message).trim().split('\n')[0];
      if (why !== told) console.log(`Couldn't take in new changes (still trying): ${why}`);
      told = why;
    }
    setTimeout(look, 5000).unref();
  };
  await Promise.race([look(true), new Promise((ok) => { setTimeout(ok, 8000); })]);
  return branch;
}

async function main(argv) {
  if (Number(process.versions.node.split('.')[0]) < 18) { // 18 does on a Mac; Linux needs 20 to watch files
    console.error(`This needs Node 18 or newer, and this is ${process.version}. Get it from nodejs.org, then start this again.`);
    process.exit(1);
  }
  const has = (f) => argv.includes(f);
  const port = Number(argv[argv.indexOf('--port') + 1]) || (onlyTalk(argv) ? TALK_PORT : has('--practice') ? PRACTICE_PORT : PORT);
  const { WHERE } = await import('../../src/home/where.ts');
  const words = pathToFileURL(join(ROOT, 'src/strength/buddy-claude.ts')).href;
  const { MODEL } = await import('../../src/talk-claude.ts');
  let mind = await import(words);
  let claude = null;
  const begin = () => { claude?.close(); claude = createClaude(onlyTalk(argv) ? { system: TALK_SYSTEM, schema: TALK_SCHEMA, model: MODEL, answerMs: TALK_MS } : { system: mind.SYSTEM, schema: mind.SCHEMA, model: MODEL }); };
  if (!has('--no-claude')) begin();
  const dir = join(homedir(), 'Domestique lifts');
  let seen = 0;
  const local = createLocal({ port, practice: has('--practice'), ask: claude && !onlyTalk(argv) ? (turn) => claude.ask(mind.turnText(turn)) : null, talk: claude && onlyTalk(argv) ? (turn) => claude.ask(talkText(turn)) : null, keeper: createKeeper(dir), home: port === PORT ? { url: WHERE.home, door: DOOR } : null, say: (s) => console.log(s) });
  local.server.on('request', () => { seen = Date.now(); });
  try { await local.listen(); } catch (err) {
    if (err.code !== 'EADDRINUSE') throw err;
    console.error(`Something is already running at http://localhost:${port}. It may be this app in another window: use that one, or close it first.\nNo other address was picked, because lifts saved at one address don't show at another.`);
    claude?.close();
    process.exit(1);
  }
  let n = 0;
  watchFiles(local, ROOT, async (paths) => {
    if (!claude || onlyTalk(argv) || !paths.includes('src/strength/buddy-claude.ts')) return;
    mind = await import(`${words}?v=${n += 1}`); // the coach's own words changed: the next answer uses them
    begin();
  });
  const branch = has('--follow') ? await follow(ROOT, () => Date.now() - seen < 60_000) : null;
  if (branch && ownCode() !== BEGAN && !process.env.GYM_AGAIN) { // the update that just came in changed this program: start over on it, before the page opens
    claude?.close();
    claude = null;
    local.server.closeAllConnections();
    await new Promise((ok) => { local.server.close(ok); });
    const again = spawn(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, GYM_AGAIN: '1' } });
    for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => again.kill(sig));
    return void again.on('exit', (code) => process.exit(code ?? 0));
  }
  keepAwake(); // after any starting over, so there is only ever one
  const day = has('--day') ? argv[argv.indexOf('--day') + 1] : '';
  const url = `http://localhost:${port}/${onlyTalk(argv) ? 'how-said-talk.html' : `strength.html${/^\w+$/.test(day ?? '') ? `?look=${day}` : ''}`}`;
  console.log(onlyTalk(argv) ? `\nThink out loud at ${url}\n${STAYS}\n` : `\nLifting is at ${url}\n${STAYS}${branch ? `\nChanges pushed to ${branch} come in by themselves.` : ''}\n${has('--practice') ? 'Practice: nothing is saved, and the next practice starts empty.' : `Every lift is also saved in: ${dir}`}\n`);
  const stop = () => { claude?.close(); process.exit(0); };
  process.on('SIGINT', stop).on('SIGTERM', stop);
  if (claude) {
    const status = () => run('claude', ['auth', 'status'], { env: planEnv(process.env) }).then((r) => JSON.parse(r.stdout)).catch((e) => { try { return JSON.parse(e.stdout); } catch { return { missing: e.code === 'ENOENT' }; } });
    const skip = has('--open') && process.stdin.isTTY ? new Promise<void>((ok) => { process.stdin.once('data', () => ok()); }) : null;
    await coachReady({ status, ask: (turn) => claude.ask(mind.turnText(turn)), trouble: TROUBLE, say: (s) => console.log(onlyTalk(argv) ? s.replace(/\bthe coach\b/gi, 'Claude') : s), skip });
    process.stdin.pause();
  }
  if (has('--open') && process.platform === 'darwin') spawn('open', ['-a', 'Google Chrome', url], { stdio: 'ignore' }).on('error', () => {}).on('exit', (code) => { if (code) console.log(`Google Chrome didn't open. Open it yourself and go to ${url}`); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
