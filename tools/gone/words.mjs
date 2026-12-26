/** Every string a version's code holds, read without running it: comments and regexes skipped, `a ${x} b` as "a … b". */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** @param {string} code @returns {string[]} */
export function strings(code) {
  const out = [];
  let i = 0;
  let last = ''; // the last sign that isn't space: after a value a / divides, else it opens a regex
  const quoted = (end) => {
    let s = '';
    for (i += 1; i < code.length && code[i] !== end; i += 1) {
      if (code[i] === '\\') { i += 1; s += code[i] === 'n' ? ' ' : code[i]; } else if (end === '`' && code[i] === '$' && code[i + 1] === '{') { i += 2; s += '…'; script(true); i -= 1; } else s += code[i];
    }
    i += 1;
    out.push(s);
    last = 'x';
  };
  const script = (inside) => {
    for (let deep = 0; i < code.length;) {
      const c = code[i];
      if (inside && c === '}' && deep === 0) { i += 1; return; }
      if (c === '{') deep += 1;
      if (c === '}') deep -= 1;
      if (c === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i += 1; continue; }
      if (c === '/' && code[i + 1] === '*') { const end = code.indexOf('*/', i + 2); i = end < 0 ? code.length : end + 2; continue; }
      if (c === '/' && (last === '' || /[=(,:;!&|?{}[+*%~^<>]/.test(last) || /\b(return|typeof|case)$/.test(code.slice(Math.max(0, i - 9), i).trimEnd()))) {
        let set = false;
        for (i += 1; i < code.length && (code[i] !== '/' || set) && code[i] !== '\n'; i += 1) { if (code[i] === '\\') i += 1; else if (code[i] === '[') set = true; else if (code[i] === ']') set = false; }
        i += 1; last = 'x'; continue;
      }
      if (c === "'" || c === '"' || c === '`') { quoted(c); continue; }
      if (!/\s/.test(c)) last = c;
      i += 1;
    }
  };
  script(false);
  return out;
}

/** The lines a version's src/ and pages hold: words with a space in them. @param {string} root */
export function wordsIn(root) {
  const got = new Set();
  const add = (s) => { const t = s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); if (/\p{L}{2}.* .*\p{L}{2}/u.test(t) && !/[{};=]/.test(t)) got.add(t); };
  const into = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) into(p); else if (f.endsWith('.js')) strings(readFileSync(p, 'utf8')).forEach(add); } };
  into(join(root, 'src'));
  for (const f of readdirSync(root).filter((x) => x.endsWith('.html'))) readFileSync(join(root, f), 'utf8').replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, '').split(/<[^>]*>/).forEach(add);
  return [...got];
}
