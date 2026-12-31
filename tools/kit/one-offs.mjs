#!/usr/bin/env node
/**
 * How many style files a page loads and how many looks its buttons have, so that both only go down (ADR 0136). A look is a rule that gives a button its shape or color:
 * a border, a corner or a ground. Where it stands, how big it is and what it does when pressed are not counted.
 *
 *   node tools/kit/one-offs.mjs [strength.html] [--json | --list]
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url), read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const SHAPE = /(?:^|[;\s{])(?:border(?:-radius|-color)?|background(?:-color)?)\s*:/, STATE = /:(?:hover|focus|focus-visible|active|disabled)|\[(?:aria-|data-)|\[disabled/;
/** The part of a selector that the rule is about: after the last space, > or ~ that isn't inside brackets. */
const subject = (s) => { let d = 0, at = 0; [...s].forEach((c, i) => { if ('([' .includes(c)) d += 1; else if (')]'.includes(c)) d -= 1; else if (!d && /[\s>~+]/.test(c)) at = i + 1; }); return s.slice(at); };
const split = (list) => { const out = ['']; let d = 0; for (const c of list) { if ('(['.includes(c)) d += 1; if (')]'.includes(c)) d -= 1; if (c === ',' && !d) out.push(''); else out[out.length - 1] += c; } return out.map((s) => s.trim()).filter(Boolean); };

/** @param {string} page @returns {{sheets: string[], looks: string[]}} */
export function oneOffs(page = 'strength.html') {
  const html = read(page), sheets = [...html.matchAll(/<link rel="stylesheet" href="(?!https?:)([^"]+)"/g)].map((m) => m[1]);
  const names = new Set([...html.matchAll(/<button\b[^>]*?class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).map((c) => `.${c}`)), ids = new Set([...html.matchAll(/<button\b[^>]*?id="([^"]+)"/g)].map((m) => `#${m[1]}`));
  const looks = new Set();
  for (const f of sheets) for (const [, list, body] of read(f).replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!SHAPE.test(` ${body}`)) continue;
    for (const sel of split(list)) { const s = subject(sel); if (STATE.test(s) || /::/.test(s)) continue; const parts = s.match(/[.#]?[\w-]+/g) ?? []; if (parts.some((p) => p === 'button' || names.has(p) || ids.has(p))) looks.add(sel.replace(/\s+/g, " ")); }
  }
  return { sheets, looks: [...looks].sort() };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sheets, looks } = oneOffs(process.argv.slice(2).find((a) => a.endsWith('.html')));
  if (process.argv.includes('--json')) console.log(JSON.stringify({ sheets: sheets.length, looks: looks.length })); else console.log(`${sheets.length} style files, ${looks.length} button looks${process.argv.includes('--list') ? `\n${sheets.join(' ')}\n${looks.join('\n')}` : ''}`);
}
