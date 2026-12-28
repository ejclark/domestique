#!/usr/bin/env node
/**
 * Diagnosis only: one check of the browser run, many times, unchanged; when it goes wrong it also says what the made-up microphone lost,
 * what was said, what the coach was saying and what the page showed. So a word that never reached the page is told from one it left alone.
 *
 * --sweep 120: instead, on a clock only we turn, "done" is said that many times, each 75 ms later into the same set, on a page of its own.
 * --nudge 120: the check itself, on a clock only we turn, with its first "done" said 75 ms later each time.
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
const { worldSource } = await import(pathToFileURL(join(root, 'tools/rehearse/world.js')).href);
/** @param {number} later ms into the set before the word */
const sweep = (later) => ({ name: `done ${later} ms later`, async run(p, base) {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
  await p.go(`${base}strength.html?day=easy`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
  await p.evaluate('rehearsal.held = true');
  const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), is = (s) => p.evaluate(`document.getElementById('live').dataset.screen === '${s}'`);
  const say = async (t) => { await p.evaluate(`rehearsal.ear.say('${t}')`); await run(4000); };
  await p.evaluate(`document.getElementById('start').click()`); await run(12000);
  for (let k = 0; k < 14 && !(await is('set')); k += 1) await say(await p.evaluate(`!document.getElementById('ask-box').hidden`) ? 'no' : 'ready');
  if (!(await is('set'))) throw new Error('never in a set');
  await run(later);
  const open = await p.evaluate('rehearsal.ear.open'), before = await p.evaluate('rehearsal.ear.lost.length');
  await say('done');
  const lost = await p.evaluate('rehearsal.ear.lost.length') > before, rest = await is('rest'), state = rest ? '' : await p.evaluate(STATE);
  let again = null; if (!rest) { await say('done'); again = await is('rest'); }
  return { later, open, lost, rest, again, state };
} });
/** @param {number} later ms more before the check's first "done" */
const nudge = (later) => ({ ...one, name: `the check, "done" ${later} ms later`, async run(p, base) {
  const q = Object.create(p); let first = true, lost = null, at = null;
  q.evaluate = async (js, ...rest) => {
    if (js === `rehearsal.run(300)` && at === null) { at = 0; await p.evaluate('rehearsal.held = true'); }
    if (first && js === `rehearsal.ear.say("done")`) { first = false; await p.evaluate(`rehearsal.run(${later})`); const was = await p.evaluate('rehearsal.ear.lost.length'); const got = await p.evaluate(js, ...rest); await p.evaluate('rehearsal.run(5)'); lost = await p.evaluate('rehearsal.ear.lost.length') > was; return got; }
    return p.evaluate(js, ...rest);
  };
  try { await one.run(q, base); return { later, lost, ended: 'passed' }; } catch (e) { return { later, lost, ended: e.message, state: await p.evaluate(STATE) }; }
} });
const G = Number(opt('--nudge') ?? 0);
const N = Number(opt('--sweep') ?? 0);
const report = await e2e({ scenarios: G ? Array.from({ length: G }, (_, k) => nudge(k * 75)) : N ? Array.from({ length: N }, (_, k) => sweep(k * 75)) : scenarios });
if (report.skipped) { console.log(report.skipped); process.exit(1); }
for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
if (G) { const n = new Map(); for (const { detail: d } of report.results.filter((r) => r.ok)) { const k = `${d.lost ? 'lost by the microphone' : 'reached the page'}, ${d.ended.slice(0, 90)}`; n.set(k, [...(n.get(k) ?? []), d.later]); } for (const [k, v] of n) console.log(`nudge: ${v.length} ${k}: ${v.sort((a, b) => a - b).join(' ')}`); }
if (N) { const d = report.results.filter((r) => r.ok).map((r) => r.detail); console.log(`sweep: ${d.length} said, ${d.filter((x) => x.rest).length} heard; ${d.filter((x) => x.lost).length} lost by the microphone, of those ${d.filter((x) => x.lost && x.rest).length} heard; ${d.filter((x) => !x.lost && !x.rest).length} reached the page and were left alone; said again: ${d.filter((x) => x.again).length} of ${d.filter((x) => !x.rest).length}`); }
console.log(`${report.results.filter((r) => !r.ok).length} of ${report.results.length} went wrong`);
process.exit(report.ok ? 0 : 1);
