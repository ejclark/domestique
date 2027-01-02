#!/usr/bin/env node
/**
 * Real Chrome, real sound path, three made-up microphones: one that is muted, a room as still as they come, and a voice. Does src/strength/mic-level.ts tell
 * the first from the others? One-off, for whoever changes that file; the rules around it are in test/acceptance/lift-deaf.test.ts.
 *   node tools/look/ask.mts run tools/mic/level.mts --out "{out}"
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp, findChrome, serve } from '../e2e/run.mts';

if (!process.env.GITHUB_ACTIONS) throw new Error("only on GitHub's machine (tools/look/ask.mts)");
const RATE = 48000, dir = mkdtempSync(join(tmpdir(), 'level-'));
/** Ten seconds of it, peaks this many of the 32768 steps. */
const wav = (name, peak) => {
  const n = RATE * 10, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) b.writeInt16LE(Math.round((Math.random() * 2 - 1) * peak), 44 + i * 2);
  writeFileSync(join(dir, name), b);
  return join(dir, name);
};
let ok = true;
for (const [name, peak, wanted] of [['muted', 0, 'dead'], ['still-room', 6, 'alive'], ['room', 60, 'alive'], ['voice', 9000, 'alive']]) {
  const site = await serve(), proc = spawn(findChrome(), ['--headless=new', '--no-sandbox', '--no-first-run', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav(`${name}.wav`, peak)}`, '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'level-c-'))}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise<string>((yes) => { let err = ''; proc.stderr.on('data', (d) => { err += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(err); if (m) yes(m[1]); }); });
  const cdp = await Cdp.open(ws), p = await cdp.page(null, { kept: true });
  try {
    await cdp.send('Browser.grantPermissions', { origin: new URL(site.url).origin, permissions: ['audioCapture'] });
    await p.go(`${site.url}src/strength/mic-level.js`);
    const t = Date.now(), got = await p.evaluate(`import('/src/strength/mic-level.js').then((m) => m.micLevel())`, { userGesture: true });
    ok &&= got === wanted;
    console.log(`${name}: ${got}, ${got === wanted ? 'right' : `wanted ${wanted}`} (${Date.now() - t} ms)`);
  } finally { proc.kill('SIGKILL'); site.close(); }
}
process.exit(ok ? 0 : 1);
