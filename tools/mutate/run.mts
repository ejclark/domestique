#!/usr/bin/env node
/**
 * Mutation check: plants one small bug at a time in a source file (flip a
 * comparison, nudge a number, swap && and ||, max and min, round to floor) and runs the
 * tests that cover it. A planted bug the tests don't catch is a gap: the
 * tests run that code but don't pin what it does. Coverage can't see that.
 *
 *   node tools/mutate/run.mts src/summary.ts test/summary.test.ts test/acceptance.test.ts
 *
 * Prints each survivor with its line, then the score (caught / planted).
 * Deterministic: the same file gives the same mutants, so a fix shows up as
 * a survivor going away. The file is always restored, even on Ctrl-C.
 * Text inside quotes and template strings is skipped (wording isn't logic).
 * It doesn't flip arithmetic or ternaries, so a high score is a floor on the
 * gaps, not proof there are none. test/mutate-tool.test.ts checks the tool itself.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { trouble } from '../ts/js.mts';

const [file, ...tests] = process.argv.slice(2);
const limit = Number(process.env.MUTANTS ?? 400);
if (!file || !tests.length) {
  console.error('usage: run.mts <src file> <test files...>');
  process.exit(2);
}

const original = readFileSync(file, 'utf8');
const restore = () => writeFileSync(file, original);
process.on('SIGINT', () => (restore(), process.exit(130)));

/** Operators to swap, each as [pattern, replacement]. Applied one site at a time. */
const OPS = [
  [/(?<![=!<>])<(?![=<])/g, '<='], [/<=/g, '<'], [/(?<![=>-])>(?![=>])/g, '>='], [/>=/g, '>'],
  [/===/g, '!=='], [/!==/g, '==='], [/&&/g, '||'], [/\|\|/g, '&&'],
  [/(?<![\w.])(\d+(?:\.\d+)?)(?![\w.])/g, (n: string) => String(Number(n) + (Number(n) % 1 ? 0.1 : 1))],
  [/\bMath\.max\b/g, 'Math.min'], [/\bMath\.min\b/g, 'Math.max'],
  [/\bMath\.round\b/g, 'Math.floor'],
] as const;

const lines = original.split('\n');
const skip = (line: string) => /^\s*(\/\/|\*|\/\*\*|import |export \{)/.test(line) || /^\s*$/.test(line);
const mutants: { i: number, next: string, what: string }[] = [];
// template state carries across lines: a template string can span many lines of markup
let inTpl = false;
let depth = 0;
lines.forEach((line, i) => {
  const startsInTpl = inTpl && depth === 0;
  if (!startsInTpl && skip(line)) return; // comment lines can't toggle the template state
  // ignore text inside quotes and template strings, so wording changes don't count as mutants
  let code = line.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, (m) => ' '.repeat(m.length));
  // template text too (markup like <div> isn't logic), keeping the code inside ${...}
  code = [...code].map((ch) => {
    if (ch === '`' && depth === 0) {
      inTpl = !inTpl;
      return ' ';
    }
    if (inTpl && ch === '$') return ch;
    if (inTpl && ch === '{') depth += 1;
    if (inTpl && ch === '}' && depth > 0) {
      depth -= 1;
      return ch;
    }
    return inTpl && depth === 0 ? ' ' : ch;
  }).join('');
  // and a trailing // comment (quotes and templates are blank by now, so a URL in a string can't trip this)
  code = code.replace(/\/\/.*$/, (m) => ' '.repeat(m.length));
  for (const [re, rep] of OPS) {
    for (const m of code.matchAll(new RegExp(re.source, 'g'))) {
      const swap = typeof rep === 'function' ? rep(m[0]) : rep;
      const next = line.slice(0, m.index) + swap + line.slice(m.index + m[0].length);
      if (next !== line) mutants.push({ i, next, what: `${m[0]} → ${swap}` });
    }
  }
});

const run = () => spawnSync(process.execPath, ['--test', ...tests], { encoding: 'utf8', timeout: 60000 }).status === 0;
if (!run()) {
  console.error('tests fail before any mutation; fix them first');
  process.exit(2);
}

let caught = 0;
const survivors = [];
const take = mutants.slice(0, limit);
try {
  for (const m of take) {
    const copy = [...lines];
    copy[m.i] = m.next;
    writeFileSync(file, copy.join('\n'));
    // a mutant that breaks the syntax is caught by the parser, not the tests: don't count it
    if (trouble(file)) continue;
    if (run()) survivors.push(m);
    else caught += 1;
  }
} finally {
  restore();
}
const planted = caught + survivors.length;
for (const s of survivors) console.log(`survived ${file}:${s.i + 1}  ${s.what}  | ${lines[s.i].trim().slice(0, 100)}`);
console.log(`${file}: caught ${caught} of ${planted} planted bugs (${planted ? Math.round((caught / planted) * 100) : 100}%)${mutants.length > take.length ? `, first ${limit} of ${mutants.length}` : ''}`);
process.exitCode = 0;
