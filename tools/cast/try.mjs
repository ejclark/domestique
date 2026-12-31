#!/usr/bin/env node
/**
 * The Chromecast test's TV page, run to its end in a computer's Chrome at TV size, then again with the processor slowed. It shows that the page works and
 * how it reads. It says nothing of a Chromecast: GitHub's machine has no graphics chip, so its processor draws the 3D.
 *
 *   node tools/look/ask.mjs run tools/cast/try.mjs --out "{out}"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { deviceOf } from '../look/shots.mjs';

const RUNS = [['1920x1080', 1], ['1280x720', 1], ['1920x1080', 4]];

const out = resolve(process.argv[process.argv.indexOf('--out') + 1]), site = await serve(), said = [];
mkdirSync(out, { recursive: true });
for (const [size, slower] of RUNS) {
  const chrome = await launch(findChrome(), { solid: true }), cdp = await Cdp.open(chrome.ws), p = await cdp.page(deviceOf(size)), name = `${size}-${slower}x`;
  const shot = async (what) => writeFileSync(join(out, `${name}-${what}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  const on = (what) => `document.body?.dataset.on === '${what}'`;
  try {
    if (slower > 1) await p.send('Emulation.setCPUThrottlingRate', { rate: slower });
    await p.go(`${site.url}cast-tv.html`);
    await p.waitFor(`${on('live')} || ${on('clip')} || ${on('done')}`, 'the first run', 120000); await new Promise((ok) => setTimeout(ok, 6000)); await shot('live');
    await p.waitFor(`${on('clip')} || ${on('done')}`, 'the clip', 120000); await new Promise((ok) => setTimeout(ok, 5000)); await shot('clip');
    await p.waitFor(on('done'), 'the end', 120000); await shot('done');
    said.push({ size, slower, ...await p.evaluate('window.castTest'), head: await p.evaluate(`document.getElementById('head').textContent`), errors: p.errors });
  } catch (e) { said.push({ size, slower, failed: e.message, errors: p.errors }); process.exitCode = 1; await shot('stuck').catch(() => {}); }
  chrome.stop?.(); chrome.close?.(); chrome.kill?.();
}
site.close(); writeFileSync(join(out, 'try.json'), JSON.stringify(said, null, 1)); console.log(JSON.stringify(said, null, 1));
