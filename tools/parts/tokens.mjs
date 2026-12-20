#!/usr/bin/env node
/**
 * Colour jobs for agents: every theme.css token with its kind, job, night and
 * day value, and each declared pair's contrast (ratio, need, pass or known
 * failure). The same registry (src/tokens.js) the gallery's "Colour jobs"
 * section shows people, so the two can't drift.
 *
 *   npm run parts:tokens                   JSON (default)
 *   npm run parts:tokens -- --text         one fact per line
 *   npm run parts:tokens -- --kind status  one kind
 *
 * Exits 0 always; `npm test` is the gate (test/parts/tokens.test.js).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tokenTable, KINDS } from '../../src/tokens.js';

const THEME = new URL('../../theme.css', import.meta.url);

/**
 * The token records, optionally of one kind.
 * @param {{kind?: string, css?: string}} [o] css defaults to this checkout's theme.css
 */
export function tokensJson({ kind, css = readFileSync(THEME, 'utf8') } = {}) {
  return tokenTable(css).filter((t) => !kind || t.kind === kind);
}

/**
 * One fact per line, grep-able: `--name kind: job`, then `--name night|day
 * value`, then `--name on --surface theme ratio/need pass|FAIL|known`.
 * @param {ReturnType<typeof tokensJson>} rows
 */
export function tokensText(rows) {
  return rows.flatMap((t) => [
    `--${t.name} ${t.kind}: ${t.job}`,
    `--${t.name} night ${t.night}`,
    `--${t.name} day ${t.day}`,
    ...t.pairs.map((p) => `--${t.name} on --${p.on} ${p.theme} ${p.ratio ?? 'n/a'}/${p.need} ${p.ok ? 'pass' : p.known ? `known: ${p.known}` : 'FAIL'}`),
  ]).join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const kind = arg('--kind');
  if (kind && !KINDS[kind]) {
    console.error(`unknown kind "${kind}"; one of: ${Object.keys(KINDS).join(', ')}`);
    process.exit(2);
  }
  const rows = tokensJson({ kind });
  console.log(process.argv.includes('--text') ? tokensText(rows) : JSON.stringify(rows, null, 2));
}
