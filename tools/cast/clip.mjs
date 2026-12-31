#!/usr/bin/env node
/**
 * The Chromecast test's recording: the lift that cast-tv.html draws live, at the same tempo and from the same place, drawn one picture at a time at 1280 x 720.
 *
 *   node tools/look/ask.mjs run tools/cast/clip.mjs --out "{out}"     the pictures of one rep, on GitHub's machine
 *   node tools/cast/clip.mjs --join <folder with the pictures>        those pictures, three reps long, as src/lifter3d/cast/curl.mp4
 *
 * H.264 High, level 3.1: every Chromecast generation plays up to 4.1 (developers.google.com/cast/docs/media). Our other films say level 5.0.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from '../e2e/run.mjs';
import { open } from '../lifter3d/film.mjs';

const FPS = 30, REP = 5, REPS = 3, W = 1280, H = 720, TO = fileURLToPath(new URL('../../src/lifter3d/cast/curl.mp4', import.meta.url));

/** ffmpeg's words for the join. @param {string} dir @param {string} to */
export const join_ = (dir, to) => ['-v', 'error', '-y', '-stream_loop', `${REPS - 1}`, '-framerate', `${FPS}`, '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '3.1', '-preset', 'veryslow', '-crf', '23',
  '-x264-params', 'aq-mode=3:aq-strength=1.1:deblock=1,1', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', '-an', to];

async function draw(out) {
  mkdirSync(out, { recursive: true });
  const site = await serve(), page = await open(`${site.url}cast-tv.html?film`, W, H, { ready: 'window.filming' });
  try {
    if (!(await page.run('window.man'))) throw new Error('the plain lifter stands there: the full one’s files didn’t come in time');
    for (let i = 0; i < FPS * REP; i++) {
      await page.run(`new Promise((ok) => { still(${i / FPS}); requestAnimationFrame(() => requestAnimationFrame(ok)); }).then(() => true)`);
      writeFileSync(join(out, `${String(i).padStart(4, '0')}.jpg`), Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 })).result.data, 'base64'));
    }
  } finally { await page.close(); site.close(); }
  console.log(`${FPS * REP} pictures`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [flag, dir] = process.argv.slice(2);
  if (flag === '--join') { mkdirSync(resolve(TO, '..'), { recursive: true }); execFileSync('ffmpeg', join_(resolve(dir), TO), { stdio: 'inherit' }); } else if (flag === '--out') await draw(resolve(dir));
  else { console.error('--out <folder> or --join <folder>'); process.exitCode = 2; }
}
