#!/usr/bin/env node
/** Probe (issue 209), taken out again: the ride bar's slid holds while this process stands still for 2 s right after the finger comes down; before, after, and with the app broken on purpose. */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { PRIMARY } from '../e2e/devices.mjs';
import { rideBarScenario } from '../e2e/ride-bar.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const now = readFileSync(join(root, 'tools/e2e/ride-bar.mjs'), 'utf8'), was = now.replace("touch('touchStart', [from]), touch('touchMove', [slide])];", "touch('touchStart', [from])]; await wait(150); going.push(touch('touchMove', [slide]));");
if (now === was) throw new Error('no old way to compare with');
writeFileSync(join(root, 'tools/e2e/ride-bar-was.mjs'), was);
const { rideBarScenario: old } = await import(pathToFileURL(join(root, 'tools/e2e/ride-bar-was.mjs')).href);
const planted = (change) => { const site = join(mkdtempSync(join(tmpdir(), 'slide-')), 'site'); cpSync(root, site, { recursive: true, filter: (f) => !/\/(\.git|node_modules)(\/|$)/.test(f) }); const f = join(site, 'src/start-stop.js'), a = readFileSync(f, 'utf8'), b = change(a); if (a === b) throw new Error('nothing planted'); writeFileSync(f, b); return site; };
const RUNS = [
  ...[1, 2, 3].map(() => ['before', old, root]), ...Array.from({ length: 7 }, () => ['after', rideBarScenario, root]),
  ['after, a slide never lets go', rideBarScenario, planted((s) => s.replace("if (mine(e) && slipped(btn, e)) letGo();", ''))],
  ['after, a slide counts only 400 px off', rideBarScenario, planted((s) => s.replace('SLIP_PX = 40;', 'SLIP_PX = 400;'))],
  ['after, a roll of 20 px lets go', rideBarScenario, planted((s) => s.replace('SLIP_PX = 40;', 'SLIP_PX = 10;'))],
];
const one = async ([what, scenario, at]) => {
  const site = await serve(at), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), p = await cdp.page(PRIMARY), t0 = Date.now();
  let armed = false, stood = 0; const send = p.send;
  p.send = (m, o) => { const r = send(m, o); if (m === 'Input.synthesizeTapGesture' && o.duration === 800) armed = true; if (armed && m === 'Input.dispatchTouchEvent' && o.type === 'touchStart' && o.touchPoints.length === 1) { stood += 1; setTimeout(() => { const end = Date.now() + 2000; while (Date.now() < end); }, 5); } return r; };
  let said; try { await scenario.run(p, site.url, PRIMARY); said = 'pass'; } catch (e) { said = `FAIL ${e.message.slice(0, 330)}`; }
  console.log(`${what}: stood still ${stood} times, ${Math.round((Date.now() - t0) / 1000)} s: ${said}`);
  cdp.ws.close(); await browser.stop(); site.close();
};
const only = process.argv[2]; for (const r of RUNS) if (only === 'plants' ? r[0].includes(',') : r[0] === only) await one(r);
