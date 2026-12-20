#!/usr/bin/env node
/**
 * Part health for agents: every piece, variant and mock state checked from
 * its drawing (src/part-health.js), the same cells the gallery's Health
 * section shows people (parts.html?health), from the same code.
 *
 *   npm run parts:health             one fact per line: one line per cell, then the counts
 *   npm run parts:health -- --json   the rows as JSON (id, level, title, cells with checks)
 *   npm run parts:health -- --id gauge.power   one piece
 *
 * Exits 1 when any cell fails, so a script can gate on it.
 */
import { pathToFileURL } from 'node:url';
import { CATALOG } from '../../src/part-catalog.js';
import { healthAll, healthCounts, healthText } from '../../src/part-health.js';

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--id');
  const id = i > 0 ? process.argv[i + 1] : null;
  if (id && !CATALOG[id]) { console.error(`no part ${id}`); process.exit(2); }
  const rows = healthAll(CATALOG).filter((r) => !id || r.id === id);
  console.log(process.argv.includes('--json') ? JSON.stringify(rows, null, 2) : healthText(rows));
  process.exitCode = healthCounts(rows).fail ? 1 : 0;
}
