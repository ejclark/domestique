/**
 * Rank the friction expert riders name (render.mjs --mode expert) across
 * every rider of a round: which heuristic, where, how many riders hit it,
 * and the worst severity given. The bar allows no severity 3 or 4 open, so
 * those rows lead and are marked.
 *
 *   node tools/ux-eval/friction.mjs answers.json [more.json ...] [--json] [--top 20]
 *
 * Each answer may carry friction: [{heuristic, severity, where, note}].
 * heuristic may be "H4", "4" or the name ("Consistency and standards");
 * "where" is grouped loosely (case, punctuation and spacing ignored), so
 * the same element named the same way by two riders counts twice.
 */
import { readFileSync } from 'node:fs';
import { HEURISTICS } from './render.mjs';

/**
 * A heuristic as "H<n> <name>", from whatever form a rider wrote it in.
 * @param {string|number} h
 * @returns {string} "H? unknown" when it can't be read
 */
export function heuristicOf(h) {
  const s = String(h ?? '').trim().toLowerCase();
  const n = /^h?\s*(\d{1,2})\b/.exec(s)?.[1];
  let i = n ? Number(n) - 1 : HEURISTICS.findIndex((name) => s.includes(name.toLowerCase().split(' ').slice(0, 2).join(' ')));
  if (i < 0 || i >= HEURISTICS.length) i = -1;
  return i < 0 ? 'H? unknown' : `H${i + 1} ${HEURISTICS[i]}`;
}

const keyOf = (where) => String(where ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Join every rider's friction into ranked rows: worst severity first, then
 * most riders, then mean severity.
 * @param {Array<{id: string, persona?: string, friction?: object[]}>} answers
 * @returns {Array<{heuristic: string, where: string, count: number, maxSeverity: number, meanSeverity: number, tasks: string[], personas: string[], notes: string[]}>}
 */
export function aggregate(answers) {
  const groups = new Map();
  for (const a of answers) {
    for (const f of Array.isArray(a.friction) ? a.friction : []) {
      const sev = Math.max(0, Math.min(4, Math.round(Number(f.severity)) || 0));
      const heuristic = heuristicOf(f.heuristic);
      const k = `${heuristic}|${keyOf(f.where)}`;
      const g = groups.get(k) ?? { heuristic, where: String(f.where ?? '').trim() || '(not named)', sevs: [], tasks: new Set(), personas: new Set(), notes: [] };
      g.sevs.push(sev);
      g.tasks.add(a.id);
      if (a.persona) g.personas.add(a.persona);
      if (f.note) g.notes.push(String(f.note));
      groups.set(k, g);
    }
  }
  return [...groups.values()].map((g) => ({
    heuristic: g.heuristic, where: g.where, count: g.sevs.length, maxSeverity: Math.max(...g.sevs),
    meanSeverity: Math.round((g.sevs.reduce((x, y) => x + y, 0) / g.sevs.length) * 10) / 10,
    tasks: [...g.tasks], personas: [...g.personas], notes: g.notes,
  })).sort((a, b) => b.maxSeverity - a.maxSeverity || b.count - a.count || b.meanSeverity - a.meanSeverity);
}

/** Ranked rows as a markdown table. @param {ReturnType<typeof aggregate>} rows */
export function table(rows) {
  const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ');
  return [
    '| # | heuristic | where | count | max sev | tasks | riders |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r, i) => `| ${i + 1} | ${cell(r.heuristic)} | ${cell(r.where)} | ${r.count} | ${r.maxSeverity}${r.maxSeverity >= 3 ? ' !' : ''} | ${r.tasks.join(' ')} | ${r.personas.join(' ') || '-'} |`),
  ].join('\n');
}

function main(argv) {
  const files = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--top');
  if (!files.length) {
    console.error('usage: node tools/ux-eval/friction.mjs answers.json [more.json ...] [--json] [--top 20]');
    process.exit(2);
  }
  const answers = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')));
  const rows = aggregate(answers);
  if (argv.includes('--json')) return console.log(JSON.stringify(rows, null, 2));
  const top = argv.includes('--top') ? Number(argv[argv.indexOf('--top') + 1]) : rows.length;
  const open = rows.filter((r) => r.maxSeverity >= 3).length;
  console.log(`${rows.length} friction points from ${answers.filter((a) => a.friction?.length).length} of ${answers.length} answers; ${open} at severity 3+ (bar: none)\n`);
  console.log(table(rows.slice(0, top)));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
