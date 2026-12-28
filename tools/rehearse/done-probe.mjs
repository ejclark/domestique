#!/usr/bin/env node
/**
 * Diagnosis only: one check of the browser run, many times, unchanged; when it goes wrong it also says what the made-up microphone lost,
 * what was said, what the coach was saying and what the page showed. So a word that never reached the page is told from one it left alone.
 *
 *   node tools/look/ask.mjs run tools/rehearse/done-probe.mjs --only "no buttons" --times 15 --camera --ref <commit> --from <this branch>
 */
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STATE = `(() => { const r = window.rehearsal, now = Date.now(), ago = (at) => (at === null ? 'still' : ((now - at) / 1000).toFixed(2) + ' s ago'), l = document.getElementById('live');
  return JSON.stringify({ lost: r.ear.lost, open: r.ear.open, said: (r.heard ?? []).slice(-5).map((h) => h.text + ' ' + ago(h.at)), coach: (r.says ?? []).slice(-4).map((s) => s.text + ' ' + ago(s.at) + ' to ' + ago(s.end)), live: { ...l.dataset }, bar: { ...document.getElementById('buddy-bar').dataset }, foot: document.getElementById('foot').textContent, ask: document.getElementById('ask-box').hidden ? '' : document.getElementById('ask-box').textContent, errors: r.errors }); })()`;

const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const root = resolve(opt('--root') ?? fileURLToPath(new URL('../../', import.meta.url)));
const { e2e, SCENARIOS } = await import(pathToFileURL(join(root, 'tools/e2e/run.mjs')).href); // the page and its own check
const one = SCENARIOS.find((s) => s.name.includes(opt('--only') ?? 'no buttons while'));
const scenarios = Array.from({ length: Number(opt('--times') ?? 10) }, (_, k) => ({ ...one, name: `${one.name} #${k + 1}`, async run(p, base) {
  try { const detail = await one.run(p, base); return { ...detail, lost: await p.evaluate('rehearsal.ear.lost.join()') }; } catch (e) { throw new Error(`${e.message} | ${await p.evaluate(STATE)}`); }
} }));
const report = await e2e({ scenarios });
if (report.skipped) { console.log(report.skipped); process.exit(1); }
for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
console.log(`${report.results.filter((r) => !r.ok).length} of ${report.results.length} went wrong`);
process.exit(report.ok ? 0 : 1);
