#!/usr/bin/env node
/**
 * The films of the lifts that go round for ever (src/lift-loop.js): one whole rep at a set's own pace, from the far end round to the far end again.
 *   node tools/lifter3d/loops.mjs --only row,split-squat --out <dir>     the pictures, on GitHub's machine: node tools/look/ask.mjs run tools/lifter3d/loops.mjs --only row --out "{out}"
 *   node tools/lifter3d/loops.mjs --from <dir>                           here, with ffmpeg: films, stills and index.js out of the pictures in <dir>/<name>/
 *   ... --outfit bare      him with nothing on top, kept in loops/bare/; without it he wears the tank. A phone only fetches the one that was chosen
 *   ... --hand chalk       the marks beside him in chalk (src/lifter3d/chalk.js), as the live lifter draws them: only to compare. The films are in light (light-line.js)
 *   node tools/lifter3d/loops.mjs --check                                names the films that no longer show what he does (a test asks the same)
 * A film begins on the third rep, when the light runs as it will every time, and one picture more than the round is taken: the first
 * of the next one. How far that one is from the first is the seam; --from refuses a film whose seam is bigger than the step between any two neighbors at rest.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { rmSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moveFor } from '../../src/strength/technique.js';
import { LIGHT, LIGHTS } from '../../src/lifter3d/light-line.js';
import { SPOTS, OPENS } from '../../src/lifter3d/spots.js';
import { names, whom } from './stills.mjs';
import { TOPS } from '../../src/lifter3d/outfits.js';
import { anglesOf, seenFrom, STANDS, BEFORE } from './angles.js';

export const SIZE = 1080, FPS = 60;
const HOLD = 0.5, LB = 20, DIR = fileURLToPath(new URL('../../src/lifter3d/loops/', import.meta.url)), dirOf = (outfit) => (outfit === 'tank' ? DIR : join(DIR, outfit));
/** What there is, and what it says to someone who can't see it. */
export const FILMS = {
  'row-angles': { lift: 'row', angles: ['front', 'side'], says: 'One-arm row, going round: one rep from the front, the elbow close to the ribs, then one from the side, the weight back and up and the elbow level with the back.' },
  'split-squat-angles': { lift: 'split-squat', angles: ['front', 'side'], says: 'Split squat, going round: one rep from the front, each foot under its own hip, then one from the side, the back knee under the hip.' },
};
/** Only its first picture is kept: the other side, standing beside the film's own still on a device that asks for less motion. */
export const STILLS = { 'row-side': { lift: 'row', at: 0.25 }, 'split-squat-side': { lift: 'split-squat', at: 0.65 } }; // at: seconds into the rep: on his way, or no light would run
/** Tried, or for a page that will ask: filmed by name (view: 'front'; plain: no chalk), and no test asks for them. */
export const TRIALS = {
};
const KEPT = { ...FILMS, ...STILLS }, filmOf = (key) => KEPT[key] ?? TRIALS[key];
/** Seconds: one round, and where in the rep it begins: at the far end, in the middle of the stop there, a moment before he turns back. A round from two sides is a lesson: it begins where the rep does. */
export function roundOf(lift, angles = null) { const { tempo: { down, up }, starts } = moveFor(lift); return { sec: angles ? +anglesOf({ down, up, hold: HOLD }, angles).sec.toFixed(4) : down + up + 2 * HOLD, from: angles ? -BEFORE : (starts === 'bottom' ? up : down) + HOLD / 2 - 0.05 }; }
/** What a view is called on the picture. */
const CALLED = { front: 'From the front', side: 'From the side' };
/** What a film shows, as a short name: another name, another film. */
export async function nameOf(keys, outfit = 'tank') {
  const poses = await names([...new Set(keys.map((k) => KEPT[k].lift))], outfit);
  return Object.fromEntries(keys.map((k) => { const f = KEPT[k]; return [k, createHash('sha256').update(JSON.stringify([poses[f.lift], roundOf(f.lift, f.angles), f.angles ? [f.angles, STANDS] : f.view ?? null, f.plain ? SPOTS[f.lift]?.main : [OPENS[f.lift], LIGHT, f.angles ? LIGHTS[f.lift] : LIGHTS[f.lift]?.[f.view ?? 'side'], f.at ?? null], SIZE, FPS, 'the floor runs on'])).digest('hex').slice(0, 12)]; }));
}
export async function stale(outfit = 'tank') { const { LOOPS, SIDES } = await import('../../src/lifter3d/loops/index.js'), then = { ...LOOPS, ...SIDES }, now = await nameOf(Object.keys(KEPT), outfit); return Object.keys(KEPT).filter((k) => then[k]?.shows[outfit] !== now[k] || (STILLS[k] ? ['webp'] : ['mp4', 'webp']).some((e) => !existsSync(join(dirOf(outfit), `${k}.${e}`)))); }

/** Which pictures of a film: all, or --frames 0-119,240-300. A look keeps 60 MB, some 340 pictures, so a longer film is asked for in parts. */
const some = (n, asked) => { const all = Array.from({ length: n + 1 }, (_, i) => i); if (!asked) return all; const parts = asked.split(',').map((x) => x.split('-').map(Number)); return all.filter((i) => parts.some(([a, b = a]) => i >= a && i <= b)); };
async function shoot(keys, out, asked, outfit, hand) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mjs'), import('./film.mjs')]), site = await serve();
  try {
    for (const key of keys) {
      const f = filmOf(key), { sec, from: begins } = roundOf(f.lift, f.angles), from = f.at ?? begins, n = Math.round(sec * FPS), dir = join(out, key), words = []; mkdirSync(dir, { recursive: true });
      const tab = await open(`${site.url}tools/lifter3d/around.html?lift=${f.lift}&lb=${LB}&outfit=${outfit}${whom()}&loop&quality=film&room=0.05,0.05,0.07,0.05${f.plain ? '' : '&draws'}${hand === 'chalk' ? '' : '&light'}${f.view ? `&views=${f.view}@0` : ''}${f.angles ? `&angles=${f.angles}` : ''}${process.argv.includes('--cut') ? '&cut' : ''}`, SIZE, SIZE);
      try { for (const i of some(n, asked)) { const p = JSON.parse(await tab.run(`loopPicture(${2 * sec + from + i / FPS})`)); words.push([i, p.said]); writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(p.jpg.split(',')[1], 'base64')); } } finally { await tab.close(); }
      writeFileSync(join(dir, `words-${words[0][0]}.json`), JSON.stringify(words)); console.log(`${key}: ${n + 1}`);
    }
  } finally { site.close(); }
}

/** When each word stands there: from its first picture to its last, over the end of the round if need be. least: seconds; what is up for less is a mark on its way out, not a word to read. */
export function wordsOf(said, fps = FPS, least = 0.6) {
  const n = said.length, out = [];
  for (const text of new Set(said.filter(Boolean).map((s) => s.text))) {
    const on = said.map((s) => s?.text === text), begins = on.every(Boolean) ? [0] : on.flatMap((x, k) => (x && !on[(k + n - 1) % n] ? [k] : []));
    for (const k of begins) {
      let last = 0; while (last < n && on[(k + last) % n]) last++; if (last < least * fps) continue;
      const mine = Array.from({ length: last }, (_, m) => said[(k + m) % n]), { at } = mine.reduce((a, b) => (b.show > a.show ? b : a));
      out.push({ text, x: +at[0].toFixed(3), y: +at[1].toFixed(3), from: +(k / fps).toFixed(3), to: +(((k + last) % n) / fps).toFixed(3) });
    }
  }
  return out;
}
/** How different two pictures are, 0..255: the mean over the picture. */
const apart = (a, b) => +/YAVG=([\d.]+)/.exec(execFileSync('ffmpeg', ['-v', 'error', '-i', a, '-i', b, '-filter_complex', 'blend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { encoding: 'utf8' }))[1];

/** What stood beside him in each picture, out of the parts; a folder from before there were parts has one list. */
function saidIn(dir, n) { const said = Array(n).fill(null); for (const file of readdirSync(dir).filter((x) => /^words.*json$/.test(x))) JSON.parse(readFileSync(join(dir, file), 'utf8')).forEach((x, i) => { const [k, v] = Array.isArray(x) ? x : [i, x]; if (k < n) said[k] = v; }); return said; }
async function join_(from, outfit) {
  const DIR = dirOf(outfit);
  const { LOOPS, SIDES } = await import('../../src/lifter3d/loops/index.js'), keys = readdirSync(from).filter((k) => KEPT[k]), shows = await nameOf(keys, outfit), all = { ...LOOPS, ...SIDES }; mkdirSync(DIR, { recursive: true });
  for (const key of keys) {
    // both ends of the film are kept near the picture itself (zones), or the grain of the dark room would blink once a round
    const f = KEPT[key], { sec, from: begins } = roundOf(f.lift, f.angles), n = Math.round(sec * FPS), dir = join(from, key), pic = (i) => join(dir, `${String(i).padStart(4, '0')}.jpg`), whole = !STILLS[key];
    if (whole) { const seam = apart(pic(n), pic(0)), step = apart(pic(1), pic(0)), most = apart(pic((n >> 2) + 1), pic(n >> 2)); console.log(`${key}: seam ${seam}, a step at rest ${step}, a step on the move ${most}`); if (seam > Math.max(step * 2, 0.15)) throw new Error(`${key}: the round doesn't close`); } // a still has no round: its first two pictures are enough (--frames 0-1)
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', `${FPS}`, '-i', join(dir, '%04d.jpg'), '-frames:v', `${n}`, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '22', '-x264-params', `aq-mode=3:aq-strength=1.1:deblock=1,1:zones=0,1,q=13/${n - 6},${n - 1},q=13`, '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'crop=iw-8:ih-8:4:0,scale=iw+8:ih+8:flags=lanczos:out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', '-an', join(DIR, `${key}.mp4`)]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(DIR, `${key}.mp4`), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', join(DIR, `${key}.webp`)]); // out of the film itself: the same colors, so nothing changes as it begins
    if (STILLS[key]) { rmSync(join(DIR, `${key}.mp4`)); all[key] = { shows: { ...all[key]?.shows, [outfit]: shows[key] } }; continue; }
    all[key] = { sec, says: f.says, words: wordsOf(saidIn(dir, n)), ...(f.angles && { views: seenFrom({ ...moveFor(f.lift).tempo, hold: HOLD }, f.angles, begins).map(({ view, ...when }) => ({ text: CALLED[view], ...when })) }), shows: { ...all[key]?.shows, [outfit]: shows[key] } };
  }
  const kept = (which) => Object.fromEntries(Object.keys(which).filter((k) => all[k]).map((k) => [k, all[k]]));
  writeFileSync(join(dirOf('tank'), 'index.js'), `/** Written by tools/lifter3d/loops.mjs: what each film shows, how long its round is, and the words that stand on it. */\nexport const LOOPS = ${JSON.stringify(kept(FILMS), null, 1)};\n/** The other side as a still, for less motion. */\nexport const SIDES = ${JSON.stringify(kept(STILLS), null, 1)};\n`);
}

if (process.argv[1]?.endsWith('loops.mjs')) {
  const args = process.argv.slice(2), opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null), outfit = opt('--outfit') ?? 'tank';
  if (opt('--from')) await join_(opt('--from'), outfit); else if (opt('--out')) await shoot((opt('--only') ?? Object.keys(KEPT).join()).split(','), opt('--out'), opt('--frames'), outfit, opt('--hand'));
  else { const old = (await Promise.all(Object.keys(TOPS).map(async (o) => (await stale(o)).map((k) => `${k} (${o})`)))).flat(); console.log(old.length ? `out of date: ${old.join(', ')}` : 'every film shows what he does'); process.exitCode = old.length ? 1 : 0; }
}
