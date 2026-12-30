#!/usr/bin/env node
/**
 * Films poses that the app doesn't have yet: puts the files of tools/lifter3d/next/ (their paths with + for /, and .txt) in their places on this machine alone, then runs how.mjs. For GitHub's machine, which is thrown away after:
 *   node tools/look/ask.mjs run tools/lifter3d/next.mjs row --films --side 480 --out "{out}"
 * The app and every check of it stay as they are until the pictures are there; then the files go in for good, with their pictures, and this goes away.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), NEXT = fileURLToPath(new URL('./next/', import.meta.url));
if (!process.env.CI) { console.error('on GitHub\'s machine only: it writes over the app\'s own files'); process.exit(2); }
for (const f of readdirSync(NEXT)) copyFileSync(`${NEXT}${f}`, `${ROOT}${f.replace(/\.txt$/, '').replaceAll('+', '/')}`);
execFileSync(process.execPath, [`${ROOT}tools/lifter3d/how.mjs`, ...process.argv.slice(2)], { stdio: 'inherit' });
