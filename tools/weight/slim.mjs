#!/usr/bin/env node
/**
 * What only we read stays home: notes in the scripts, styles and pages, and the room in data files. build-site.sh runs it on the folder it hands to Pages.
 *   node tools/weight/slim.mjs <built site> [<stamp>]
 * Nothing is rewritten. A script keeps every token and every line, so it runs the same and an error on his phone still names the line in our own file; one
 * whose tokens differ afterwards, or that can't be read, goes out as it was, and tools/weight/check.mjs then stops the release.
 * stamp: the build's ?v=. A script in src/ is asked for by one address from everywhere: by two, a phone fetches it twice and runs it twice.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import acorn from './vendor/acorn.cjs';

const lines = (s) => '\n'.repeat(s.split('\n').length - 1);

/** Every token of a script, and its notes. */
function read(text, sourceType) {
  const tokens = [], notes = [];
  acorn.parse(text, { ecmaVersion: 'latest', sourceType, allowHashBang: true, onToken: tokens, onComment: (block, words, start, end) => notes.push([start, end]) });
  return { tokens, notes };
}
const word = (t) => `${t.type.label} ${t.value instanceof Object ? `${t.value.pattern}/${t.value.flags}` : t.value}`;

/** @param {string} text @param {{ address?: (spec: string) => string, sourceType?: string }} [o] address: the name a script is asked for by, given the one written down */
export function slimJs(text, { address = (s) => s, sourceType = 'module' } = {}) {
  const { tokens, notes } = read(text, sourceType), cuts = notes.map(([a, b]) => [a, b, lines(text.slice(a, b)) || ' ']);
  tokens.forEach((t, i) => {
    const before = tokens[i - 1]?.value, asked = t.type.label === 'string' && (before === 'from' || before === 'import' || (tokens[i - 1]?.type.label === '(' && tokens[i - 2]?.value === 'import'));
    if (asked && address(t.value) !== t.value) cuts.push([t.start, t.end, `'${address(t.value)}'`]);
  });
  let out = '', at = 0; for (const [a, b, put] of cuts.sort((x, y) => x[0] - y[0])) { out += text.slice(at, a) + put; at = b; }
  out += text.slice(at);
  const now = read(out, sourceType), plain = (t) => word(t).replace(/\?v=\w+$/, '');
  if (now.notes.length || now.tokens.length !== tokens.length || now.tokens.some((t, i) => plain(t) !== plain(tokens[i]))) throw new Error('the script would not be the same');
  return out;
}
/** Quoted words and addresses stay as they are. */
export const slimCss = (text) => text.replace(/"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|url\([^)]*\)|\/\*[^]*?\*\//g, (m, at) => (!m.startsWith('/*') ? m : /[\s;{}]/.test(text[at - 1] ?? ' ') || /[\s;{}]/.test(text[at + m.length] ?? ' ') ? '' : '/**/')).replace(/\n\s*\n/g, '\n');
export const slimJson = (text) => JSON.stringify(JSON.parse(text));
/** A page: its own notes, and those in the scripts and styles that stand in it. */
export const slimHtml = (text) => text.replace(/(<script\b[^>]*>)([^]*?)(<\/script>)|(<style\b[^>]*>)([^]*?)(<\/style>)|<(pre|textarea)\b[^]*?<\/\7>|<!--[^]*?-->/g, (m, a, js, z, c, css, y) => {
  if (a) { const kind = /type="([^"]*)"/.exec(a)?.[1] ?? ''; return !js.trim() || (kind && !/^(module|text\/javascript)$/.test(kind)) ? m : a + slimJs(js, { sourceType: kind === 'module' ? 'module' : 'script' }) + z; }
  return c ? c + slimCss(css) + y : m.startsWith('<!--') ? '' : m;
});

const BY = { '.js': slimJs, '.mjs': slimJs, '.css': slimCss, '.html': slimHtml, '.json': slimJson, '.webmanifest': slimJson };
/** @param {string} name @param {string} text @param {object} [o] @returns {string|null} null: not a kind that this knows */
export const slim = (name, text, o) => BY[extname(name)]?.(text, o) ?? null;

export const filesIn = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)]));

/** The whole site. @returns {string[]} files that went out as they were, and why */
export function slimSite(site, stamp) {
  const left = [];
  for (const file of filesIn(site)) {
    if (!BY[extname(file)]) continue;
    const text = readFileSync(file, 'utf8'); if (!text.trim()) continue;
    const address = (spec) => (stamp && /^\.\.?\/[^?]*\.js$/.test(spec) && dirname(join(dirname(file), spec)) === join(site, 'src') ? `${spec}?v=${stamp}` : spec);
    try { const out = slim(file, text, { address }); if (out !== text) writeFileSync(file, out); } catch (e) { left.push(`${relative(site, file)}: ${e.message}`); }
  }
  return left;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) for (const l of slimSite(process.argv[2], process.argv[3])) console.error(`slim: left as it was, ${l}`);
