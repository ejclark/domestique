#!/usr/bin/env node
/**
 * The bench (ADR 0113): checks that weren't earning their keep on lifting sit here whole, off by default, until something shows they
 * are needed. One list, metrics/bench.jsonl; nothing runs and nothing costs a token while a check sits.
 *
 *   node tools/loop/bench.mjs                    the list: state, reason, last sign of life, and what to ask the owner
 *   node tools/loop/bench.mjs try "<miss>" --sha <version that had the fault> --caught none|<id,id> --how "<what was run, what it said>"
 *   node tools/loop/bench.mjs due                is this branch the one lifting change in ten that gets the benched checks as well?
 *   node tools/loop/bench.mjs back <id> --why "<why>"        off the bench by hand
 *
 * How a check comes back: every new lifting miss asks "would anything on the bench have caught this?", tried on the version that had
 * the fault. A yes puts it back in use by itself. ASK_AFTER misses without one: the owner is asked whether to retire it. Never by itself.
 * One change in EVERY runs the benched checks anyway, so a gap nobody wrote down has a chance to show. Code picks it, from the change's
 * first commit, so nobody chooses and asking twice gives the same answer.
 * Never on the bench: what guards saved data, sign-in, private details, pain or safety (GUARDS). Those get a fresh reader instead.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const EVERY = 10, ASK_AFTER = 10;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const FILE = fileURLToPath(new URL('../../metrics/bench.jsonl', import.meta.url));

/** Files that ride along with any change and don't say what it is about. */
const ALONG = /^(test|docs|metrics)\/|^(?!CLAUDE)[^/]+\.md$/;
const LIFTING = /^(src\/(strength|lifter3d)\/|strength[^/]*\.(html|css)$|lift[^/]*\.css$|tools\/(lifter3d|season|strength|finish|local|lesson)\/)/;

/** What a check on the bench must never leave unguarded. The lens is the checklist the fresh reader takes. */
export const GUARDS = [
  { lens: 'data', what: 'saved data', file: /^(src\/strength\/(store|settle|lift-rows|leave-out|open-lift|watch-save|watch-match|body-log|buddy-log)\.js|src\/strength\/finish\/.*(save|store|keep)|tools\/local\/(keep|serve|page)\.m?js)/, line: /localStorage|indexedDB|sessionStorage|\.(setItem|getItem|removeItem)\(|\brows\.(put|delete|clear)\(|\bsettleLift\(|\bstore\.(save|set|put|add|remove|delete|clear)\w*\(|\bsaved?[A-Z]\w*\(/ },
  { lens: 'security-privacy', what: 'sign-in and private details', file: /(^|\/)(sign|account|auth|private|claude|buddy|buddy-report|ask-lift|watch-icu)\.m?js$|\/[^/]*(sign-|account|private|claude)[^/]*\.m?js$/i, line: /fetch\(|https?:\/\/|authHeader|(api[_-]?key|secret|token|password|bearer)/i },
  { lens: 'product', what: 'pain and safety', file: /^src\/strength\/(.*(hurt|torn|safety|limits|felt)[^/]*|put-down|plates[^/]*|next-load|progression|build-up|buddy-plan|getin|kick-up)\.js$/, line: /\b(pain(?!t)|hurt|injur|dizz|sharp\b|numb\b|faint(ed|ing)?\b|911\b|doctor\b|stop at once)/i },
];

/** Is this change about lifting and nothing else? One ride or shared file and it isn't: those keep every check. @param {string[]} files */
export function isLifting(files) {
  const own = files.filter((f) => !ALONG.test(f));
  return own.length > 0 && own.every((f) => LIFTING.test(f));
}

/** One in EVERY, by code. @param {string|null} key the change's first commit; none yet: not picked */
export const picked = (key) => Boolean(key) && parseInt(createHash('sha256').update(String(key)).digest('hex').slice(0, 8), 16) % EVERY === 0;

/** The list: rows with a state open or move an item, rows with a miss are tried on every item benched at that time. @param {string} text */
export function fold(text) {
  const items = new Map();
  for (const l of text.split('\n').filter((x) => x.trim())) {
    const r = JSON.parse(l);
    if (r.miss) {
      for (const it of items.values()) {
        if (it.state !== 'benched') continue;
        const hit = r.caught.includes(it.id);
        it.tried += 1;
        if (hit) Object.assign(it, { state: 'back', sign: `${r.at}: would have caught "${r.miss}" (${r.sha})` });
      }
    } else items.set(r.id, { sign: 'none since it was benched', ...items.get(r.id), ...r, tried: r.state === 'benched' ? 0 : items.get(r.id)?.tried ?? 0 });
  }
  return [...items.values()];
}
export const load = (file = FILE) => (existsSync(file) ? fold(readFileSync(file, 'utf8')) : []);
export const benched = (id, items = load()) => items.some((x) => x.id === id && x.state === 'benched');

/**
 * What the bench changes in the lenses a lifting change needs. The builder's own walk is off, unless this is the one in ten or the change
 * touches pain or safety; saved data, sign-in and private details go to a fresh reader, whom nothing here switches off.
 * @param {{id: string, name: string, why: string, files: string[], content: string[], independent: string[]}[]} routed
 * @param {{files: string[], lines?: string[], key?: string|null, items?: object[], lenses?: {id: string, name: string}[]}} o
 */
export function sit(routed, { files, lines = [], key = null, items = load(), lenses = [] }) {
  if (!files.some((f) => LIFTING.test(f))) return routed;
  const out = routed.map((r) => ({ ...r }));
  let pain = false;
  for (const g of GUARDS) {
    const hit = files.filter((f) => !ALONG.test(f) && g.file.test(f));
    const line = lines.some((l) => g.line.test(l));
    if (!hit.length && !line) continue;
    pain ||= g.what === 'pain and safety';
    const on = hit.length ? hit : [`a line about ${g.what}`];
    const had = out.find((r) => r.id === g.lens);
    if (had) had.independent = [...new Set([...had.independent, ...on])];
    else out.push({ id: g.lens, name: lenses.find((l) => l.id === g.lens)?.name ?? g.lens, why: `it touches ${g.what}`, files: hit, content: [], independent: on });
  }
  // The guards hold whatever the bench says and whatever else the change touches; only the builder's own walk can sit.
  if (pain || !isLifting(files) || !benched('self-review', items) || picked(key)) return out;
  return out.map((r) => (r.independent.length ? r : { ...r, bench: true }));
}

/** What the one change in ten runs on top, every benched check by name; empty for any other change. @param {string[]} files @param {string|null} key */
export const spotCheck = (files, key, items = load()) => (isLifting(files) && picked(key) ? items.filter((x) => x.state === 'benched') : [])
  .map((x, i) => `${i ? '' : 'This is the one lifting change in ten that gets what is on the bench as well. Does it find something? Log it either way.\n'}- ${x.id}: ${x.run}`);

/** The question every new miss gets, or nothing when the bench is empty. */
export function question(items = load()) {
  const b = items.filter((x) => x.state === 'benched');
  return b.length ? `If it is about lifting: would anything on the bench have caught it (${b.map((x) => x.id).join(', ')})? Try it on the version that had the fault, then: node tools/loop/bench.mjs try "<miss, generic words>" --sha <that version> --caught none|<id> --how "<what it said>"` : '';
}

/** Plain text, one check a block. */
export function text(items) {
  if (!items.length) return 'The bench is empty.';
  return items.flatMap((x) => [`- ${x.id}, ${x.state}: ${x.name}`, `    why: ${x.why}`, `    last sign of life: ${x.sign}; ${x.tried} misses tried`, `    to run it: ${x.run}`,
    ...(x.state === 'benched' && x.tried >= ASK_AFTER ? [`    ASK HIM: ${x.tried} misses and it would have caught none. Retire "${x.name}"?`] : [])]).join('\n');
}

/** One row for a miss, checked. */
export function tryRow({ miss, sha, caught, how }, items, now = new Date()) {
  if (!miss || !/^[0-9a-f]{7,40}$/.test(String(sha)) || !caught || String(how ?? '').length < 15) throw new Error('try "<miss>" --sha <version that had the fault> --caught none|<id,id> --how "<what was run and what it said>"');
  const ids = caught === 'none' ? [] : String(caught).split(',').map((s) => s.trim());
  const no = ids.find((id) => !benched(id, items));
  if (no) throw new Error(`${no} isn't on the bench; there: ${items.filter((x) => x.state === 'benched').map((x) => x.id).join(', ')}`);
  return { miss, at: now.toISOString().slice(0, 10), sha, caught: ids, how };
}

const git = (args, cwd) => { try { return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256e6 }).toString().trim(); } catch { return ''; } };
/** A change's first commit: it stays the same however often main is merged in. @param {string} base @param {string} [head] @param {string} [cwd] */
export const firstOf = (base, head = 'HEAD', cwd = ROOT) => git(['rev-list', '--first-parent', '--reverse', `${base}..${head}`], cwd).split('\n')[0] || null;

/**
 * The lines a change puts in or takes out of the app's own code: no tests, words or ledgers, no comments. A guard taken out counts as much
 * as one put in. Without a head: the working tree, new files whole.
 * @param {string[]} files @param {string} base @param {string} [head] @param {string} [cwd]
 */
export function ownLines(files, base, head = '', cwd = ROOT) {
  const own = files.filter((f) => !ALONG.test(f));
  if (!own.length) return [];
  const from = git(['merge-base', base, head || 'HEAD'], cwd) || base;
  const out = git(['diff', '-U0', from, ...(head ? [head] : []), '--', ...own], cwd).split('\n').filter((l) => /^[+-](?![+-]{2} )/.test(l)).map((l) => l.slice(1));
  if (!head) for (const f of git(['ls-files', '--others', '--exclude-standard', '--', ...own], cwd).split('\n').filter(Boolean)) try { out.push(...readFileSync(join(cwd, f), 'utf8').split('\n')); } catch { /* gone: nothing to read */ }
  return out.filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l));
}

function main(a) {
  const opt = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : undefined);
  const items = load();
  const add = (r) => appendFileSync(FILE, `${JSON.stringify(r)}\n`);
  if (a[0] === 'try') {
    const r = tryRow({ miss: a[1], sha: opt('--sha'), caught: opt('--caught'), how: opt('--how') }, items);
    add(r);
    return r.caught.length ? `Back in use: ${r.caught.join(', ')}. Tell the owner in one line.` : text(load());
  }
  if (a[0] === 'back') {
    if (!benched(a[1], items) || !opt('--why')) throw new Error('back <id on the bench> --why "<why>"');
    add({ id: a[1], state: 'back', at: new Date().toISOString().slice(0, 10), sign: opt('--why') });
    return `${a[1]} is back in use.`;
  }
  if (a[0] === 'due') { const k = firstOf('origin/main'); return k ? `${picked(k) ? 'Yes: run what is on the bench too' : 'No'} (by its first commit, ${k.slice(0, 8)}).` : 'Commit first: the pick goes by the first commit of the change.'; }
  return text(items);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(main(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
