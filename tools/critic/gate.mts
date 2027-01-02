#!/usr/bin/env node
/**
 * The hard gate (ADR 0083): a judged page doesn't ship unless the critics have looked at exactly this version of it, and
 * somebody has answered every point where they say a person would stop. Plain code, no model, well under a second. It runs inside
 * `npm test` on every push and pull request, and first thing in tools/ci/push.mts.
 *
 * Each reading and each answer is a file of its own in metrics/critic/rows/ (ADR 0129): in one shared list any two finished changes
 * clashed, and two branches took the same number. metrics/critic.jsonl holds the older ones and is only read. A page nobody read that shows
 * and says what a read one did is GitHub's to clear, by a walk of its own (same.mts).
 *
 * A receipt carries the fingerprint of the page's own files: change one letter that can reach the
 * screen or the coach's mouth and the receipt no longer fits. What it can't prove: that the reader read well. critic.mts
 * makes a lazy one hard (codes only the pictures show, a spoilt picture that must be reported); a liar with the repo open could still write a row.
 *
 *   node tools/critic/gate.mts          the pages that may not ship, and why; exit 1 when there are any
 *   node tools/critic/gate.mts --json
 *   node tools/critic/gate.mts --owed   only the names of the pages that wait for a reading and for nothing else; always exit 0
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RUN = 'node tools/critic/critic.mts';
const on = (page) => (page === 'strength.html' ? '' : ` --page ${page}`);

const local = (href) => href && !/^([a-z]+:|\/\/|#|data:)/i.test(href);
const clean = (href) => href.split(/[?#]/)[0];

/** The files a page's file points at: scripts, sheets, imports, pictures in a sheet. */
export function links(file: string, text: string) {
  const out = [];
  if (file.endsWith('.html')) {
    for (const m of text.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) out.push(m[1]);
    for (const m of text.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)) out.push(/href="([^"]+)"/.exec(m[0])?.[1] ?? '');
    for (const m of text.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)) out.push(m[1]);
  }
  if (file.endsWith('.css')) for (const m of text.matchAll(/(?:@import\s+|url\()\s*["']?([^"')\s]+)/g)) out.push(m[1]);
  if (/\.m?[jt]s$|\.html$/.test(file)) for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+)["']/g)) out.push(m[1]);
  return out.filter(local).map((h) => normalize(join(dirname(file), clean(h))));
}

/** Every file under a folder that runs. */
function folder(root, dir) {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir)).flatMap((f) => (statSync(join(root, dir, f)).isDirectory() ? folder(root, join(dir, f)) : /\.(m?[jt]s|css|html|json|py|sh)$/.test(f) ? [join(dir, f)] : []));
}

/** Everything that can reach this page's screen or speaker, sorted. @param also folders that feed it from outside */
export function filesOf(root: string, page: string, also: string[] = []) {
  const got = new Set<string>();
  const todo = [page, ...also.flatMap((d) => folder(root, d))];
  while (todo.length) {
    const asked = todo.pop(), f = [asked, asked.replace(/js$/, 'ts')].find((x) => existsSync(join(root, x))) ?? asked; // a page names a script as the browser sees it
    if (got.has(f) || !existsSync(join(root, f)) || !statSync(join(root, f)).isFile()) continue;
    got.add(f);
    if (/\.(m?[jt]s|css|html)$/.test(f)) todo.push(...links(f, readFileSync(join(root, f), 'utf8')));
  }
  return [...got].sort();
}

/** One hash over all of them. */
export function fingerprint(root, page, also?) {
  const h = createHash('sha256');
  for (const f of filesOf(root, page, also)) h.update(`${f}\0`).update(readFileSync(join(root, f))).update('\0');
  return h.digest('hex').slice(0, 16);
}

/** The ledger as receipts with their answers. Rows only ever get added: {id, page, fingerprint, stops: [{n, moment, what}]}, {id, stop, answer}. */
export function receipts(text) {
  const byId = new Map();
  for (const line of text.split('\n').filter((l) => l.trim())) {
    const r = JSON.parse(line);
    if (r.page) byId.set(byId.has(r.id) ? `${r.id} ${r.fingerprint}` : r.id, { ...r, answers: {} }); // two branches gave the same number: neither pushes the other out
    else if (r.stop && byId.has(r.id)) {
      const raised = [...byId.values()].filter((x) => x.id === r.id && x.stops?.some((s) => String(s.n) === String(r.stop))).at(-1); // of two that share a number, the one that raised it
      (raised ?? byId.get(r.id)).answers[r.stop] = r.answer;
    }
  }
  return [...byId.values()];
}

/** A receipt for the same walk stands on the one that was read: its stops and answers are that one's. */
export function openStops(row, all) {
  const read = row.kind === 'same' ? all.find((r) => r.id === row.of && r.kind !== 'same') : row;
  if (!read) return [{ n: 0, moment: '', what: `receipt ${row.id} stands on ${row.of}, which isn't there` }];
  return (read.stops ?? []).filter((s) => !(row.answers[s.n] ?? read.answers[s.n])).map((s) => ({ ...s, id: read.id }));
}

/** The old list and the rows that are a file each, as one text receipts() can read: the oldest first, an answer after what it answers. @param files what is in them */
export function together(list: string, files: string[]) {
  const own = files.map((f) => JSON.parse(f)).sort((a, b) => Number(!a.page) - Number(!b.page) || (a.made < b.made ? -1 : a.made > b.made ? 1 : a.id < b.id ? -1 : 1));
  return [list.trimEnd(), ...own.map((r) => JSON.stringify(r))].join('\n');
}
const LIST = 'metrics/critic.jsonl', OWN = 'metrics/critic/rows';
const whole = (root) => {
  const own = join(root, OWN);
  return together(existsSync(join(root, LIST)) ? readFileSync(join(root, LIST), 'utf8') : '', existsSync(own) ? readdirSync(own).filter((f) => f.endsWith('.json')).map((f) => readFileSync(join(own, f), 'utf8')) : []);
};

/** A page's row in screens.json, as much of it as is asked for here. also: files that count as part of it; unwalked: sections the walk leaves out, each with why. */
type Screen = { judged: string, also?: string[], unwalked?: Record<string, string> };
export const load = (root = ROOT) => ({
  screens: JSON.parse(readFileSync(join(root, 'tools/critic/screens.json'), 'utf8')).pages,
  rows: receipts(whole(root)),
});

/** @param walked pages found the same as a read one just now (same.mts), as receipts @returns what may not ship; unread: only a reading is missing */
export function check(root: string = ROOT, walked: Loose[] = []): {page: string, why: string, unread?: boolean}[] {
  const { screens, rows } = load(root);
  rows.push(...walked.map((r) => ({ ...r, answers: {} })));
  const out = [];
  for (const page of readdirSync(root).filter((f) => f.endsWith('.html'))) {
    if (!screens[page]) out.push({ page, why: `${page} is a new page no critic knows. Give it a row in tools/critic/screens.json: a walk, or why none is needed.` });
  }
  for (const [page, s] of Object.entries<Screen>(screens)) {
    if (!existsSync(join(root, page))) { out.push({ page, why: `tools/critic/screens.json names ${page}, which is gone. Take its row out.` }); continue; }
    if (s.judged !== 'every push') continue;
    const now = fingerprint(root, page, s.also);
    const row = rows.filter((r) => r.page === page && r.fingerprint === now).at(-1);
    if (!row) { out.push({ page, unread: true, why: `no critic has looked at this version of ${page} (${now}). Run: ${RUN}${on(page)}` }); continue; }
    for (const stop of openStops(row, rows)) out.push({ page, why: `the critics say a person would stop here, and nobody has answered: ${stop.moment ? `${stop.moment}: ` : ''}${stop.what} Fix it, or: ${RUN} answer ${stop.id} ${stop.n} "<why it may ship>"` });
    const html = readFileSync(join(root, page), 'utf8');
    const seen = new Set([...(row.sections ?? rows.find((r) => r.id === row.of)?.sections ?? []), ...Object.keys(s.unwalked ?? {})]);
    for (const m of html.matchAll(/<section[^>]*\sid="([^"]+)"/g)) if (!seen.has(m[1])) out.push({ page, why: `the walk never opens "${m[1]}" on ${page}, so nobody judges it. Take the walk there (tools/critic/scripts.mts), or say why not under "unwalked" in screens.json.` });
  }
  return out;
}

/** The pages that lack a reading, by name: the one thing a held draft may owe (ADR 0110). @param bad what check() gave */
export const owed = (bad: {page: string, unread?: boolean}[]) => [...new Set(bad.filter((r) => r.unread === true).map((r) => r.page))];

/**
 * What still stops the tests once GitHub's workflow has said, in CRITIC_OWED, which pages a held draft owes a reading. Only a missing
 * reading of a page named there waits; the same workflow then never gives that commit the check a merge asks for. Unset: everything stops.
 */
export function stops(bad: {page: string, why: string, unread?: boolean}[], env: Record<string, string|undefined> = process.env) {
  const waits = (env.CRITIC_OWED ?? '').split(' ').filter(Boolean);
  return bad.filter((r) => !(r.unread === true && waits.includes(r.page)));
}

/** Judging every save would cost more than it finds, so it's a wall only where something ships: in CI and in the push tool. */
export const atTheDoor = (env = process.env) => Boolean(env.CI || env.CRITIC_GATE);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bad = check(relative(process.cwd(), ROOT) ? ROOT : process.cwd());
  const names = process.argv.includes('--owed');
  if (names) console.log(owed(bad).join(' '));
  else if (process.argv.includes('--json')) console.log(JSON.stringify(bad));
  else console.log(bad.length ? bad.map((b) => `✗ ${b.why}`).join('\n') : 'The critics have looked at every judged page as it stands.');
  process.exitCode = bad.length && !names ? 1 : 0;
}
