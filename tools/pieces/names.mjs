/**
 * Which pieces main already has, read from its source: every class, id and data-… name it writes, and which tags stand, or are styled, inside which of them. This is the ceiling (ADR 0135).
 * It is worked out anew from the main that a change goes into, so nobody keeps a list: a piece that leaves main leaves the ceiling with it. And no second walk is held against
 * the first: a walk that goes further than yesterday's finds old pieces, and they are in main's source.
 */
import { execFileSync } from 'node:child_process';

/** What draws the app: the page's own scripts, sheets and pages, and what his own server adds to it (tools/local). */
const OURS = /^(src\/.*\.js|tools\/local\/[^/]+\.m?js|[^/]+\.(css|html))$/;
const WORD = /[\w-]+/g;
/** How far after its holder a tag may be written, in letters. Today's farthest is 86; at 600 a button passed in a line that only ever held a link. */
const NEAR = 120;

/** @param {{file: string, text: string}[]} files @returns {{has: (name: string) => boolean, styles: (holder: string, tag: string) => boolean, writes: (holder: string, tag: string) => boolean}} */
export function namesIn(files) {
  const names = new Set(), made = [], add = (s) => { for (const w of s.match(WORD) ?? []) names.add(w); };
  for (const { file, text } of files) {
    if (file.endsWith('.css') || file.endsWith('.html')) for (const m of text.matchAll(/[.#](-?[A-Za-z_][\w-]*)/g)) names.add(m[1]);
    for (const m of text.matchAll(/(?:class(?:Name)?|id)\s*[=:]\s*\\?["'`]([^"'`]*)/g)) { add(m[1]); for (const [, start] of m[1].matchAll(/([\w-]+-)\$\{/g)) made.push([start, text]); }
    for (const m of text.matchAll(/classList\.\w+\(([^)]*)\)/g)) add(m[1]);
    for (const m of text.matchAll(/\bdata-[a-z][\w-]*/g)) names.add(m[0]);
    for (const m of text.matchAll(/(?:<|define\(['"])([a-z]+(?:-[a-z]+)+)/g)) names.add(m[1]);
  }
  const join = (re) => files.filter((f) => re.test(f.file)).map((f) => f.text).join('\n'), css = join(/\.(css|html)$/), code = join(/\.(js|html)$/), known = new Map();
  const once = (key, ask) => { if (!known.has(key)) known.set(key, ask()); return known.get(key); };
  /** A style rule for this tag inside that holder. */
  const styles = (holder, tag) => once(`${holder} > ${tag}`, () => names.has(holder) && new RegExp(`(?:[.#[]|(?<![\\w-]))${holder}(?![\\w-])[^{},;]*[\\s>+~(]${tag}(?![\\w-])`).test(css));
  /** This tag written inside that holder: soon after it, in the same statement, and the holder not closed before. */
  const writes = (holder, tag) => once(`${holder} < ${tag}`, () => names.has(holder) && [...code.matchAll(new RegExp(`(?<![\\w-])${holder}(?![\\w-])(?=([^]{0,${NEAR}}?)(?:<${tag}\\b|['"]${tag}['"]))`, 'g'))].some(([, between]) => {
    if (/;\s*\n/.test(between)) return false; // another statement
    let open = 0; for (const [, shut] of between.matchAll(/<(\/?)[a-z]/g)) if ((open += shut ? -1 : 1) < 0) return false;
    return true;
  }));
  /** A name put together as the page runs, `w-${way}`: its end has to stand in the same file as a word of its own, in quotes or as a key. */
  const has = (n) => once(`= ${n}`, () => names.has(n) || made.some(([start, text]) => n.startsWith(start) && n.length > start.length && new RegExp(`['"]${n.slice(start.length)}['"]|(?<![\\w-])${n.slice(start.length)}:`).test(text)));
  return { has, styles, writes };
}

const git = (root, ...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });
/** The source of one commit. @param {string} root @param {string} rev */
export function sourceAt(root, rev) {
  const list = git(root, 'ls-tree', '-r', '--name-only', rev).split('\n').filter((f) => OURS.test(f));
  const raw = execFileSync('git', ['cat-file', '--batch'], { cwd: root, input: list.map((f) => `${rev}:${f}\n`).join(''), maxBuffer: 1 << 28 });
  const files = [];
  for (let at = 0, i = 0; i < list.length; i += 1) { const nl = raw.indexOf(10, at), size = Number(raw.toString('latin1', at, nl).split(' ')[2]); files.push({ file: list[i], text: raw.toString('utf8', nl + 1, nl + 1 + size) }); at = nl + 1 + size + 1; }
  return files;
}

/** The names of the main this change goes into, fetched now: GitHub checks out one commit without its past. No answer after three tries is said, never taken for a yes. */
export function mainNames(root) {
  const past = Number(git(root, 'rev-list', '--count', '--max-count=3', 'HEAD')) > 2; // a checkout with a past keeps it: --depth would cut it off at main, and the next merge there finds no common ground
  for (let go = 1; ; go += 1) {
    try { git(root, 'fetch', '-q', ...(past ? [] : ['--depth=1']), '--no-tags', 'https://github.com/ejclark/domestique', 'main:refs/pieces/main', '--force'); break; } catch (e) { if (go === 3) throw new Error(`main could not be fetched, so nobody can say which pieces are new: ${e.message.split('\n')[0]}`); }
  }
  return namesIn(sourceAt(root, 'refs/pieces/main'));
}
