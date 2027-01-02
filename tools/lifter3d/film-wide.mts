#!/usr/bin/env node
/**
 * film.mts in slices side by side, joined at the end: the same clip in less than half the time.
 *   node tools/lifter3d/film-wide.mts out.mp4 <page> "<call with T>" from to [w] [h] [slices]
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [out, page, call, a, b, w = '960', h = '540', n = '3'] = process.argv.slice(2), fps = 30, frames = Math.round((Number(b) - Number(a)) * fps), per = Math.ceil(frames / Number(n));
const film = fileURLToPath(new URL('film.mts', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'wide-')), parts = Array.from({ length: +n }, (_, i) => join(dir, `${i}.mp4`));
const run = (c, args) => new Promise<void>((ok, no) => spawn(c, args, { stdio: 'inherit' }).on('close', (code) => (code ? no(new Error(`${c} ended with ${code}`)) : ok())));
try {
  await Promise.all(parts.map((f, i) => run(process.execPath, [film, f, page, call, String(+a + (i * per) / fps), String(+a + Math.min((i + 1) * per, frames) / fps), String(fps), w, h])));
  writeFileSync(join(dir, 'list.txt'), parts.map((f) => `file ${f}\n`).join(''));
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-c', 'copy', out]);
} finally { rmSync(dir, { recursive: true, force: true }); }
