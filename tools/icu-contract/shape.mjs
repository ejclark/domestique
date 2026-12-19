#!/usr/bin/env node
/**
 * intervals.icu drift check: do the live API's answers still carry the
 * fields Domestique reads (tools/icu-contract/fields.mjs), with the same
 * types, as the fixtures in test/fixtures/icu/ do? If intervals.icu renames
 * or retypes a field, this fails before a rider sees a blank screen, and
 * the fixtures (and mock mode) stay honest.
 *
 *   ICU_ATHLETE_ID=i123 ICU_API_KEY=... node tools/icu-contract/shape.mjs
 *
 * Compares keys and types only. The repo and its run logs are public, so
 * the report prints field paths, types, HTTP status and counts: never a
 * value, the key or the athlete id. Exits 0 with a "skipped" line when the
 * secrets aren't set, 1 on drift or a failed call.
 */
import { authHeader } from '../../src/icu.js';
import { shapePaths, drift, applicable } from '../../src/shape.js';
import { ICU_FIELDS } from './fields.mjs';

const athlete = process.env.ICU_ATHLETE_ID?.trim() || '0';
const key = process.env.ICU_API_KEY?.trim();
if (!key) {
  console.log('intervals.icu drift check skipped: ICU_API_KEY is not set.');
  process.exit(0);
}

const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const now = Date.now();
const base = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athlete)}`;

let bad = 0;
console.log('## intervals.icu field drift (keys and types only)\n');
console.log('| Endpoint | Status | Fields checked | Missing | Changed type |\n|---|---|---|---|---|');
for (const [name, spec] of Object.entries(ICU_FIELDS)) {
  const path = spec.path.replace('{oldest}', day(now - 365 * 86400000)).replace('{newest}', day(now));
  const res = await fetch(base + path, { headers: { Authorization: authHeader(key), Accept: 'application/json' } });
  if (!res.ok) {
    bad += 1;
    console.log(`| ${name} | ${res.status} | 0 | - | - |`);
    continue;
  }
  const live = shapePaths(await res.json());
  const fields = applicable(spec.fields, live);
  const d = drift(live, fields);
  if (d.missing.length || d.changed.length) bad += 1;
  const changed = d.changed.map((c) => `${c.path} (${c.want} → ${c.got})`).join(', ') || '-';
  console.log(`| ${name} | ${res.status} | ${fields.length} of ${spec.fields.length} | ${d.missing.join(', ') || '-'} | ${changed} |`);
}
console.log(bad ? `\n**Drift found on ${bad} endpoint(s).** Update src/icu.js, tools/icu-contract/fields.mjs and test/fixtures/icu/ together.` : '\nNo drift: the fixtures match what intervals.icu sends.');
process.exit(bad ? 1 : 0);
