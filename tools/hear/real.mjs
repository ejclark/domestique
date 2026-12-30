#!/usr/bin/env node
/**
 * The hearing test (walk.mjs) with the real reader, in a browser with a microphone that hums: it has to come to its verdict and hear no words.
 *   node tools/hear/real.mjs --out <folder>                this version, built as a deploy builds it
 *   node tools/hear/real.mjs --url <site> --out <folder>   the live page
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRIMARY } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { MIC, must, walk } from './walk.mjs';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null), out = opt('--out') ?? mkdtempSync(join(tmpdir(), 'hear-walk-'));
let url = opt('--url'), home = null;
if (!url) { // this version, built as a deploy builds it, with the real files
  const site = mkdtempSync(join(tmpdir(), 'hear-site-'));
  execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
  home = await serve(site);
  url = home.url;
}
const browser = await launch(findChrome());
try {
  const p = await (await Cdp.open(browser.ws)).page(PRIMARY);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: MIC });
  const got = await walk(p, `${url}hear.html`, { music: false, shot: async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')) });
  must(/\b0 of 12 heard right/.test(got.text), `a hum was taken for words: ${got.text}`);
  console.log(JSON.stringify({ ok: !p.errors.length, errors: p.errors, text: got.text }));
  process.exitCode = p.errors.length ? 1 : 0;
} finally { await browser.stop(); home?.close(); }
