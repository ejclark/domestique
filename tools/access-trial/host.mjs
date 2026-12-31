#!/usr/bin/env node
/** Two small questions beside the trial. Our open parts inside a React 19 app: do they show, tell, take a value, and follow a change? And each version's switch pressed by a script, as a coach's code would. */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { pause } from '../access/keys.mjs';
import { build } from './build.mjs';
const b = await launch(findChrome()), cdp = await Cdp.open(b.ws), open = async (cell, ready) => { const dir = join(mkdtempSync(join(tmpdir(), 'host-')), 'dist'); console.log(cell, (await build(fileURLToPath(new URL(`./cells/${cell}`, import.meta.url)), dir)).words); const site = await serve(dir), p = await cdp.page(); await p.go(site.url); await p.waitFor(ready, cell, 5000).catch((e) => console.log(e.message)); await pause(500); return p; };
for (const host of ['host', 'host2']) {
const p = await open(host, `document.querySelectorAll('input').length >= 4`), said = async (w, code) => console.log(`  ${w}: ${JSON.stringify(await p.evaluate(code).catch((e) => e.message))}`);
await said('drawn', `[...document.querySelectorAll('label')].map((l) => l.innerText)`);
await said('first value shown', `document.querySelector('input:checked')?.value ?? null`);
await p.evaluate(`document.querySelectorAll('input[type=radio]')[2]?.click(); document.querySelector('input[role=switch]')?.click()`); await pause(200);
await said('a press reaches React', `({ days: window.__react?.days, on: window.__react?.on })`);
await p.evaluate(`void window.__react?.setDays('2')`); await pause(200); await said('React sets it back to 2', `document.querySelector('input:checked')?.value ?? null`);
await p.evaluate(`void window.__react?.setMore(true)`); await pause(400); await said('a fifth day and a new name, from React', `[...document.querySelectorAll('label')].map((l) => l.innerText)`);
await p.evaluate(`document.querySelector('input:checked')?.focus()`);
console.log('  errors:', JSON.stringify(p.errors));
await p.close(); }
for (const c of ['a1', 'b1', 'c1']) for (const [how, js] of [['its input', `(root) => root.querySelectorAll('input[type=checkbox]')[1] ?? [...document.querySelectorAll('wa-switch')][1].shadowRoot.querySelector('input')`], ['its row or tag', `() => [...document.querySelectorAll('label, wa-switch')].find((x) => /Supersets/.test(x.textContent + (x.getAttribute('aria-label') ?? '')))`]]) {
  const q = await open(c, `/Supersets/.test(document.body.innerText)`);
  console.log(`  ${c} pressed by script on ${how}: ${JSON.stringify(await q.evaluate(`(async () => { const e = (${js})(document); e?.click(); await new Promise((r) => setTimeout(r, 300)); return { what: e?.localName, kept: JSON.parse(localStorage.getItem('plan') ?? '{}').supersets ?? null }; })()`))}`); await q.close();
}
cdp.ws.close(); await b.stop(); process.exit(0);
