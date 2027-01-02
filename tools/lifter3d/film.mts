#!/usr/bin/env node
/**
 * Films the 3D lifter in headless Chrome, a few frames at a time, then ffmpeg joins them. A picture that comes back is drawn once.
 *   node tools/lifter3d/film.mts out.mp4 "/tools/lifter3d/page.html" "shot(T,'three')" 0 4 [30] [w] [h] [--jobs 4] [--loop 4.3] [--draft]
 *   node tools/lifter3d/film.mts out.png  <page> "<call with T>" t1,t2,...
 * --loop s   the picture repeats every s seconds: those frames are drawn once and used again
 * --draft    640 x 360 at 15 frames a second, for judging motion and layout; never for judging the look
 * --jobs n   how many Chromes (default 1: with no graphics card one already uses every core, so more is slower). Prints how long each part took.
 */
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, findChrome } from '../e2e/run.mts';

/** The plain arguments and the --flags of a command line, apart. */
export function options(argv) {
  const flags: Loose = {}, rest = [];
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--draft') flags.draft = true; else if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = +argv[++i]; else rest.push(argv[i]); }
  return { rest, flags };
}
/** Which frames must really be drawn, and which drawn frame each frame of the clip shows. */
export function frames(a, b, fps, loop = 0) {
  const n = Math.max(1, Math.round((b - a) * fps - 1e-6)), again = loop ? Math.round(loop * fps) : 0, whole = again && Math.abs(again / fps - loop) < 1e-3;
  const uses = Array.from({ length: n }, (_, f) => (whole ? f % again : f)), draw = uses.filter((f, i) => f === i);
  return { n, uses, draw, times: draw.map((f) => +(a + f / fps).toFixed(4)) };
}
/** One Chrome with the page open and ready. run(js) answers its value. before: a script put in the page before its own; ready: what is true once it can be used; flags: more for Chrome; first(send): what to set before the page is asked for; heard(event): everything Chrome tells. */
export async function open(url, w, h, { before = '', ready = 'window.ready', flags = [], first = null, heard = null }: { before?: string, ready?: string, flags?: string[], first?: (send: (method: string, params?: object) => Promise<Loose>) => Promise<unknown>, heard?: (event: Loose) => void } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'film-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${w},${h}`, ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  // a run that is stopped halfway takes its Chrome with it: ones left behind go on eating the machine
  const gone = () => chrome.kill('SIGKILL'); process.once('exit', gone); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => process.exit(1));
  const socket = await new Promise<string>((ok) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); });
  const base = socket.replace('ws', 'http').replace(/\/devtools.*/, ''), tab = await (await fetch(`${base}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
  let id = 0; const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (!m.id) heard?.(m); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.error(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type !== 'debug') console.error('page:', ...m.params.args.map((x) => x.value ?? x.description)); };
  let over = false; ws.onclose = () => { if (!over) { console.error('film: Chrome stopped by itself (out of memory?); nothing was written'); process.exit(1); } };
  const send = (method: string, params: object = {}) => new Promise<Loose>((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const close = async () => { over = true; ws.close(); chrome.kill(); await new Promise<void>((ok) => (chrome.exitCode === null && chrome.signalCode === null ? chrome.on('close', ok) : ok())); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); };
  try {
    await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
    if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    if (first) await first(send);
    await send('Page.navigate', { url });
    for (let n = 0; ; n++) { if (await run(`!!(${ready})`)) break; if (n > 600) throw new Error('the page never got ready'); await new Promise((ok) => setTimeout(ok, 50)); }
  } catch (e) { await close(); throw e; }
  return { run, send, close };
}
const STACK = 4; // frames asked for in one go: less waiting between them

/** Draws `call` at each time with `jobs` Chromes and writes <dir>/<i>.jpg or .png. Answers what a page returned instead of a picture. */
export async function drawAll({ page, call, times, w, h, dir, kind = 'jpeg', jobs = 1 }) {
  const site = await serve(), said = [], next = { i: 0 }, many = Math.max(1, Math.min(jobs, Math.ceil(times.length / 2)));
  let names = null, same = [], todo = []; // a page may name its pictures (nameOf): the same name is drawn once
  const one = async () => {
    const tab = await open(site.url + page.replace(/^\//, ''), w, h);
    try {
      names ??= tab.run(`${kind !== "png"} && window.nameOf ? JSON.stringify(${JSON.stringify(times)}.map(nameOf)) : null`).then((n) => { const list = n ? JSON.parse(n) : null; same = times.map((_, i) => (list ? list.indexOf(list[i]) : i)); todo = same.map((_, i) => i).filter((i) => same[i] === i); });
      await names;
      while (next.i < todo.length) {
        const which = todo.slice(next.i, next.i += STACK), mine = which.map((i) => times[i]);
        const got = JSON.parse(await tab.run(`(async()=>{const out=[];for(const T of ${JSON.stringify(mine)}){const r=await (${call});out.push(r&&r!==true?{said:r}:document.querySelector('canvas').toDataURL('image/${kind}',0.94));}return JSON.stringify(out)})()`));
        got.forEach((v, k) => { if (v.said) said.push(v.said); else writeFileSync(join(dir, `${which[k]}.${kind === 'png' ? 'png' : 'jpg'}`), Buffer.from(v.split(',')[1], 'base64')); });
      }
    } finally { await tab.close(); }
  };
  try { await Promise.all(Array.from({ length: many }, one)); } finally { site.close(); }
  same.forEach((f, i) => { if (f !== i && !said.length) copyFileSync(join(dir, `${f}.${kind === 'png' ? 'png' : 'jpg'}`), join(dir, `${i}.${kind === 'png' ? 'png' : 'jpg'}`)); });
  return Object.assign(said, { drawn: todo.length });
}

if (process.argv[1]?.endsWith('film.mts')) {
  const { rest, flags } = options(process.argv.slice(2));
  const [out, page, call, a, b, fps = flags.draft ? '15' : '30', w = flags.draft ? '640' : '1280', h = flags.draft ? '360' : '720'] = rest;
  const dir = mkdtempSync(join(tmpdir(), 'frames-')), began = Date.now();
  try {
    if (out.endsWith('.png')) {
      const times = a.split(',').map(Number), size = [b && !Number.isNaN(+b) && rest.length > 6 ? rest[6] : w, h];
      for (const s of await drawAll({ page, call, times, w: size[0], h: size[1], dir, kind: 'png', jobs: flags.jobs ?? 1 })) console.log(JSON.stringify(s));
      const cols = times.length > 4 ? 3 : 2;
      if (times.length > 1) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, '%d.png'), '-vf', `scale=${Math.min(+size[0], 960)}:-1,tile=${cols}x${Math.ceil(times.length / cols)}`, '-frames:v', '1', out]);
      else copyFileSync(join(dir, '0.png'), out);
    } else {
      const f = frames(+a, +b, +fps, flags.loop); const { drawn: made } = await drawAll({ page, call, times: f.times, w, h, dir, jobs: flags.jobs });
      const drawn = Date.now(), at = new Map(f.draw.map((x, i) => [x, i]));
      writeFileSync(join(dir, 'list.txt'), f.uses.map((x) => `file '${at.get(x)}.jpg'\nduration ${1 / fps}`).join('\n'));
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-r', fps, '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-r', fps, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', flags.draft ? 'veryfast' : 'medium', '-movflags', '+faststart', out]);
      console.log(JSON.stringify({ out, seconds: +(f.n / fps).toFixed(2), frames: f.n, drawn: made, drawSec: +((drawn - began) / 1000).toFixed(1), joinSec: +((Date.now() - drawn) / 1000).toFixed(1), jobs: flags.jobs ?? 1 }));
    }
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
}
