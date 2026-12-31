#!/usr/bin/env node
/**
 * What only we read stays home: notes in the pages and in styles, and the room in data files. build-site.sh runs it on the folder it hands to Pages.
 *   node tools/weight/slim.mjs <built site>
 * Scripts are the bundler's (tools/bundle). A file that can't be read goes out as it was, and tools/weight/check.mjs then stops the release.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Quoted words and addresses stay as they are. */
export const slimCss = (text) => text.replace(/"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|url\([^)]*\)|\/\*[^]*?\*\//g, (m, at) => (!m.startsWith('/*') ? m : /[\s;{}]/.test(text[at - 1] ?? ' ') || /[\s;{}]/.test(text[at + m.length] ?? ' ') ? '' : '/**/')).replace(/\n\s*\n/g, '\n');
export const slimJson = (text) => JSON.stringify(JSON.parse(text));
/** A page's own notes; what stands in a script, a style or a <pre> is not one. */
export const slimHtml = (text) => text.replace(/<(script|style|pre|textarea)\b[^]*?<\/\1>|<!--[^]*?-->/g, (m) => (m.startsWith('<!--') ? '' : m));

const BY = { '.css': slimCss, '.html': slimHtml, '.json': slimJson, '.webmanifest': slimJson };
/** @param {string} name @param {string} text @returns {string|null} null: not a kind that this knows */
export const slim = (name, text) => BY[extname(name)]?.(text) ?? null;

export const filesIn = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)]));

/** The whole site. @returns {string[]} files that went out as they were, and why */
export function slimSite(site) {
  const left = [];
  for (const file of filesIn(site)) {
    if (!BY[extname(file)]) continue;
    const text = readFileSync(file, 'utf8'); if (!text.trim()) continue;
    try { const out = slim(file, text); if (out !== text) writeFileSync(file, out); } catch (e) { left.push(`${relative(site, file)}: ${e.message}`); }
  }
  return left;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) for (const l of slimSite(process.argv[2])) console.error(`slim: left as it was, ${l}`);
