#!/usr/bin/env node
/**
 * The laptop takes in a pushed version while a real lift is on: every file of the app is changed on the disk at once, under a page that
 * is running. Says whether the lift is done to its end on the version it began with, what the page still fetched, and what went wrong.
 * The new version is the plain one that goes to the laptop (tools/local/for-laptop.mts), and the server is the laptop's own.
 *
 *   node tools/look/ask.mts run tools/rehearse/laptop-switch.mts --out "{out}" --camera --ref <what the laptop has> --from <a branch with the new version>
 */
import { cpSync, mkdtempSync, readFileSync, readdirSync, existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { forLaptop } from '../local/for-laptop.mjs';
import { e2e } from '../e2e/run.mjs';

const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const HERE = fileURLToPath(new URL('../../', import.meta.url)), OLD = resolve(opt('--root') ?? HERE), NEW = mkdtempSync(join(tmpdir(), 'laptop-'));
execFileSync('tar', ['-x', '-C', NEW], { input: execFileSync('git', ['-C', HERE, 'archive', 'HEAD'], { maxBuffer: 2e9 }), maxBuffer: 2e9 });
forLaptop(NEW);
const app = (f) => /\.(html|css|[jt]s|json|webmanifest)$/.test(f) || ['src', 'icons', 'vendor'].includes(f);
const put = (from, to) => { for (const f of readdirSync(from)) if (app(f)) cpSync(join(from, f), join(to, f), { recursive: true }); };
const tools = (from, to) => { for (const d of ['tools/local', 'tools/ts']) if (existsSync(join(from, d))) cpSync(join(from, d), join(to, d), { recursive: true }); };
const files = (root, at = '') => readdirSync(join(root, at)).flatMap((f) => { const p = at ? `${at}/${f}` : f; return !at && !app(f) ? [] : statSync(join(root, p)).isDirectory() ? files(root, p) : [p]; });
const changed = [...new Set([...files(OLD), ...files(NEW)])].filter((p) => !existsSync(join(OLD, p)) || !existsSync(join(NEW, p)) || !readFileSync(join(OLD, p)).equals(readFileSync(join(NEW, p))));
const must = (ok, why) => { if (!ok) throw new Error(why); };
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const at = `(() => { const l = document.getElementById('live'); return { live: !l.hidden, screen: l.dataset.screen, now: document.getElementById('exercise').textContent, done: document.querySelectorAll('#track [data-at="done"]').length, sum: !document.getElementById('summary').hidden, ask: !document.getElementById('ask-box').hidden, before: globalThis.before === true, drawn: document.documentElement.dataset.lifter ?? '', canvas: document.querySelectorAll('#stage canvas').length, wrong: globalThis.wrong ?? [] }; })()`;

const go = (name        , when                       , day        ) => ({ name, long: true, async run(p) {
  const dir = mkdtempSync(join(tmpdir(), 'switch-')), root = join(dir, 'app'), lifts = join(dir, 'lifts');
  put(OLD, root); tools(OLD, root);
  const own = (name) => import(pathToFileURL(['mjs', 'mts'].map((x) => join(root, `tools/local/${name}.${x}`)).find((f) => existsSync(f))).href); // the program he has running goes on as it is, and sends the page what is on the disk beside it
  const { createLocal } = await own('serve'), { createKeeper } = await own('keep');
  const asked = []; let local, port, swapped = false;
  try {
    for (let left = 5; ; left -= 1) {
      port = 20000 + Math.floor(Math.random() * 10000);
      local = createLocal({ root, port, ask: async () => ({ error: 'busy' }), keeper: createKeeper(lifts) });
      try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
    }
    local.server.prependListener('request', (req, res) => { if (swapped) res.on('finish', () => asked.push(`${res.statusCode} ${req.url.split('?')[0]}`)); });
    const swap = () => { put(NEW, root); tools(NEW, root); for (const f of changed) if (!existsSync(join(NEW, f))) rmSync(join(root, f), { force: true }); swapped = true; return local.touch(changed).length; };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.wrong = []; addEventListener('error', (e) => wrong.push(String(e.message ?? e.target?.src ?? e.target?.href))); addEventListener('unhandledrejection', (e) => wrong.push('promise: ' + String(e.reason?.stack ?? e.reason).slice(0, 300)));` });
    await p.go(`http://localhost:${port}/strength.html?look=${day}&day=${day}`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    await p.evaluate('globalThis.before = true');
    await p.tap('#buddy-row'); // by taps: there is no microphone
    await p.tap('#start');
    if (when === 'start') swap();
    let used = 0, held = 0, reloaded = 0, slips = 0, drawn = new Set(), t0 = Date.now(), was = '';
    for (;;) {
      must(Date.now() - t0 < 255000, `not over after four minutes: ${JSON.stringify(await p.evaluate(at))}`);
      if (await p.evaluate(`!document.getElementById('usual').hidden`)) { await p.evaluate(`document.getElementById('usual-light').click()`); await pause(400); continue; }
      const s = await p.evaluate(at);
      if (s.sum) break;
      drawn.add(`${s.canvas ? '3D' : 'still'}`);
      must(s.before || reloaded, `the page went away in the middle of the lift, at ${was}`);
      was = `${s.screen}, ${s.now}, ${s.done} done`;
      if (s.screen === 'checkin') { await pause(1200); await p.evaluate(`document.querySelector('#rir-row button, #checkin button')?.click()`); await pause(1500); continue; } // the last set: how many were left
      if (s.ask) { await p.evaluate(`document.querySelector('#ask-box button').click()`); await pause(700); continue; }
      if (s.screen === 'set') {
        await pause(2300);
        if (s.done >= 1 && !swapped && when !== 'start') { used = swap(); await pause(2500); must((await p.evaluate(at)).before, 'it changed in the middle of a set'); }
        if (s.done >= 3 && when === 'crash' && !reloaded) { // the browser goes down and comes up again: now the new version is what there is
          reloaded = 1; await p.evaluate('globalThis.localReload = true'); await p.go(`http://localhost:${port}/strength.html`);
          await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page after a crash'); await pause(1500);
          const kept = await p.evaluate(`JSON.stringify([document.getElementById('open-lift')?.innerText, document.getElementById('open-go')?.innerText])`);
          await p.evaluate(`document.getElementById('open-go').click()`); await pause(1500); held = (await p.evaluate(at)).done;
          must(held >= 3, `sets lost in the crash: ${held} left. ${kept}`); continue;
        }
        const n = s.done; await p.evaluate(`document.getElementById('done').click()`); await pause(700);
        const after = await p.evaluate(at); if (after.screen === 'set' && after.done === n && !after.sum) slips += 1;
        must(slips < 12, `"Set done" does nothing at ${was}`);
      } else if (s.screen === 'rest') { await pause(1600); await p.evaluate(`document.getElementById('skip').click()`); await pause(600); } else { await p.evaluate(`(document.getElementById('skip').getClientRects().length ? document.getElementById('skip') : document.getElementById('done')).click()`); await pause(800); }
    }
    const end = await p.evaluate(at); must(end.before || reloaded, 'the summary came from another page');
    let kept = null;
    for (let i = 0; i < 40 && !kept; i += 1) { const f = existsSync(lifts) && readdirSync(lifts).find((x) => /^lift .*\.json$/.test(x)); if (f) kept = JSON.parse(readFileSync(join(lifts, f), 'utf8')); else await pause(250); }
    must(kept, 'the lift is not on the disk');
    await p.evaluate(`document.getElementById('again').click()`);
    await p.waitFor(`globalThis.before !== true && document.documentElement.dataset.ready === 'strength'`, 'the new version, on the start screen');
    const fresh = readFileSync(join(NEW, 'src/strength/progression.js'), 'utf8') === await (await fetch(`http://localhost:${port}/src/strength/progression.js`)).text();
    return { files: changed.length, used, sets: kept.log.length, drawn: [...drawn], reloaded, held, wrong: end.wrong, fresh, asked: [...new Set(asked)].filter((x) => !/^200 .*\/local\//.test(x)).slice(0, 40) };
  } finally { if (local) { local.server.closeAllConnections(); local.server.close(); } rmSync(dir, { recursive: true, force: true }); }
} });

const report = await e2e({ scenarios: [go('swapped in the middle of a set, the easy day', 'set', 'easy'), go('swapped in the middle of a set, bench day', 'set', 'a'), go('swapped right after Start, bench day', 'start', 'a'), go('swapped, then the browser crashes, bench day', 'crash', 'a')] });
if (report.skipped) { console.log(report.skipped); process.exit(1); }
for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
process.exit(report.ok ? 0 : 1);
