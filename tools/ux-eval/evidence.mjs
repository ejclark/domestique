/**
 * Is each task's answer on its screen at all? A blind rider can't answer
 * what the screen doesn't show, so this checks every task's `evidence`
 * groups (tasks.json) against its rendered prompt: deterministic, no rider,
 * a second per run. It is a ceiling on task success, not task success, and
 * catches a cut that buries an answer (LESSONS.md, "Cutting can bury answers").
 *
 *   node tools/ux-eval/evidence.mjs     lists each task: shown or missing
 */
import { readFileSync } from 'node:fs';
import { promptFor } from './render.mjs';

/**
 * Check every task's evidence against its own rendered screen.
 * @param {{tasks: object[], personas: object}} bank
 * @returns {{id: string, shown: boolean, missing: string[][]}[]}
 */
export function evidence(bank) {
  return bank.tasks.map((t) => {
    const screen = promptFor(t, bank.personas).split('Your question:')[0];
    const missing = (t.evidence ?? []).filter((g) => !g.some((re) => new RegExp(re, 'i').test(screen)));
    return { id: t.id, shown: !missing.length, missing };
  });
}

function main() {
  const bank = JSON.parse(readFileSync(new URL('../../test/ux/tasks.json', import.meta.url), 'utf8'));
  const rows = evidence(bank);
  const shown = rows.filter((r) => r.shown).length;
  console.log(`Answer on screen: ${shown}/${rows.length} (${Math.round((shown / rows.length) * 100)}%)`);
  for (const r of rows.filter((x) => !x.shown)) console.log(`- ${r.id}: missing ${r.missing.map((g) => g.join(' | ')).join('; ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
