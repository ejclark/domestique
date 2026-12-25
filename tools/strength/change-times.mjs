#!/usr/bin/env node
/**
 * How long each change of lift really took, from a saved workout (ADR 0074). The page keeps three times with a set:
 * wait (the lift before it ended), ready (they said so, voice only), go (GO was called).
 *
 *   node tools/strength/change-times.mjs workout.json [--json]     # one saved workout, a list of them, or "-" for stdin
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const min = (ms) => Math.round(ms / 6000) / 10;

/** @param {{name?: string, log?: object[]}} workout @returns {{ex: string, name: string, min: number, setupMin: number|null}[]} setupMin: until they said ready */
export function changeTimes(workout) {
  return (workout.log ?? []).filter((r) => r.wait && r.go).map((r) => ({ ex: r.ex, name: r.name, min: min(r.go - r.wait), setupMin: r.ready ? min(r.ready - r.wait) : null }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, flag] = process.argv.slice(2);
  if (!file) { console.error('usage: node tools/strength/change-times.mjs workout.json [--json]'); process.exit(2); }
  const data = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'));
  const out = [data].flat().map((w) => ({ name: w.name, at: w.at, changes: changeTimes(w) }));
  if (flag === '--json') console.log(JSON.stringify(out));
  else for (const w of out) console.log([`${w.name}: ${w.changes.length ? `${min(w.changes.reduce((a, c) => a + c.min * 60000, 0))} min on ${w.changes.length} changes` : 'no times kept'}`, ...w.changes.map((c) => `  ${c.name}: ${c.min} min${c.setupMin === null ? '' : `, ready after ${c.setupMin}`}`)].join('\n'));
}
