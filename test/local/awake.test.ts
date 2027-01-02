/** The laptop stays awake through a workout nobody touches it in (tools/local/awake.mts), with the real server and a made-up caffeinate that does what the Mac's own does. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keepAwake } from '../../tools/local/awake.mts';
import { freePort } from './free-port.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const sleep = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const alive = (pid) => { try { process.kill(pid, 0); return !/^\d+ \(.*\) Z/.test(existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8') : ''); } catch { return false; } };
const until = async (is, ms = 8000) => { for (const from = Date.now(); Date.now() - from < ms; await sleep(50)) if (is()) return true; return false; };

/** A Mac, as far as the server can tell. calls: each caffeinate that was started, as [its own process, what it was told]. */
function mac() {
  const at = mkdtempSync(join(tmpdir(), 'awake-'));
  process.once('exit', () => rmSync(at, { recursive: true, force: true })); // half a GB each: 58 of them filled a machine on Dec 31
  mkdirSync(join(at, 'bin'));
  writeFileSync(join(at, 'bin/caffeinate'), `#!/bin/sh\necho "$$ $*" >> "${at}/calls"\nwhile kill -0 "$3" 2>/dev/null; do sleep 0.1; done\n`);
  chmodSync(join(at, 'bin/caffeinate'), 0o755);
  writeFileSync(join(at, 'mac.mjs'), "Object.defineProperty(process, 'platform', { value: 'darwin' });\n");
  // Whole lines only: a shell makes the file a moment before it writes in it, and an empty file is not a call.
  const calls = () => (existsSync(join(at, 'calls')) ? readFileSync(join(at, 'calls'), 'utf8').split('\n').slice(0, -1).map((l) => [Number(l.split(' ')[0]), l.split(' ').slice(1).join(' ')]) : []);
  const gym = async (cwd = REPO, ...more) => {
    const port = await freePort();
    const run = spawn(process.execPath, ['tools/local/serve.mts', '--no-claude', '--practice', '--port', String(port), ...more], { cwd, detached: true, env: { ...process.env, HOME: at, PATH: `${join(at, 'bin')}:${process.env.PATH}`, NODE_OPTIONS: `--import=${join(at, 'mac.mjs')}` } });
    let out = '';
    for (const s of [run.stdout, run.stderr]) s.on('data', (d) => { out += d; });
    assert.ok(await until(() => /Leave this window open/.test(out), 20000), out);
    return run;
  };
  return { at, calls, gym };
}

test('Q: I don’t touch my laptop for a whole workout. Does it stay awake, and may it sleep again once I stop it?', { timeout: 60_000 }, async () => {
  const m = mac();
  for (const [n, how] of ['SIGINT', 'SIGTERM', 'SIGKILL'].entries()) { // Control and C, the window closed, and the worst way
    const run = await m.gym();
    try {
      assert.ok(await until(() => m.calls().length === n + 1), 'it was never kept awake');
      const [pid, told] = m.calls()[n];
      assert.equal(told, `-di -w ${run.pid}`, 'the screen and the machine, for as long as this very process runs');
      await sleep(400);
      assert.ok(alive(pid));
      assert.equal(m.calls().length, n + 1, 'once');
      process.kill(run.pid, how);
      assert.ok(await until(() => !alive(pid)), `still kept awake after ${how}`);
    } finally { try { process.kill(-run.pid, 'SIGKILL'); } catch { /* it is gone */ } }
  }
});

test('Q: An update makes it start over by itself. Is there one that keeps it awake, or two?', { timeout: 60_000 }, async () => {
  const m = mac();
  const [one, two, origin] = ['one', 'two', 'origin.git'].map((d) => join(m.at, d));
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { stdio: ['ignore', 'pipe', 'pipe'] });
  mkdirSync(one);
  // the code alone: with the films it was 170 MB to copy, pack and hand round, and no server reads one
  for (const d of ['src', 'tools/local', 'tools/ts', 'strength.html', 'package.json']) cpSync(join(REPO, d), join(one, d), { recursive: true, filter: (f) => !/lifter3d.(stills|body|vendor)|\.(mp4|webm|webp|jpg|png)$/.test(f) });
  git(one, 'init', '-q', '-b', 'gym');
  git(one, 'add', '-A');
  git(one, 'commit', '-qm', 'the old one');
  execFileSync('git', ['clone', '-q', '--bare', one, origin]);
  execFileSync('git', ['clone', '-q', origin, two], { stdio: 'ignore' });
  writeFileSync(join(one, 'tools/local/keep.mts'), `${readFileSync(join(one, 'tools/local/keep.mts'), 'utf8')}\n// newer\n`);
  git(one, 'commit', '-qam', 'the new one');
  git(one, 'push', '-q', origin, 'gym');
  const run = await m.gym(two, '--follow');
  try {
    await until(() => m.calls().length > 0);
    await sleep(500);
    assert.equal(m.calls().length, 1);
    const [pid, told] = m.calls()[0];
    assert.notEqual(told, `-di -w ${run.pid}`, 'it belongs to the one that took over');
    process.kill(run.pid, 'SIGINT');
    assert.ok(await until(() => !alive(pid)), 'left behind');
  } finally { try { process.kill(-run.pid, 'SIGKILL'); } catch { /* it is gone */ } }
});

test('Q: And on a machine without it?', async () => {
  const started = [];
  assert.equal(keepAwake({ platform: 'linux', run: (...a) => started.push(a) as never }), null);
  assert.deepEqual(started, []);
  assert.equal(keepAwake({ platform: 'darwin', run: () => { throw new Error('not allowed'); } }), null, 'refused at once');
  const p = keepAwake({ platform: 'darwin', run: madeUp((_, a, o) => spawn('/nowhere/caffeinate', a, o)) }); // missing: nothing falls over
  await new Promise((ok) => { p.on('error', ok); });
});
