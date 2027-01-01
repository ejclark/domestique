#!/usr/bin/env node
/**
 * A moment of a workout as a clip, at the TV's size, from the page itself: what moves can't be judged from a picture. The clock is
 * turned by hand (tools/rehearse/world.ts), so every frame is there however slow the machine is.
 *
 *   node tools/critic/film.mts --root <checkout> --out clip.mp4 --moment set|rest|bench [--seconds 16] [--size 1920x1080] [--css "rules to add"]
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch } from '../e2e/run.mts';
import { SIZES, hands, open } from './states.mts';
import { laptop } from './walk.mts';

const FPS = 12;
const a = process.argv.slice(2);
const opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const screen = `document.getElementById('live').dataset`;

/** Up to the moment the clip begins. */
const TO = {
  async set(h) { await h.toLift(/squat/i); await h.until(`${screen}.count === 'follow'`, 40); await h.run(34); },
  async rest(h) {
    for (let n = 0; n < 60 && !(await h.is(`${screen}.screen === 'rest' && /bench press/i.test(document.getElementById('next').textContent)`)); n += 1) {
      if (await h.is(`${screen}.screen === 'set'`)) { await h.until(`${screen}.count === 'finished'`, 100); await h.run(1); await h.say('done'); } else if (await h.is(`${screen}.held === 'true'`)) await h.say('ready'); else { await h.tap('skip'); await h.run(2); }
    }
    await h.run(3);
  },
  async bench(h) { await h.toLift(/bench press/i); await h.run(1); },
};

const site = await laptop(resolve(opt('--root', '.')), { practice: false });
const browser = await launch(findChrome());
const cdp = await Cdp.open(browser.ws);
const dir = mkdtempSync(join(tmpdir(), 'film-'));
try {
  const [width, height] = opt('--size', '1920x1080').split('x').map(Number);
  const device = { ...SIZES.tv, metrics: { ...SIZES.tv.metrics, width, height } };
  const p = await open(cdp, site.url, { device, now: Date.UTC(2027, 0, 4, 15), path: 'strength.html?look=easy' });
  const h = hands(p, true);
  await h.tap('start'); await h.run(3);
  await h.press('#ask-box button:nth-of-type(1)');
  await h.run(12); await h.say('start light'); await h.run(12); await h.say('ready');
  await TO[opt('--moment', 'set')](h);
  if (opt('--css')) await p.evaluate(`document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(opt('--css'))} }))`);
  const many = Number(opt('--seconds', 16)) * FPS;
  for (let n = 0; n < many; n += 1) {
    await p.evaluate(`rehearsal.run(${1000 / FPS})`);
    await p.evaluate('looker.loaded()');
    writeFileSync(join(dir, `${String(n).padStart(4, '0')}.jpg`), Buffer.from((await p.shot({ format: 'jpeg', quality: 88 })).data, 'base64'));
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', resolve(opt('--out'))]);
  console.log(`${opt('--out')}: ${many} frames`);
} finally { await browser.stop(); site.close(); rmSync(dir, { recursive: true, force: true }); }
process.exit(0);
