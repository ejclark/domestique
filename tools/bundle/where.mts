#!/usr/bin/env node
/**
 * Where in our own code is this? For an error from the live app, whose scripts are bundled: builds that release again, here, and reads its maps. Maps are never published.
 *   node tools/bundle/where.mts <commit> b/app-1A2B3C4D.js:1:52344 [more...]
 */
import { execFileSync as run } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { SourceMap, type SourceMapping } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** @param site one that was built with maps @param place b/file.js:line:column, as Chrome says it @returns src/file.js:line */
export function where(site: string, place: string): string {
  const [, file, line, col] = /([\w-]+\.[jt]s)(?:\?[^:]*)?:(\d+):(\d+)/.exec(place) ?? []; if (!file) return `not a place: ${place}`;
  const at = new SourceMap(JSON.parse(readFileSync(join(site, 'b', `${file}.map`), 'utf8'))).findEntry(Number(line) - 1, Number(col) - 1) as SourceMapping;
  return at.originalSource ? `${at.originalSource.replace(/^webpack:\/\/\/(\.\/)?/, '')}:${at.originalLine + 1}` : `nothing at ${place}`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [commit, ...places] = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), 'where-'));
  try {
    if (!/^[\w][\w./~^-]*$/.test(commit)) throw new Error(`not a commit: ${commit}`); // it goes to a shell, and a version can come from anyone's report
    run('bash', ['-c', `git archive ${JSON.stringify(commit)} | tar -x -C ${dir}`], { cwd: ROOT }); run('bash', [join(ROOT, '.github/workflows/build-site.sh'), dir, join(dir, '_site'), commit], { env: { ...process.env, MAPS: '1' }, stdio: ['ignore', 'ignore', 'inherit'] });
    for (const p of places) console.log(`${p}  ${where(join(dir, '_site'), p).replace(/^src\/.*?\.js(?=:)/, (f) => (existsSync(join(dir, f)) ? f : f.replace(/js$/, 'ts')))}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
