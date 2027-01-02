#!/usr/bin/env node
/**
 * The phone test (walk.mts) with the real reader, a computer voice and the real lifter: what it hears, how fast, and how much memory the page takes. On GitHub's machine: node tools/look/ask.mts run tools/hear/real.mts --out "{out}"
 *   node tools/hear/real.mts --out <folder>                this version, built as a deploy builds it
 *   node tools/hear/real.mts --url <site> --out <folder>   the live page
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRIMARY } from '../e2e/devices.mts';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { COACH } from '../../src/hear-lines.ts';
import { LINES, mic, must, walk } from './walk.mts';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null), out = opt('--out') ?? mkdtempSync(join(tmpdir(), 'hear-walk-'));
let url = opt('--url'), home = null;
if (!url) { // this version, built as a deploy builds it, with the real files
  const site = mkdtempSync(join(tmpdir(), 'hear-site-'));
  execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
  home = await serve(site);
  url = home.url;
}
/** Each line in a computer voice, as a phone's microphone would bring it. */
function voices() {
  const dir = mkdtempSync(join(tmpdir(), 'hear-voice-')), f = join(dir, 'a.wav');
  execFileSync('sudo', ['apt-get', 'update', '-qq']);
  execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils']);
  return Object.fromEntries([...LINES, ...COACH].map((l) => { execFileSync('pico2wave', ['-l', 'en-US', '-w', f, l]); return [l, readFileSync(f).toString('base64')]; }));
}
const browser = await launch(findChrome(), { solid: true });
try {
  const p = await (await Cdp.open(browser.ws)).page(PRIMARY);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: mic(voices()) });
  const rss = () => execFileSync('ps', ['-axo', 'rss=,args=']).toString().split('\n').filter((l) => /type=renderer/.test(l)).reduce((m, l) => Math.max(m, Number(l.trim().split(/\s+/)[0]) / 1024), 0), mb: Record<string, number> = {};
  const got = await walk(p, `${url}hear.html?lifter=3d-any`, { shot: async (name) => { mb[name] = Math.round(rss()); writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); } });
  const sum = { ok: !p.errors.length, errors: p.errors, pageMb: mb, text: got.text, report: got.report };
  writeFileSync(join(out, 'got.json'), JSON.stringify(sum, null, 1));
  console.log(JSON.stringify(sum));
  must(got.report.alone >= 8, 'a clear computer voice was not heard');
  process.exitCode = p.errors.length ? 1 : 0;
} finally { await browser.stop(); home?.close(); }
