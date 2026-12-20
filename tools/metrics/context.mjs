#!/usr/bin/env node
/**
 * Context budget (virtual-DOM epic, piece 1): the bytes each agent role
 * loads before its first step. Every spawn pays these again, so a byte cut
 * here is cut from every builder, rider and reviewer that follows.
 *
 *   node tools/metrics/context.mjs [--json]
 *
 * Roles and what they load:
 * - builder: CLAUDE.md, what its brief points it at in LESSONS.md (the Rules
 *   index at the top when there is one, else the last 3 entries), its agent
 *   file and the brief's own boilerplate (tools/kit/brief.mjs).
 * - rider: its agent file, the spawn prompt (round.mjs panelPrompt, the
 *   default kind) and the largest batch file a round renders for the tuned
 *   bank (round.mjs's tuned arguments). Budgeted per task (ADR 0029):
 *   rider_bytes_per_task = largest batch bytes / tasks in it + the shared
 *   preamble (agent file and spawn prompt) once, so a bigger batch of the
 *   same tasks doesn't read as a heavier rider.
 * - reviewer: its agent file, the review skill and lenses.md.
 *
 * efficiency.mjs reads measure() as always_loaded_bytes_<role> plus
 * rider_bytes_per_task and checks each budgeted one against
 * metrics/budgets.json, so the numbers ratchet down. Pure parts
 * (lessonsLoad, lastEntries, rulesIndex) take text; measure() reads files.
 */
import { readFileSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const ROLES = ['builder', 'rider', 'reviewer'];

const bytes = (s) => Buffer.byteLength(s, 'utf8');

/** The Rules index section of LESSONS.md ("## Rules" up to the next "## "), or null. */
export function rulesIndex(text) {
  const m = text.match(/^## Rules\b[^\n]*\n[\s\S]*?(?=^## |(?![\s\S]))/m);
  return m ? m[0] : null;
}

/** The last n "## " entries of LESSONS.md, as text. */
export function lastEntries(text, n = 3) {
  const parts = text.split(/^(?=## )/m).filter((p) => p.startsWith('## '));
  return parts.slice(-n).join('');
}

/** What a builder is pointed at in LESSONS.md: the Rules index, else the last 3 entries. */
export function lessonsLoad(text) {
  const idx = rulesIndex(text);
  return idx ? { name: 'LESSONS.md (Rules index)', text: idx } : { name: 'LESSONS.md (last 3 entries)', text: lastEntries(text, 3) };
}

/** Tasks in a rendered batch file: one "# Task <id>" heading each. */
export const tasksIn = (text) => (String(text).match(/^# Task /gm) ?? []).length;

/** Bytes per task: the batch split over its tasks plus the shared preamble once; null with no tasks. */
export const bytesPerTask = ({ batch, tasks, preamble }) => (tasks > 0 ? Math.round(batch / tasks) + preamble : null);

/** The largest batch file a tuned round renders (bytes and tasks in it), rendered into a temp folder. */
function riderBatch(root) {
  const dir = mkdtempSync(join(tmpdir(), 'context-'));
  try {
    execFileSync(process.execPath, [join(root, 'tools/ux-eval/render.mjs'), '--out', dir, '--batch', '15', '--bank-personas', '--ask'], { cwd: root, stdio: 'ignore' });
    const batches = readdirSync(dir).filter((f) => /^batch-\d+\.md$/.test(f));
    const big = batches.map((f) => ({ f, n: statSync(join(dir, f)).size })).sort((a, b) => b.n - a.n)[0];
    if (!big) return { name: 'tuned batch file', bytes: 0, tasks: 0 };
    const tasks = tasksIn(readFileSync(join(dir, big.f), 'utf8'));
    return { name: `largest tuned batch file (${batches.length} batches, ${tasks} tasks in it)`, bytes: big.n, tasks };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/**
 * Bytes each role loads at start.
 * @param {string} [root]
 * @returns {Promise<Record<string, {bytes: number, parts: Array<{name: string, bytes: number}>}>>}
 */
export async function measure(root = ROOT) {
  const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : '');
  const file = (p) => ({ name: p, bytes: bytes(read(p)) });
  const { brief } = await import(pathToFileURL(join(root, 'tools/kit/brief.mjs')).href);
  const { panelPrompt, PANEL } = await import(pathToFileURL(join(root, 'tools/ux-eval/round.mjs')).href);
  const batch = riderBatch(root);
  const preamble = [file('.claude/agents/blind-rider.md'), { name: 'spawn prompt (round.mjs panelPrompt)', bytes: bytes(panelPrompt('/tmp/r/tuned/batch-1.md', Array.from({ length: PANEL }, (_, i) => `/tmp/r/tuned/b1-p1-r${i + 1}.json`))) }];
  const lessons = lessonsLoad(read('LESSONS.md'));
  const roles = {
    builder: [file('CLAUDE.md'), { name: lessons.name, bytes: bytes(lessons.text) }, file('.claude/agents/builder.md'), { name: 'brief boilerplate (brief.mjs)', bytes: bytes(brief({ task: 'x', name: 'x' })) }],
    rider: [...preamble, { name: batch.name, bytes: batch.bytes }],
    reviewer: [file('.claude/agents/reviewer.md'), file('.claude/skills/review/SKILL.md'), file('.claude/skills/review/lenses.md')],
  };
  const out = Object.fromEntries(Object.entries(roles).map(([k, parts]) => [k, { bytes: parts.reduce((s, p) => s + p.bytes, 0), parts }]));
  out.rider.bytes_per_task = bytesPerTask({ batch: batch.bytes, tasks: batch.tasks, preamble: preamble.reduce((s, p) => s + p.bytes, 0) });
  out.builder.lessons_whole = bytes(read('LESSONS.md')); // what an agent loads if it follows CLAUDE.md's "read LESSONS.md" instead
  return out;
}

/** efficiency.mjs values: always_loaded_bytes_<role> and rider_bytes_per_task (the rider's budgeted unit). */
export const values = (m) => ({ ...Object.fromEntries(ROLES.map((r) => [`always_loaded_bytes_${r}`, m?.[r]?.bytes ?? null])), rider_bytes_per_task: m?.rider?.bytes_per_task ?? null });

async function main(argv) {
  const m = await measure();
  if (argv.includes('--json')) return console.log(JSON.stringify(m, null, 2));
  for (const [role, v] of Object.entries(m)) {
    console.log(`${role}: ${v.bytes.toLocaleString('en-US')} bytes`);
    for (const p of v.parts) console.log(`  ${p.bytes.toLocaleString('en-US').padStart(7)}  ${p.name}`);
    if (v.bytes_per_task) console.log(`  ${v.bytes_per_task.toLocaleString('en-US').padStart(7)}  per task (largest batch / its tasks + preamble once; the budgeted unit, ADR 0029)`);
    if (v.lessons_whole) console.log(`  (LESSONS.md whole is ${v.lessons_whole.toLocaleString('en-US')} bytes, for an agent that reads all of it)`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
