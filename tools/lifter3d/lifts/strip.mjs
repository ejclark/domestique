#!/usr/bin/env node
/**
 * Pictures for a judge of motion.
 *   node tools/lifter3d/lifts/strip.mjs curl out.png [view] [frames]   one whole rep as frames in even steps of time (reads left to right, top to bottom); view: pair, all, side, three, front, back, or close: feet, hands (hands and head)
 *   node tools/lifter3d/lifts/strip.mjs curl out.mp4 [view]            two reps, 30 frames a second
 * Strips are rough (no shadows) and quick; --full draws them as they will be shown. --plant=drift puts a known fault in (plants.js).
 *   node tools/lifter3d/lifts/strip.mjs --blind old.png new.png dir    copies them as X.png and Y.png in a random order; dir/key.txt says which is which
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLifts } from '../../../src/lifter3d/lifts/index.js';
import { liftClock } from '../../../src/lifter3d/lifts/kit.js';

const [a, b, c, d] = process.argv.slice(2).filter((x) => !x.startsWith('--full') && !x.startsWith('--plant=')), planted = process.argv.find((x) => x.startsWith('--plant='))?.slice(8);
if (a === '--blind') {
  const flip = Math.random() < 0.5, dir = d; mkdirSync(dir, { recursive: true });
  copyFileSync(flip ? c : b, join(dir, 'X.png')); copyFileSync(flip ? b : c, join(dir, 'Y.png'));
  writeFileSync(join(dir, 'key.txt'), `X = ${flip ? 'new' : 'old'}, Y = ${flip ? 'old' : 'new'}\n`); console.log(join(dir, 'X.png'), join(dir, 'Y.png'), '(key.txt in the same folder: never show it to the judge)');
} else {
  const began = Date.now(), lift = (await loadLifts([a]))[a], total = liftClock(lift.beat, lift.starts).total, view = c ?? 'pair', n = +(d ?? 12), page = `tools/lifter3d/lifts/page.html?lift=${a}${process.argv.includes('--full') || b.endsWith('.mp4') ? '' : '&rough'}${planted ? `&plant=${planted}` : ''}`;
  const film = (...x) => execFileSync(process.execPath, ['tools/lifter3d/film.mjs', ...x], { stdio: 'inherit' });
  const [w, h] = ['all', 'hands'].includes(view) ? [800, 420] : view === 'pair' ? [640, 460] : [640, 460];
  if (b.endsWith('.mp4')) film(b, page, `shot(T,'${view}')`, '0', String(total * 2), '30', '960', '680');
  else film(b, page, `shot(T,'${view}')`, Array.from({ length: n }, (_, i) => ((i / n) * total).toFixed(3)).join(','), '', '', String(w), String(h));
  console.log(`${b}: ${n} frames in ${((Date.now() - began) / 1000).toFixed(1)} s, ${(total / n).toFixed(2)} s apart, one rep of ${total.toFixed(1)} s`);
}
