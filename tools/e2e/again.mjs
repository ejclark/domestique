#!/usr/bin/env node
/**
 * One check of the browser run, over and over on one page: for something that went wrong once in many (a rest that stood still
 * once in 17, Dec 26) and has to be seen before it is explained. Never a way to a green: one red ends it red, whatever the rest did.
 *
 *   node tools/look/ask.mjs run tools/e2e/again.mjs --only "a whole lift" --times 12 --camera --ref <commit>
 *   --size phone[,TV]: only at these of the sizes the microphone's check knows (lift-mic.mjs)
 */
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** @param {{name: string}[]} all @param {string} only @param {number} times @returns {object[]} the same check, numbered */
export function repeated(all, only, times) {
  const one = all.find((s) => s.name.includes(only));
  if (!only || !one) throw new Error(`no check is called "${only}"`);
  if (!(times > 0)) throw new Error('--times wants a number');
  return Array.from({ length: times }, (_, k) => ({ ...one, name: `${one.name} #${k + 1}` }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const root = resolve(opt('--root') ?? fileURLToPath(new URL('../../', import.meta.url)));
  if (opt('--size')) process.env.MIC_SIZES = opt('--size');
  const { e2e, SCENARIOS } = await import(pathToFileURL(join(root, 'tools/e2e/run.mjs')).href); // the page and its own check: only the counting is ours
  const report = await e2e({ scenarios: repeated(SCENARIOS, opt('--only'), Number(opt('--times') ?? 10)) });
  if (report.skipped) { console.log(report.skipped); process.exit(1); }
  for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms${r.ok ? `  ${JSON.stringify(r.detail)}` : `  ${r.why}`}`);
  console.log(`${report.results.filter((r) => !r.ok).length} of ${report.results.length} went wrong`);
  process.exit(report.ok ? 0 : 1);
}
