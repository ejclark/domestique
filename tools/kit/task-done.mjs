#!/usr/bin/env node
/**
 * The gate behind the word "done", for a whole task (ADR 0097). done.mjs asks
 * a fresh reader about one push; this is free and asks git and the disk: is
 * the proof really there, is a step still open, and does every open end the
 * note admits have an open task to go to?
 *
 *   node tools/kit/task-done.mjs --task task.json [--open tasks.json]   exit 0 only when it can be called done
 *   node tools/kit/task-done.mjs --audit tasks.json                     which tasks read ready with no pass on file
 *
 * task.json: { id, title, description, done_note, steps,
 *   proof: [{ commit: sha } | { file: path, has: "words" } | { kept: path, has: "words" }],
 *   loose: [{ what, home: "<open task id or title>" } | { what, dropped: "why" }],
 *   his: "ride: what only he can show" | "seen: how we know he did" }
 * `commit` and `file` are looked up on origin/main (fetch first), `kept` in the shared folder.
 * tasks.json: the open task list, as the task tool gives it.
 *
 * What it can't do. It reads what a job says about itself: an open end nobody
 * wrote down goes straight through, and so does proof of the wrong thing.
 * Nor can it stop anyone: cloud threads don't run this repo's hooks, so a task
 * can be marked ready without it. --audit finds those afterwards.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHARED = '/mnt/project-files/domestique';
export const LEDGER = `${process.env.LOOP_PRIVATE_DIR || `${SHARED}/loop`}/task-done.jsonl`;

/** Words by which a note says only he, his phone or a ride can show it. */
const HIS = /\b(?:real|own|your) (?:phone|pixel|ride|bike)\b.*\b(?:yet|to come|tried|trying|seen)\b|(?:n[o']t|never|nobody)\b[^.]*\b(?:real|your|own) (?:phone|pixel|ride|bike)\b|\bonly your (?:next |first )?(?:ride|lift|phone)\b|\bnobody has (?:ridden|lifted|listened)\b|\bno real (?:ride|phone)\b|\b(?:first|next) real ride\b/i;
/** Words by which a note says something is left. */
const OPEN = [
  /\bnot yet\b|\b(?:no|none|nothing|nobody|n[o']t|never)\b[^.]*\byet\b/i,
  /(?<!what's |what is |still )\buntried\b|\bnever (?:ran|run|came|tried)\b|\bnot done\b|\bknown gap\b|\b(?:was|were)n't \w+ again\b|\b(?:was|were|is|are)n['o]t tested\b/i,
  /\b(?:is|are)n't live\b|\bnot live\b|\bnothing is live\b|\bnothing in the app\b/i,
  /\bwaits? (?:for|on) (?!you\b|your (?:tap|word|voice)\b)/i,
  /\b(?:once|until|when) (?:it|draft \d+|that) (?:is|gets) (?:merged|joined|released)\b|\bready to be joined\b|\b(?:in|a|tested) (?:tested )?draft\b/i,
  /\bshould be (?:counted|tested|tried|checked)\b|\bto be decided\b/i,
  /\bstill (?:miss(?:es|ing)?|needs?|fails?|breaks?|awkward|open)\b|\bcan still\b/i,
  /\blater step\b|\bleft out\b|\bneeds? (?:a )?later\b/i,
];

const sentences = (text) => String(text ?? '').replace(/[’]/g, "'").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

/** The sentences that admit something: left open, or only his to show. A sentence is one or the other. */
export function admits(text) {
  const out = { open: [], his: [] };
  for (const s of sentences(text)) {
    if (HIS.test(s)) out.his.push(s);
    else if (OPEN.some((re) => re.test(s))) out.open.push(s);
  }
  return out;
}

/** Whichever of the two texts admits more: they mostly say the same thing twice. */
const more = (a, b) => (b.length > a.length ? b : a);

export function proofWhy(p, eyes) {
  if (p?.commit) return eyes.commit(String(p.commit));
  if (p?.file) return eyes.file(String(p.file), p.has);
  if (p?.kept) return eyes.kept(String(p.kept), p.has);
  return `this proof names nothing to look at: ${JSON.stringify(p)}`;
}

function homeWhy(l, task, open) {
  if (l?.dropped) return null;
  if (l?.holder) return `"${l.what}" is still open: put it in with loose.mjs --add, which says when the last one closes`;
  if (!l?.home) return `"${l?.what}" has no home: name an open task, or say why it is dropped`;
  if (l.home === task.id || l.home === task.title) return `"${l.what}" has this task itself as its home`;
  const at = open.find((t) => t.id === l.home || t.title === l.home);
  if (!at || at.done) return `"${l.what}": no open task is called "${l.home}"`;
  return at.proposed_done ? `"${l.what}" goes to "${at.title}", which is about to close too` : null;
}

/**
 * @param {object} task as above
 * @param {{eyes: {commit: Function, file: Function, kept: Function}, open?: object[]}} world each eye returns null, or what is wrong
 * @returns {{state: 'clear'|'his'|'open', why: string[]}} his: live, but it waits on him, so say that and not "done"
 */
export function judge(task, { eyes, open = [] }) {
  const note = admits(task.done_note), about = admits(task.description);
  const proof = task.proof ?? [], loose = task.loose ?? [];
  const left = more(note.open, about.open), his = more(note.his, about.his);
  const why = [
    ...(task.steps ?? []).filter((s) => !/^\s*✓/.test(s)).map((s) => `a step is still open: ${s}`),
    ...(proof.length ? proof.map((p) => proofWhy(p, eyes)).filter(Boolean) : ['no proof: name a commit, a file on main, or a kept file']),
    ...(/\blive\b/i.test(task.done_note ?? '') && proof.length && !proof.some((p) => p.commit || p.file) ? ['the note says live, but no proof points at main'] : []),
    ...(loose.length < left.length ? [`the note admits ${left.length} open end(s) and ${loose.length} are listed: ${left.join(' / ')}`] : []),
    ...loose.map((l) => homeWhy(l, task, open)).filter(Boolean),
  ];
  if (why.length) return { state: 'open', why };
  if (task.his ? !/^seen:\s*\S/i.test(task.his) : his.length) return { state: 'his', why: [task.his || his.join(' / ')] };
  return { state: 'clear', why: [] };
}

/** Looks in a clone at origin/main, and in the shared folder. */
export function repoEyes(repo = ROOT, shared = SHARED) {
  const git = (...args) => execFileSync('git', args, { cwd: repo, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const lacks = (text, has, where) => (has && !text.includes(has) ? `${where} doesn't say "${has}"` : null);
  return {
    commit(sha) {
      if (!/^[0-9a-f]{7,40}$/.test(sha)) return `${sha} is not a commit id`;
      try { git('cat-file', '-e', `${sha}^{commit}`); } catch { return `can't find commit ${sha} (fetch first?)`; }
      try { git('merge-base', '--is-ancestor', sha, 'origin/main'); return null; } catch { /* not on main: say where it is */ }
      if (git('rev-parse', '--is-shallow-repository').trim() === 'true') return `can't tell whether ${sha} is on main: this clone holds only the newest commits (git fetch --unshallow origin)`;
      const on = git('branch', '-r', '--contains', sha, '--format=%(refname:lstrip=3)').split('\n').filter(Boolean);
      return `${sha} is only on ${on.slice(0, 2).join(', ') || 'no pushed branch'}, not on main`;
    },
    file(path, has) {
      try { return lacks(git('show', `origin/main:${path}`), has, path); } catch { return `${path} isn't on main`; }
    },
    kept(path, has) {
      const full = resolve(shared, path);
      if (!full.startsWith(resolve(shared) + sep)) return `${path} is outside the shared folder`;
      try { const text = readFileSync(full, 'utf8'); return text.trim() ? lacks(text, has, path) : `${path} is empty`; } catch { return `${path} isn't there`; }
    },
  };
}

/** The list out of what the task tool gives: an array, or { tasks }. */
export function tasksIn(json) {
  const list = Array.isArray(json) ? json : json?.tasks;
  if (!Array.isArray(list)) throw new Error('no tasks in that file: an array, or { "tasks": [...] }');
  return list;
}

/** Tasks that read ready whose newest answer here isn't a pass. */
export const audit = (tasks, rows) => tasks.filter((t) => t.proposed_done && !t.done && rows.filter((r) => r.id === t.id).at(-1)?.state !== 'clear');

const rowsOf = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } }) : []);

function main(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
  const ledger = String(f.ledger ?? LEDGER);
  if (typeof f.audit === 'string') {
    const list = audit(tasksIn(json(f.audit)), rowsOf(ledger));
    if (f.json) return console.log(JSON.stringify(list.map(({ id, title }) => ({ id, title }))));
    console.log(list.length ? `${list.length} read ready with no pass on file:\n${list.map((t) => `- ${t.title} (${t.id})`).join('\n')}` : 'Every ready task has a pass on file.');
    process.exitCode = list.length ? 1 : 0;
    return;
  }
  if (typeof f.task !== 'string') throw new Error('--task <file> or --audit <file>');
  const task = json(f.task);
  const r = judge(task, { eyes: repoEyes(f.repo, f.shared), open: typeof f.open === 'string' ? tasksIn(json(f.open)) : [] });
  if (existsSync(dirname(ledger))) appendFileSync(ledger, `${JSON.stringify({ at: new Date().toISOString(), id: task.id, state: r.state, why: r.why })}\n`);
  const head = { clear: 'can be called done', his: 'Live, but it waits on him. Say that, not done', open: 'Not done' }[r.state];
  console.log(r.why.length ? `${head}:\n${r.why.map((w) => `- ${w}`).join('\n')}` : `"${task.title}" ${head}.`);
  process.exitCode = r.state === 'clear' ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
