#!/usr/bin/env node
/**
 * After a light day the usual weight came back. How often did they turn it down? Counted from the saved lifts themselves, so nothing is logged
 * for it (ADR 0157): a light day leaves `last: 'light'` in its row, and the next time of that lift shows which weight was lifted first.
 *
 *   node tools/strength/light-days.mts rows.json     # the lift rows, as an array
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type Row = {at: number, discarded?: boolean, log?: {ex: string, kind: string, weight: number}[], weights?: Record<string, {weight: number, last?: string}>};
/** @returns came: light days whose lift has been done again since; turned: how many of those began lighter than what came back */
export function lightDays(rows: Row[]): {came: number, turned: number} {
  const done = rows.filter((r) => !r.discarded).sort((a, b) => a.at - b.at), count = { came: 0, turned: 0 };
  done.forEach((row, k) => {
    for (const [ex, kept] of Object.entries(row.weights ?? {})) {
      const lifted = (r: Row) => r.log?.find((s) => s.ex === ex && s.kind === 'work');
      const next = kept.last === 'light' && lifted(row) && done.slice(k + 1).map(lifted).find(Boolean);
      if (!next) continue;
      count.came += 1;
      count.turned += Number(next.weight < kept.weight);
    }
  });
  return count;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(lightDays(JSON.parse(readFileSync(process.argv[2], 'utf8')))));
