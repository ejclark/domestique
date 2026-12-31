#!/usr/bin/env node
/** Is it the page or the judge? One switch of one version, pressed in five ways, and every change it keeps. node tools/look/ask.mjs run tools/access-trial/probe.mjs --cell b1 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { PIXEL_6 } from '../e2e/devices.mjs';
import { pause } from '../access/keys.mjs';
import { build } from './build.mjs';
const cell = process.argv[process.argv.indexOf('--cell') + 1], dir = join(mkdtempSync(join(tmpdir(), 'probe-')), 'dist');
console.log((await build(fileURLToPath(new URL(`./cells/${cell}`, import.meta.url)), dir)).words);
const site = await serve(dir), b = await launch(findChrome()), cdp = await Cdp.open(b.ws);
for (const device of [{ ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: 813, deviceScaleFactor: 1 } }, undefined]) for (const [way, at] of [['mouse', 0.5], ['mouse', 0.95], ['mouse', 0.1], ['touch', 0.5], ['touch', 0.95], ['click()', 0]]) {
  const p = await cdp.page(device);
  await p.go(site.url); await p.waitFor(`document.readyState === 'complete' && document.body.innerText.includes('Supersets')`, 'the page'); await pause(600);
  await p.evaluate(`window.__log = []; { const was = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { window.__log.push(JSON.parse(v).supersets); return was.call(this, k, v); }; } for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'change']) document.addEventListener(t, (e) => window.__log.push(t + ':' + e.target.localName + (e.isTrusted ? '' : '*')), true);`);
  const r = await p.evaluate(`(() => { const e = [...document.querySelectorAll('label')].find((x) => /Supersets/.test(x.textContent)); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
  const x = r.x + r.w * at, y = r.y + r.h / 2; await pause(200);
  if (way === 'mouse') for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type: t, x, y, button: t === 'mouseMoved' ? 'none' : 'left', buttons: t === 'mousePressed' ? 1 : 0, clickCount: t === 'mouseMoved' ? 0 : 1 });
  else if (way === 'touch') { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await pause(60); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else await p.evaluate(`[...document.querySelectorAll('label')].find((x) => /Supersets/.test(x.textContent)).click()`);
  await pause(600);
  console.log(`${device ? 'phone' : 'desk'} ${way} at ${at}: ${JSON.stringify(await p.evaluate('window.__log'))} on now: ${await p.evaluate(`document.querySelectorAll('input[role=switch]')[1]?.checked`)}`);
  await p.close();
}
cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
