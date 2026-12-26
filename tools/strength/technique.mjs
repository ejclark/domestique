/**
 * Which lift drawings go against their technique sheet, worst for safety first.
 *   node tools/strength/technique.mjs [lift ...]   the list; --json for agents
 *   node tools/strength/technique.mjs --prune      take settled lines out of test/strength/technique-debt.json
 *   node tools/strength/technique.mjs --take       write today's misses as the debt (for a new sheet: say so in the commit)
 *   node tools/strength/technique.mjs --read ID    everything the ruler reads on a lift, at five moments, near/far side
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import '../../src/strength/look.js';
import { MOVES } from '../../src/strength/technique.js';
import { SHEETS } from '../../src/strength/technique-sheets/index.js';
import { misses } from '../../test/strength/technique-truth.js';
import { MEASURES, picture } from '../../test/strength/technique-measure.js';

const FILE = new URL('../../test/strength/technique-debt.json', import.meta.url);
const ORDER = { joint: 0, both: 1, muscle: 2 };
const key = (m) => `${m.lift}: ${m.check}`;

/** Every miss of these lifts (all with a sheet when none is named), joints first. */
export const list = (ids = Object.keys(SHEETS)) => ids.flatMap((id) => misses(MOVES[id], SHEETS[id])).sort((a, b) => ORDER[a.guards] - ORDER[b.guards] || a.lift.localeCompare(b.lift));

function main(args) {
  const ids = args.filter((a) => !a.startsWith('--'));
  if (args.includes('--read')) {
    for (const id of ids) {
      console.log(`\n${id}`);
      for (const [name, read] of Object.entries(MEASURES)) {
        const row = [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = picture(MOVES[id], t); return ['near', 'far'].map((s) => { const v = read(p, s); return Number.isNaN(v) ? '-' : v.toFixed(Math.abs(v) < 3 ? 2 : 0); }).join('/'); });
        console.log(`  ${name.padEnd(16)} ${row.map((r) => r.padStart(11)).join('')}`);
      }
    }
    return;
  }
  const now = list(ids.length ? ids : undefined);
  const debt = JSON.parse(readFileSync(FILE, 'utf8'));
  if (args.includes('--prune') || args.includes('--take')) {
    const still = new Map(list().map((m) => [key(m), m]));
    const keep = args.includes('--take') ? [...still.values()] : debt.filter((d) => still.has(key(d)));
    writeFileSync(FILE, `[\n${keep.map((m) => `  ${JSON.stringify({ lift: m.lift, check: m.check, guards: m.guards, reads: m.reads, wants: m.wants })}`).join(',\n')}\n]\n`);
    console.log(`${debt.length} lines before, ${keep.length} now`);
    return;
  }
  if (args.includes('--json')) { console.log(JSON.stringify(now, null, 2)); return; }
  for (const m of now) console.log(`${m.guards.padEnd(6)} ${key(m)}: reads ${m.reads}, wants ${m.wants}. ${m.fault} (${m.part})`);
  console.log(`${now.length} misses on ${new Set(now.map((m) => m.lift)).size} of ${Object.keys(SHEETS).length} lifts with a sheet`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
