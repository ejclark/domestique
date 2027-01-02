/**
 * The server in Cloudflare's own runtime, on this computer (wrangler dev --local): our tests run it on Node, which is
 * more forgiving. Signs in, keeps a 90-minute ride, reads it back, turns a stranger away, deletes it all. No account needed.
 * WRANGLER is how to run wrangler when it isn't in node_modules (.github/workflows/home.yml puts it there, pinned).
 */
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { CLIENT, madeUpGoogle } from './stand-in.mts';
import { WRANGLER_HERE } from './deploy.mts';
import { asker, pack, unpack } from '../../src/home/sync.ts';

const WRANGLER = process.env.WRANGLER ?? WRANGLER_HERE;
const PORT = 8898;
const HOME = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), 'home-'));
cpSync(new URL('../../home/', import.meta.url), dir, { recursive: true });
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
const google = madeUpGoogle();
const keys = createServer((_, res) => res.end(JSON.stringify(google.keys))).listen(0, '127.0.0.1');
await new Promise((ok) => keys.once('listening', ok));
execSync(`${WRANGLER} d1 migrations apply DB --local`, { cwd: dir, env, stdio: 'pipe' });
const vars = { INVITED: 'rider@example.com', GOOGLE_CLIENT: CLIENT, KEYS_URL: `http://127.0.0.1:${(keys.address() as AddressInfo).port}` };
const server = spawn(`${WRANGLER} dev --local --ip 127.0.0.1 --port ${PORT} ${Object.entries(vars).map(([k, v]) => `--var ${k}:${v}`).join(' ')}`, { cwd: dir, env, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { log += d; });
let code = 1;
try {
  const until = Date.now() + 40_000;
  while (!(await fetch(HOME).catch(() => null))) {
    if (Date.now() > until) throw new Error('the server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  const signin = (email, o?) => fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: google.card(email, o) }) });
  assert.equal((await signin('stranger@example.com')).status, 403);
  assert.equal((await signin('rider@example.com', { aud: 'x' })).status, 401);
  const { token } = await (await signin('rider@example.com')).json();
  const ask = asker(HOME, token);
  const ride = { id: 5, samples: Array.from({ length: 5400 }, (_, i) => ({ t: i * 1000, watts: 150 + ((i * 7919) % 61), hr: 130 + ((i * 31) % 23), rpm: 85, mph: 16.4 })) };
  const put = async (changed) => (await ask('/row/ride/5', { method: 'PUT', headers: { 'x-changed': String(changed) }, body: await pack(ride) })).json();
  assert.deepEqual([await put(9), await put(8)], [{ kept: true }, { kept: false }]);
  assert.deepEqual(await (await ask('/since/0')).json(), [{ kind: 'ride', id: '5', changed: 9, seq: 1, gone: null }]);
  assert.deepEqual(await unpack(new Uint8Array(await (await ask('/row/ride/5')).arrayBuffer())), ride);
  assert.equal((await fetch(`${HOME}/since/0`)).status, 401);
  const kit = async (was, changed) => (await ask(`/row/set/kit?was=${was}`, { method: 'PUT', headers: { 'x-changed': String(changed) }, body: await pack({ id: 'kit', set: { changed } }) })).json();
  assert.deepEqual([await kit(0, 5), await kit(0, 9), await kit(5, 7), await kit(5, 9)], [{ kept: true }, { kept: false }, { kept: true }, { kept: false }], 'kept only by a device that saw what is there');
  assert.equal((await unpack(new Uint8Array(await (await ask('/row/set/kit')).arrayBuffer()))).set.changed, 7);
  const note = async (m) => (await ask('/note', { method: 'POST', body: JSON.stringify(m) })).json();
  assert.deepEqual(await note({ op: 'add', id: 'x', line: 'Bigger text' }), { ok: false, why: 'bad' });
  assert.deepEqual(await note({ op: 'back', id: 'note-id-1' }), { ok: false, why: 'bad' });
  // a private one is kept here (ADR 0116): the whole of it takes the place of its first half, and the other way round it doesn't
  for (const [text, last] of [['the clock', 1], ['the clock is hard to read', 3], ['the clock is', 2]]) assert.deepEqual(await note({ op: 'keep', id: 'lift-1-1', text, last }), { ok: true });
  // the report of a whole workout (ADR 0134): longer than a remark may be, and made again it takes the place of the one before
  const long = 'the clock is hard to read\n'.repeat(8000), report = { op: 'report', id: 'report-lift-900', by: 'lift', text: long, last: 5, workout: 900 };
  assert.deepEqual([await note(report), await note({ ...report, text: `${long}more`, last: 6 }), await note({ ...report, text: 'x'.repeat(700_000), last: 7 })], [{ ok: true }, { ok: true }, { ok: false, why: 'big' }]);
  assert.deepEqual(await note({ op: 'keep', id: 'lift-1-2', text: long, last: 1 }), { ok: false, why: 'bad' });
  await ask('/me', { method: 'DELETE' });
  await assert.rejects(ask('/since/0'), /signed out/);
  console.log('ok: the server holds in Cloudflare’s own runtime');
  code = 0;
} catch (err) {
  console.error(`FAIL: ${err.message}\n${log.slice(-1500)}`);
} finally {
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone already */ }
  keys.close();
}
process.exit(code);
