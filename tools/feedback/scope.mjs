#!/usr/bin/env node
/**
 * Did a change built from feedback stay inside what feedback may change? (ADR 0053). A rider's words can shape the app;
 * they can't touch how it is checked, shipped or paid for, the rules for judging feedback, or what keeps a rider safe.
 * The build runs this on itself before it pushes; the workflow runs main's copy on the pull request.
 *
 *   node tools/feedback/scope.mjs                  this branch against origin/main, uncommitted and new files too
 *   node tools/feedback/scope.mjs --list <file>    one JSON line a file, from GitHub's list of a pull request's files
 */
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The app's drawing and wording files. Everything else is the owner's: targets, safety, keys, what is stored or sent, how
 * it is checked. A file not named here, a new one too, is protected until someone decides. Lessons and ledgers stay out:
 * every later session reads them, so they are no place for a stranger's words. */
const DRAWS = 'bookends|bottom-line|chart|cluster-draw|curve-ui|dial-draw|finish|focus|format|gauge|glance-draw|haptics|hero|icons|instructions|laps-ui|last-time|layouts|panels|platform-note|power-view|rep-bars|rest-view|riders-draw|ring|state-words|story|strip|stroke|summary-grid|talk-canned|titles|trend|voice|voice-check|wind|zone-style';
const DRAWS_LIFTS = 'body-ui|card|figure[\\w-]*|gear-draw|gear-ui|render|technique-ui|words';
const MAY = [new RegExp(`^src/(${DRAWS}|strength/(${DRAWS_LIFTS}))\\.js$`), /^[\w-]+\.css$/, /^(index|today|strength)\.html$/, /^test\/acceptance\/[\w-]+\.test\.js$/];
/** Can feedback change this file at all? @param {string} path */
export const may = (path) => MAY.some((re) => re.test(path));
/**
 * An added line that reaches out of the phone, reads what is kept on it, or runs text as code: never part of a small fix.
 * It catches a build that wandered, not someone out to fool it: code can always be written to hide. What stands between
 * a hostile change and a rider is the owner's own look before he merges.
 */
const REACHES = new RegExp([
  String.raw`\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection|importScripts|eval|Function|Image|Worker|localStorage|sessionStorage|indexedDB|child_process|serviceWorker)\b`,
  String.raw`\b(import|open|postMessage)\s*\(`, String.raw`\b(location|process|navigator)\s*(\.|\[|=)`, String.raw`\b(window|globalThis|self|top|parent|document)\s*\[`, String.raw`document\.(cookie|write)`, String.raw`\.constructor\b`,
  String.raw`https?:`, String.raw`["'\x60(=]\s*//`, String.raw`@import`, String.raw`\bsk-ant`, String.raw`ride-coach:`, String.raw`\b(phone|tab)(\?\.|\.[a-zA-Z]|\s*\[)`, String.raw`[=(,:]\s*(phone|tab)\s*[,;)]`, String.raw`\bK\b`, String.raw`\bsaved(-keys)?\.js`, String.raw`javascript:`,
  String.raw`\b(from|import)\s*["'](?!\.{1,2}/|node:(test|assert|fs)\b)`,
].join('|'));
const MARKUP = new RegExp([
  String.raw`<\s*(script|iframe|object|embed|base|link|meta|form)\b`, String.raw`\son\w+\s*=\s*["']`, String.raw`\b(src|srcset|action|formaction)\s*=\s*["'](?!\./)`,
].join('|'), 'i');
/** Bigger than this is an idea to weigh, not a fix. Tests don't count. */
export const FILES = 6;
export const LINES = 200;

/** @param {{path: string, from?: string, status?: string, added: number, removed: number, patch?: string|null}[]} files patch: null when nobody could show it @returns {string[]} what is out of bounds, in words */
export function problems(files) {
  const out = [];
  if (!files.length) out.push('nothing changed');
  for (const f of files) {
    for (const p of [f.path, f.from].filter(Boolean)) {
      if (!may(p)) out.push(`${p}: not a file feedback may change`);
    }
    if (/^test\//.test(f.path) && f.status !== 'added') out.push(`${f.path}: a check may be added, never changed or removed`);
  }
  for (const f of files) {
    if (!f.patch) out.push(`${f.path}: can't be looked through (too big, not text, or only moved)`);
    else if (f.patch.split('\n').some((l) => l.startsWith('+') && (REACHES.test(l) || MARKUP.test(l)))) out.push(`${f.path}: adds something that reaches out of the phone or runs text as code`);
  }
  const code = files.filter((f) => !/^test\//.test(f.path));
  const lines = code.reduce((n, f) => n + f.added + f.removed, 0);
  if (code.length > FILES) out.push(`${code.length} files: more than ${FILES} is an idea, not a fix`);
  if (lines > LINES) out.push(`${lines} lines: more than ${LINES} is an idea, not a fix`);
  if (code.length && !files.some((f) => /^test\//.test(f.path) && /^\+.*\btest\(/m.test(f.patch ?? ''))) out.push('no new check that fails without the change');
  return out;
}

/** GitHub's list, one JSON line a file. @param {string} text */
export const fromList = (text) => text.split('\n').filter(Boolean).map((l) => {
  const f = JSON.parse(l);
  return { status: f.status, added: f.additions, removed: f.deletions, path: f.filename, from: f.previous_filename, patch: f.patch ?? null };
});

/** This working tree against main. */
function local() {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 2 ** 20 });
  const base = git('merge-base', 'origin/main', 'HEAD').trim();
  const isNew = new Set(git('diff', '--name-only', '--no-renames', '--diff-filter=A', base).split('\n'));
  // a link reads as the file it points at, so it is never shown as looked through
  const plain = (path) => { const s = lstatSync(path, { throwIfNoEntry: false }); return !s || s.isFile(); };
  const changed = git('diff', '--numstat', '--no-renames', base).split('\n').filter(Boolean).map((l) => {
    const [a, r, path] = l.split('\t');
    const text = a !== '-' && plain(path); // "-": git takes it for something other than text
    return { path, status: isNew.has(path) ? 'added' : 'modified', added: Number(a) || 0, removed: Number(r) || 0, patch: text ? git('diff', '--no-renames', base, '--', path) : null };
  });
  const fresh = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean).map((path) => {
    const lines = plain(path) ? readFileSync(path, 'utf8').split('\n') : [];
    const text = lines.length && !lines.some((l) => l.includes('\0'));
    return { path, status: 'added', added: lines.length, removed: 0, patch: text ? lines.map((l) => `+${l}`).join('\n') : null };
  });
  return [...changed, ...fresh];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = process.argv.indexOf('--list');
  const bad = problems(at > 0 ? fromList(readFileSync(process.argv[at + 1], 'utf8')) : local());
  if (bad.length) {
    console.error(`Outside what feedback may change:\n- ${bad.join('\n- ')}\nThis one goes to the owner (label "feedback: for the owner").`);
    process.exit(1);
  }
  console.log('Inside what feedback may change.');
}
