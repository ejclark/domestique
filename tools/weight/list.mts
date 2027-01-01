#!/usr/bin/env node
/** Writes files.json: this version, and a short hash of every file a phone may ask for, and which scripts each page can ever need (tools/bundle). The last step of build-site.sh; sw.ts holds a page to it (docs/adr/0131). node tools/weight/list.mts <built site> <version> */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { filesIn } from './slim.mts';

/** 72 bits: two files with the same one won't happen in our lifetime. */
export const hashOf = (bytes) => createHash('sha256').update(bytes).digest().subarray(0, 9).toString('base64url');
/** Not on it: what always comes fresh, our own numbers, and the hearing test, which isn't kept. */
const OFF = /^(version\.json|files\.json|pages\.json|sw\.[jt]s|(metrics|test|voice|two-mics)\/)/;
export function list(site, version) {
  const pages = join(site, 'pages.json'), files = Object.fromEntries(filesIn(site).map((f) => relative(site, f)).filter((f) => !OFF.test(f)).sort().map((f) => [f, hashOf(readFileSync(join(site, f)))]));
  writeFileSync(join(site, 'files.json'), JSON.stringify({ version, files, pages: existsSync(pages) ? JSON.parse(readFileSync(pages, 'utf8')) : {} })); rmSync(pages, { force: true });
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) list(process.argv[2], process.argv[3]);
