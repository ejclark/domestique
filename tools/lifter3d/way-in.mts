#!/usr/bin/env node
/**
 * The way into a lift as single pictures (way-in.html), for GitHub's machine; join them where there is an ffmpeg.
 *   node tools/look/ask.mts run tools/lifter3d/way-in.mts --out "{out}" [--query "view=side"] [--at 1,2.5 | --fps 30] [--size 1280x720] [--tabs 4]
 *   ... --page move.html --query "move=hip-hold"      a gentle move of a rest instead (src/lifter3d/moves)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';

/** The moments asked for: a list, or every frame up to `total`. */
export const moments = ({ at, fps = 30, total }: { at?: string, fps?: number, total: number }): number[] => (at ? at.split(',').map(Number) : Array.from({ length: Math.floor(total * fps) }, (_, i) => +(i / fps).toFixed(4)));

async function main(argv) {
  const opt = (f, or?) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), out = opt('--out'), [w, h] = opt('--size', '1280x720').split('x').map(Number), site = await serve(); mkdirSync(out, { recursive: true });
  let list = null, next = 0; const began = Date.now();
  const one = async () => {
    const tab = await open(`${site.url}tools/lifter3d/${opt('--page', 'way-in.html')}?${opt('--query', '')}`, w, h);
    try { list ??= moments({ at: opt('--at'), fps: +opt('--fps', 30), total: await tab.run('window.total') }); while (next < list.length) { const i = next++; writeFileSync(join(out, `${String(i).padStart(4, '0')}.jpg`), Buffer.from((await tab.run(`picture(${list[i]})`)).split(',')[1], 'base64')); } } finally { await tab.close(); }
  };
  try { await Promise.all(Array.from({ length: +opt('--tabs', 3) }, one)); } finally { site.close(); }
  console.log(`${list.length} pictures, ${Math.round((Date.now() - began) / 1000)} s`);
}
if (process.argv[1]?.endsWith('way-in.mts')) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
