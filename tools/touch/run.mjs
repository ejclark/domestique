#!/usr/bin/env node
/**
 * A real thumb press on the ride buttons, in Chrome on an Android emulator.
 *
 *   node tools/touch/run.mjs                      # this checkout
 *   node tools/touch/run.mjs --root ../old --expect-fail   # the control: a build with the known bug must fail
 *   node tools/touch/run.mjs --out touch-out      # also save a screenshot after each press, and results.json
 *
 * Why not headless Chrome: DevTools touch events skip Android's own long-press handling, so a hold that selected
 * the button's words on the owner's Pixel passed every check (Dec 21). Here `adb shell input` sends the press
 * through Android itself. Needs one booted emulator or phone on adb with Chrome (.github/workflows/thumb-press.yml).
 *
 * Each case opens the page fresh, starts the demo ride, presses one button, and reads what the page saw. Prints one
 * line per case and exits 1 when any fails.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Cdp, serve } from '../e2e/run.mjs';
import { CASES, pressScript, verdict } from './press.mjs';

const CHROME = 'com.android.chrome';
const FLAGS = '_ --disable-fre --no-first-run --no-default-browser-check --remote-allow-origins=*';
const DEVTOOLS_PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Run adb and return its output as text. */
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, timeout: 30000 });

/** Open Chrome past its first-run screens with DevTools forwarded; resolves a DevTools client on its tab. */
async function openChrome() {
  adb('shell', `echo '${FLAGS}' > /data/local/tmp/chrome-command-line`);
  adb('shell', 'am', 'set-debug-app', '--persistent', CHROME);
  try { adb('shell', 'pm', 'grant', CHROME, 'android.permission.POST_NOTIFICATIONS'); } catch { /* older Android has no such permission */ }
  adb('shell', 'am', 'force-stop', CHROME);
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-n', `${CHROME}/com.google.android.apps.chrome.Main`, '-d', 'about:blank');
  adb('forward', `tcp:${DEVTOOLS_PORT}`, 'localabstract:chrome_devtools_remote');
  let last = 'no answer';
  for (let i = 0; i < 60; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${DEVTOOLS_PORT}/json`)).json();
      const tab = tabs.find((t) => t.type === 'page');
      if (tab) return await within(Cdp.open(tab.webSocketDebuggerUrl), 'the DevTools socket');
      last = 'no tab';
    } catch (e) { last = e.message; }
    await sleep(1000);
  }
  throw new Error(`Chrome on the device gave no DevTools tab: ${last}`);
}

/** A promise that gives up, so a frozen page or a lost socket says so instead of hanging the job. */
const within = (p, what, ms = 10000) => Promise.race([p, sleep(ms).then(() => { throw new Error(`no answer in ${ms / 1000} s: ${what}`); })]);

/** Evaluate in the page and return the value. */
async function evaluate(cdp, expression) {
  const r = await within(cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), expression.slice(0, 60));
  if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text}`);
  return r.result.value;
}

/** Wait for a page expression to be truthy. */
async function waitFor(cdp, expression, what, ms = 30000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(200)) {
    try { const v = await evaluate(cdp, expression); if (v) return v; } catch { /* still loading */ }
  }
  throw new Error(`timed out waiting for ${what}`);
}

/**
 * Where the page sits on the screen: tap a blank page and compare the tap with what the page saw, since Chrome
 * doesn't say how tall its address bar is.
 */
async function calibrate(cdp) {
  await within(cdp.send('Page.navigate', { url: `data:text/html,<meta name=viewport content="width=device-width,initial-scale=1"><body style="height:100vh"><script>addEventListener('pointerdown',e=>window.hit={x:e.clientX,y:e.clientY,dpr:devicePixelRatio})</script>` }), 'a blank page');
  await sleep(1500);
  const [w, h] = /(\d+)x(\d+)\s*$/.exec(adb('shell', 'wm', 'size').trim()).slice(1).map(Number);
  const at = { x: Math.round(w / 2), y: Math.round(h / 2) };
  let hit;
  for (let left = 3; !hit; left -= 1) { // a phone that has only just started drops a tap, so tap the same spot again
    adb('shell', 'input', 'tap', String(at.x), String(at.y));
    hit = await waitFor(cdp, 'window.hit', 'the calibration tap', 8000).catch((e) => { if (!left) throw e; });
  }
  return { dpr: hit.dpr, left: at.x - hit.x * hit.dpr, top: at.y - hit.y * hit.dpr };
}

/** Log every event that decides a press, from the moment the finger lands. */
const WATCH = `(() => {
  const log = window.__press = []; const t0 = performance.now();
  for (const ev of ['pointerdown','pointerup','pointercancel','touchcancel','contextmenu','selectstart','click'])
    addEventListener(ev, (e) => log.push({ ev, t: Math.round(performance.now() - t0), on: e.target.id || e.target.closest?.('button')?.id || e.target.nodeName }), true);
  document.addEventListener('selectionchange', () => { const text = String(getSelection()); if (text) log.push({ ev: 'selected', t: Math.round(performance.now() - t0), text }); });
})()`;

/** One case: fresh page, demo ride, one press, what happened. */
async function runCase(cdp, url, c, map, out) {
  await within(cdp.send('Page.navigate', { url: `${url}ride.html?touch=${Date.now()}` }), 'the page');
  await waitFor(cdp, `document.readyState === 'complete' && location.search.includes('touch') && !!document.getElementById('demo')`, 'the page');
  await sleep(1500);
  await evaluate(cdp, `document.getElementById('demo').click()`);
  await waitFor(cdp, `document.body.dataset.riding === 'true'`, 'the demo ride');
  await sleep(2500);
  if (c.paused) { await evaluate(cdp, `document.getElementById('pause').click()`); await sleep(500); }
  const box = await evaluate(cdp, `(() => { const r = document.getElementById('${c.button}')?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
  if (!box) return { ...c, pass: false, why: 'the button is not on the screen', events: [] };
  await evaluate(cdp, WATCH);
  const before = await evaluate(cdp, `document.getElementById('pause').getAttribute('aria-pressed')`);
  const at = { x: Math.round(map.left + box.x * map.dpr), y: Math.round(map.top + box.y * map.dpr) };
  adb('shell', pressScript(at, c, map.dpr));
  await sleep(700);
  if (out) writeFileSync(join(out, `${c.id}.png`), screencap());
  const seen = await evaluate(cdp, `({ events: window.__press ?? [], selection: String(getSelection()), riding: document.body.dataset.riding === 'true', paused: document.getElementById('pause').getAttribute('aria-pressed') })`);
  return { ...c, at, ...seen, ...verdict(c, { ...seen, pausedChanged: seen.paused !== before }) };
}

/** A picture of the whole screen, taken by Android. */
const screencap = () => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6, timeout: 30000 });

/** Command line: run every case, print, exit. */
async function main(argv) {
  const opt = (name) => { const i = argv.indexOf(`--${name}`); return i < 0 ? null : argv[i + 1]; };
  const expectFail = argv.includes('--expect-fail');
  const out = opt('out');
  if (out) mkdirSync(out, { recursive: true });
  const server = await serve(resolve(opt('root') ?? '.'));
  const port = new URL(server.url).port;
  adb('reverse', `tcp:${port}`, `tcp:${port}`);
  const version = /versionName=(\S+)/.exec(adb('shell', 'dumpsys', 'package', CHROME))?.[1];
  console.log(`Android ${adb('shell', 'getprop', 'ro.build.version.release').trim()}, Chrome ${version}, ${resolve(opt('root') ?? '.')}`);
  const cdp = await openChrome();
  // Leaving a ride that is still going asks "leave site?"; say yes, or the next case never loads
  cdp.listeners.push((m) => { if (m.method === 'Page.javascriptDialogOpening') cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
  await within(cdp.send('Page.enable'), 'Page.enable');
  const map = await calibrate(cdp);
  console.log(`page starts ${Math.round(map.top)} px down at ${map.dpr}x`);
  const results = [];
  for (const c of CASES) {
    const r = await runCase(cdp, `http://localhost:${port}/`, c, map, out);
    results.push(r);
    console.log(`${r.pass ? 'pass' : 'FAIL'}  ${r.name}${r.pass ? '' : `: ${r.why}`}`);
    console.log(`      ${r.events.map((e) => `${e.t}ms ${e.ev}${e.text ? ` "${e.text}"` : ''}`).join(', ')}; after: ${r.riding ? (r.paused === 'true' ? 'paused' : 'riding') : 'stopped'}`);
  }
  if (out) writeFileSync(join(out, 'results.json'), JSON.stringify({ chrome: version, map, results }, null, 1));
  cdp.ws.close();
  server.close();
  const stopFails = results.filter((r) => r.button === 'start' && !r.pass).length;
  if (expectFail) {
    console.log(stopFails ? `Control caught: ${stopFails} Stop press(es) failed on the build with the bug, as they must.` : 'CONTROL MISSED: the build with the bug passed, so this check proves nothing.');
    return stopFails ? 0 : 1;
  }
  return results.every((r) => r.pass) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (err) => { console.error(`thumb press: ${err.message}`); process.exit(2); });
}
