#!/usr/bin/env node
/**
 * Which workouts show every kind of lift once? One screen shows all lifts, so a question is asked of each kind, not of each lift: how its weight is held, one side at a
 * time or both, a warm-up before it, done in turns with another or by itself. Read from the plans and the library, so a new lift of a known kind adds nothing (ADR 0132).
 *
 *   node tools/critic/kinds.mjs          the fewest workouts that have them all, and which kind each one brings
 */
import { pathToFileURL } from 'node:url';
import { EXERCISES } from '../../src/strength/library.js';
import { DAYS } from '../../src/strength/program.js';

/** What a lift asks of the screen that another may not. @param {{ex: string, warm?: number, open?: boolean}} it @param {{straight?: boolean, brisk?: boolean}} day */
export function kindsOf(it, day) {
  const x = EXERCISES[it.ex];
  return [`held: ${x.load}`, x.side ? 'one side at a time' : 'both sides at once', ...(it.warm ? ['a warm-up first'] : []), day.straight ? 'one lift after the other' : 'two lifts in turns'];
}

/** The fewest days that show every kind, the walk's own day first. @param {Record<string, object>} [days] @param {string[]} [have] @returns {{id: string, brings: string[]}[]} */
export function cover(days = DAYS, have = ['easy']) {
  const of = Object.fromEntries(Object.entries(days).map(([id, d]) => [id, new Set(d.items.flatMap((it) => kindsOf(it, d)))]));
  const all = new Set(Object.values(of).flatMap((s) => [...s])), got = new Set(), out = [];
  const take = (id) => { out.push({ id, brings: [...of[id]].filter((k) => !got.has(k)) }); of[id].forEach((k) => got.add(k)); };
  have.filter((id) => of[id]).forEach(take);
  while (got.size < all.size) take(Object.keys(of).map((id) => [id, [...of[id]].filter((k) => !got.has(k)).length]).sort((a, b) => b[1] - a[1])[0][0]);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) for (const d of cover()) console.log(`${d.id.padEnd(6)} ${d.brings.join(', ')}`);
