#!/usr/bin/env node
/**
 * Films the 3D lifter: one page in headless Chrome, a call a frame, straight to ffmpeg or to stills.
 *   node tools/lifter3d/film.mjs out.mp4 "/tools/lifter3d/page.html" "shot(T,'three')" 0 4 [30] [w] [h]
 *   node tools/lifter3d/film.mjs out.png  <page> "<call with T>" t1,t2,...
 */
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, findChrome } from '../e2e/run.mjs';

const [out, page, call, a, b, fps = '30', w = '1280', h = '720'] = process.argv.slice(2);
const site = await serve(), dir = mkdtempSync(join(tmpdir(), 'film-'));
const chrome = spawn(findChrome(), ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${w},${h}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const socket = await new Promise((ok) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); });
const base = socket.replace('ws', 'http').replace(/\/devtools.*/, ''), tab = await (await fetch(`${base}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
let id = 0; const wait = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.error(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type !== 'debug') console.error('page:', ...m.params.args.map((x) => x.value ?? x.description)); };
const send = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
try {
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: site.url + page.replace(/^\//, '') });
  for (let n = 0; ; n++) { if (await run('!!window.ready')) break; if (n > 300) throw new Error('the page never got ready'); await new Promise((ok) => setTimeout(ok, 100)); }
  const shot = async (t) => { const v = await run(`(async()=>{const r=await (${call.replace(/\bT\b/g, t)}); if(r&&r!==true)return JSON.stringify(r); return document.querySelector('canvas').toDataURL('${out.endsWith('.mp4') ? 'image/jpeg' : 'image/png'}',0.94)})()`); return v; };
  if (out.endsWith('.png')) { const ts = a.split(','); for (const [i, t] of ts.entries()) { const v = await shot(t); if (!v.startsWith('data:')) { console.log(v); continue; } writeFileSync(ts.length > 1 ? join(dir, `${i}.png`) : out, Buffer.from(v.split(',')[1], 'base64')); }
    if (ts.length > 1) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, '%d.png'), '-vf', `scale=${Math.min(+w, 960)}:-1,tile=${ts.length > 4 ? 3 : 2}x${Math.ceil(ts.length / (ts.length > 4 ? 3 : 2))}`, '-frames:v', '1', out]);
  } else {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', fps, '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = 0; f < (b - a) * fps; f++) { const v = await shot((+a + f / fps).toFixed(4)); if (!ff.stdin.write(Buffer.from(v.split(',')[1], 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok)); }
    ff.stdin.end(); await new Promise((ok) => ff.on('close', ok));
  }
} finally { ws.close(); chrome.kill(); await new Promise((ok) => chrome.on('close', ok)); site.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
