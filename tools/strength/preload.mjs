#!/usr/bin/env node
/**
 * The lifting page names every script it opens with, up front (<link rel="modulepreload">). Without the list a browser only learns what a script
 * needs once it has read it: seven rounds of asking, one behind the other, and each costs a slow phone network its full wait.
 *   node tools/strength/preload.mjs          writes the list into strength.html, from what main.js imports
 *   node tools/strength/preload.mjs --check  says what has changed since, and writes nothing
 * A script missing from the list only comes a little later. One that is listed and not needed is fetched for nothing, so the test holds to that.
 * The built site puts its version behind what one script straight in src/ imports from another (.github/workflows/build-site.sh). Under that name it is
 * another file to a browser, so a script that is only ever asked for that way is left out.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url), PAGE = new URL('strength.html', ROOT);
const FROM = '  <!-- what main.js opens with, asked for at once: node tools/strength/preload.mjs writes this list -->\n', TO = '  <!-- the list ends -->\n';
/** The files a script imports before it runs; import() is left out: that comes later. @param {string} src @returns {string[]} */
export const importsOf = (src) => [...src.matchAll(/(?:^|\n|;|\})\s*(?:import|export)\s*(?:[^'"()]*?from\s*)?['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
/** Every script the page has to have before it is ready, nearest first. @returns {Map<string, Buffer>} */
export function opensWith(first = 'src/strength/main.js') {
  const files = new Map(), left = [first];
  for (let f = left.shift(); f; f = left.shift()) {
    if (files.has(f) || !existsSync(new URL(f, ROOT))) continue;
    files.set(f, readFileSync(new URL(f, ROOT)));
    left.push(...importsOf(files.get(f).toString()).map((i) => posix.normalize(posix.join(posix.dirname(f), i))));
  }
  return files;
}
/** What the list names: what is asked for by its plain name on the built site too. @returns {string[]} */
export function toList(files = opensWith()) {
  const plain = new Set(), left = [[[...files.keys()][0], false]], seen = new Set();
  for (let next = left.shift(); next; next = left.shift()) {
    const [f, stamped] = next, key = `${f} ${stamped}`;
    if (seen.has(key) || !files.has(f)) continue;
    seen.add(key);
    if (!stamped) plain.add(f);
    for (const i of importsOf(files.get(f).toString())) left.push([posix.normalize(posix.join(posix.dirname(f), i)), posix.dirname(f) === 'src' && /^\.\/[a-z0-9-]+\.js$/.test(i)]);
  }
  return [...plain];
}
/** The scripts a page's list names. @param {string} html @returns {string[]} */
export const listed = (html) => [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);
/** The page with a list of these. @param {string} html @param {string[]} files */
export function withList(html, files) {
  const list = files.length ? `${FROM}${files.map((f) => `  <link rel="modulepreload" href="${f}">\n`).join('')}${TO}` : '', at = html.indexOf(FROM);
  if (at >= 0) return html.slice(0, at) + list + html.slice(html.indexOf(TO) + TO.length);
  return html.replace(/( *)<\/head>/, (end) => list + end); // behind the sheets: a page with no looks is no use
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = readFileSync(PAGE, 'utf8'), want = toList(), has = listed(html);
  const more = want.filter((f) => !has.includes(f)), gone = has.filter((f) => !want.includes(f));
  console.log(`${want.length} scripts; new: ${more.join(' ') || 'none'}; no longer needed: ${gone.join(' ') || 'none'}`);
  if (!process.argv.includes('--check')) writeFileSync(PAGE, withList(html, want));
}
