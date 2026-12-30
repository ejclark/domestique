#!/usr/bin/env node
/**
 * Where in our own code is this? For an error from the live app, whose scripts are bundled: builds that release again, here, and reads its maps. Maps are never published.
 *   node tools/bundle/where.mjs <commit> b/app-1A2B3C4D.js:1:52344 [more...]
 */
import { execFileSync as run } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundle } from './bundle.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** @param {string} site one that was built with maps @param {string} place b/file.js:line:column, as Chrome says it @returns {string} src/file.js:line */
export function where(site, place) {
  const [, file, line, col] = /([\w-]+\.js)(?:\?[^:]*)?:(\d+):(\d+)/.exec(place) ?? []; if (!file) return `not a place: ${place}`;
  const at = new SourceMap(JSON.parse(readFileSync(join(site, 'b', `${file}.map`), 'utf8'))).findEntry(line - 1, col - 1);
  return at.originalSource ? `${at.originalSource.replace(/^(\.\.\/)+/, '').replace(/^places:/, '')}:${at.originalLine + 1}` : `nothing at ${place}`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [commit, ...places] = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), 'where-'));
  try {
    run('bash', ['-c', `git archive ${JSON.stringify(commit)} | tar -x -C ${dir}`], { cwd: ROOT }); await bundle(dir, commit.slice(0, 7), { maps: true });
    for (const p of places) console.log(`${p}  ${where(dir, p)}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
