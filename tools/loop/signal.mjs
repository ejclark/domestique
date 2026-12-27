#!/usr/bin/env node
/**
 * Log one owner signal (a deploy rating, a real ride debrief, a demo
 * reaction, a remark on the live app) to the private ledger the learning
 * loop reads (docs/loop.md). Private because it can hold his words about
 * his riding; it never enters the public repo (ADR 0003).
 *
 *   node tools/loop/signal.mjs --kind rating --change 6b4c3e7 --verdict better --basis shots --note "zone label clearer"
 *   node tools/loop/signal.mjs --kind ride --verdict mixed --basis ride --note "lost track in the 3rd interval"
 *   node tools/loop/signal.mjs --kind readiness --call easy --followed yes --agreed yes
 *   node tools/loop/signal.mjs --kind reaction --verdict worse --note "..." --miss made-to-hunt --catch check
 *   node tools/loop/signal.mjs --resolve s-4 --by f7ed6ea
 *
 * kind: rating | ride | demo | reaction | idea | readiness (the recovery loop: today's call,
 * easy or hard, whether he followed it and whether he agreed after; --followed and --agreed yes|no). verdict: better | worse |
 * neutral | mixed (optional for reaction and idea). basis: ride (on the
 * bike) | tried (used it on a device) | shots (judged from the deploy
 * artifacts) | none (rated without looking). --miss <kind> names the kind of miss
 * (metrics/repeats.json) and --catch what could have caught it; the third of a
 * kind prints START: its fix begins without asking him (repeats.mjs). File:
 * $LOOP_PRIVATE_DIR/owner-signals.jsonl (default /mnt/project-files/domestique/loop).
 */
import { appendFileSync, mkdirSync, readFileSync, existsSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PRIVATE_DIR } from './next.mjs';
import { cameBack } from '../kit/done.mjs';
import { CATCHES, load as loadMisses, onMiss } from './repeats.mjs';
import { question } from './bench.mjs';

export const KINDS = ['rating', 'ride', 'demo', 'reaction', 'idea', 'readiness'];
export const VERDICTS = ['better', 'worse', 'neutral', 'mixed'];
export const BASES = ['ride', 'tried', 'shots', 'none'];

/**
 * Build a signal row from flags, or throw with what's wrong.
 * @param {Record<string, string>} f parsed flags
 * @param {number} n count of rows already in the file (for the id)
 */
export function row(f, n, now = new Date(), kinds = null) {
  const at = now.toISOString();
  if (f.resolve) return { id: `s-${n + 1}`, at, kind: 'resolve', ref: f.resolve, by: f.by || null };
  if (!KINDS.includes(f.kind)) throw new Error(`--kind must be one of ${KINDS.join(', ')}`);
  if (f.verdict && !VERDICTS.includes(f.verdict)) throw new Error(`--verdict must be one of ${VERDICTS.join(', ')}`);
  if (['rating', 'ride', 'demo'].includes(f.kind) && !f.verdict) throw new Error(`--verdict is needed for ${f.kind}`);
  if (f.kind === 'readiness') {
    const yn = (k) => { if (!['yes', 'no'].includes(f[k])) throw new Error(`--${k} must be yes or no`); return f[k] === 'yes'; };
    if (!['easy', 'hard'].includes(f.call)) throw new Error('--call must be easy or hard');
    return { id: `s-${n + 1}`, at, kind: 'readiness', call: f.call, followed: yn('followed'), agreed: yn('agreed'), note: f.note || '' };
  }
  const basis = f.basis || (f.kind === 'ride' ? 'ride' : 'none');
  if (!BASES.includes(basis)) throw new Error(`--basis must be one of ${BASES.join(', ')}`);
  if (f.miss !== undefined) {
    if (kinds && !kinds.includes(f.miss)) throw new Error(`--miss must be a kind in metrics/repeats.json (${kinds.join(', ')}); a new kind gets a row there first`);
    if (!CATCHES.includes(f.catch)) throw new Error(`--catch must be one of ${CATCHES.join(', ')}: what could have caught it before he did`);
  }
  return { id: `s-${n + 1}`, at, kind: f.kind, change: f.change || null, verdict: f.verdict || null, basis, note: f.note || '', ...(f.miss ? { miss: f.miss, catch: f.catch } : {}) };
}

/** Refuse a ledger path inside the repo, so owner words never get committed. */
export function outsideRepo(dir, repo = fileURLToPath(new URL('../../', import.meta.url))) {
  const real = (p) => (existsSync(p) ? realpathSync(p) : resolve(p));
  const d = real(dir) + sep;
  return !d.startsWith(real(repo));
}

function flags(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') ? 'true' : argv[++i];
  return f;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = PRIVATE_DIR;
  if (!outsideRepo(dir)) { console.error(`Refusing: ${dir} is inside the repo (ADR 0003).`); process.exit(1); }
  mkdirSync(dir, { recursive: true });
  const file = `${dir}/owner-signals.jsonl`;
  const n = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).length : 0;
  try {
    const f = flags(process.argv.slice(2));
    const r = row(f, n, new Date(), f.miss === undefined ? null : loadMisses(dir).reg.kinds.map((k) => k.id));
    appendFileSync(file, JSON.stringify(r) + '\n');
    console.log(`${r.id} logged`);
    if (cameBack(r.change, r.verdict, r.note, `${dir}/done.jsonl`)) console.log('kept: he came back about a push we had asked about (tools/kit/done.mjs --trend)');
    if (r.miss) { const { rows, reg } = loadMisses(dir); console.log([onMiss(r.miss, rows, reg), question()].filter(Boolean).join('\n')); }
  } catch (e) { console.error(e.message); process.exit(1); }
}
