#!/usr/bin/env node
/**
 * Pictures of a lift from any side, with what is drawn beside him (around.html), as single frames: join them where there is an ffmpeg.
 *   node tools/lifter3d/around.mjs --out <dir> --shots '<name>|<what follows the ? of around.html>|<from-to@fps or t1,t2,..>[|WxH];<the next>'
 * Made for GitHub's machine (tools/look): node tools/look/ask.mjs run tools/lifter3d/around.mjs --out "{out}" --shots "..."
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

/** Which moments a shot asks for: "0-8@15" or "1,2.5". */
export const timesOf = (s) => { const m = /^([\d.]+)-([\d.]+)@(\d+)$/.exec(s); if (!m) return s.split(',').map(Number); const [a, b, f] = m.slice(1).map(Number); return Array.from({ length: Math.round((b - a) * f) }, (_, i) => +(a + i / f).toFixed(4)); };

async function main(argv) {
  const opt = (f) => argv[argv.indexOf(f) + 1], out = opt('--out'), site = await serve(); mkdirSync(out, { recursive: true });
  try {
    await Promise.all(opt('--shots').split(';').map(async (one) => {
      const [name, query, when, size = '960x540'] = one.split('|'), [w, h] = size.split('x').map(Number), tab = await open(`${site.url}tools/lifter3d/around.html?${query}`, w, h), times = timesOf(when);
      try { for (const [i, T] of times.entries()) writeFileSync(join(out, `${name}-${String(i).padStart(4, '0')}.jpg`), Buffer.from((await tab.run(`picture(${T})`)).split(',')[1], 'base64')); } finally { await tab.close(); }
      console.log(`${name}: ${times.length}`);
    }));
  } finally { site.close(); }
}
if (process.argv[1]?.endsWith('around.mjs')) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
