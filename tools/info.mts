#!/usr/bin/env node
/**
 * Project context in one call, for an agent starting work (absorbed from
 * shadcn/ui's `info --json`, which its agent skill runs first so generated
 * code fits the project). Many builders run in parallel here; each starts
 * from the same current picture instead of re-reading files.
 *
 *   npm run info              text, one fact per line
 *   npm run info -- --json    the same as JSON (ADR 0018)
 *
 * Everything is read from the sources that own it (catalogue, token
 * registry, ADR index, package.json), so it can't drift. Rules are only the
 * ones a check enforces, each naming that check.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PARTS } from './parts/list.ts';
import { tokenTable } from './parts/theme-tokens.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** Rules a builder must follow, each with the check that enforces it. */
export const RULES = [
  { rule: 'Push only with node tools/ci/push.mts: it merges main in, tests a clean checkout, pushes your branch; main takes pull requests that pass the check test', check: 'ADR 0048, tools/ci/push.mts, test/ship/gate.test.ts' },
  { rule: 'Every colour is a theme.css token; other sheets use var() only', check: 'test/acceptance/col.test.ts' },
  { rule: 'Every theme token declares its job and the surfaces it reads on', check: 'test/parts/tokens.test.ts' },
  { rule: 'A part reads exactly the data keys it declares', check: 'test/parts/contract.test.ts' },
  { rule: 'Every part state is drawn with words; no mark stands alone', check: 'test/parts/contract.test.ts' },
  { rule: 'A part has a title and the rider question it answers, and a screen draws it', check: 'test/parts/contract.test.ts, test/ship/bundle.test.ts' },
  { rule: 'A structural commit writes or names an ADR (reported, not blocked)', check: '.claude/kit-check.mjs' },
  { rule: 'Severity 3 or 4 open is fixed before shipping, never blocks exploring (judged, not gated)', check: 'npm run audit, test/ux/riders.test.ts' },
];

/** Every decision: number, what, status. The index has the older ones; a newer one is read from its own file, since a row each in one list made every two of them clash (ADR 0129). */
export function adrs(index = read('docs/adr/README.md'), files = readdirSync(new URL('../docs/adr/', import.meta.url)).filter((f) => /^\d{4}-/.test(f) && !index.includes(`(${f})`)).sort().map((f) => read(`docs/adr/${f}`))) {
  const own = files.map((t) => ({ n: /^# (\d{4})/.exec(t)?.[1], what: /^# \d{4} (.*)/.exec(t)?.[1], status: /^- Status: ([a-z]+( by \d{4})?)/m.exec(t)?.[1] }));
  return [...index.matchAll(/^\| \[(\d{4})\]\([^)]+\) \| (.+?) \| ([a-z ]+[a-z0-9 ]*) \|$/gm)].map(([, n, what, status]) => ({ n, what, status: status.trim() })).concat(own);
}

/** The whole picture as one plain object. */
export function info() {
  const pkg = JSON.parse(read('package.json'));
  const pieces = Object.values(PARTS);
  const tokens = tokenTable(read('theme.css'));
  const gaps = tokens.flatMap((t) => (t.pairs ?? []).filter((p) => !p.ok).map((p) => `${t.name} on ${p.on} (${p.theme})`));
  return {
    app: 'Domestique: one training app (ride coach, recovery, strength, fuel); static site in TypeScript that Node runs as it is (ADR 0153), no dependencies (ADR 0008); a release is bundled (ADR 0131)',
    device: 'Pixel 6 in Chrome; day and night themes',
    startHere: ['CLAUDE.md', 'LESSONS.md', 'llms.txt', 'docs/ai-engine.md', 'docs/parts.md', 'docs/adr/README.md'],
    rules: RULES,
    commands: Object.entries(pkg.scripts).map(([name, cmd]) => ({ name: `npm run ${name}`.replace('npm run test', 'npm test'), cmd })),
    parts: {
      count: pieces.length,
      byLevel: Object.fromEntries(['atom', 'molecule'].map((l) => [l, pieces.filter((p) => p.level === l).length])),
      // which part for which need: the rider question each one answers
      forNeed: pieces.filter((p) => p.level !== 'atom').map((p) => ({ id: p.id, question: p.question })),
    },
    tokens: { count: tokens.length, belowNeed: gaps },
    adrs: adrs(),
  };
}

/** One fact per line. */
export function infoText(i: ReturnType<typeof info>) {
  return [
    `app: ${i.app}`,
    `device: ${i.device}`,
    `start here: ${i.startHere.join(', ')}`,
    ...i.rules.map((r) => `rule: ${r.rule} [${r.check}]`),
    ...i.commands.map((c) => `command: ${c.name}`),
    `parts: ${i.parts.count} (${Object.entries(i.parts.byLevel).map(([l, n]) => `${l} ${n}`).join(', ')})`,
    ...i.parts.forNeed.map((p) => `part: ${p.id}: ${p.question}`),
    `tokens: ${i.tokens.count}; below their contrast need: ${i.tokens.belowNeed.length ? i.tokens.belowNeed.join(', ') : 'none'}`,
    ...i.adrs.map((a) => `adr: ${a.n} ${a.status}: ${a.what}`),
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = info();
  console.log(process.argv.includes('--json') ? JSON.stringify(i, null, 2) : infoText(i));
}
