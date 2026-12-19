#!/usr/bin/env node
/**
 * Model-as-judge eval for the coach's spoken lines: a capability eval for
 * what code can't grade (is this line clear, calm, usable mid-effort?).
 *
 *   node tools/evals/judge.mjs --render --out <dir> [--n 40] [--seed 7]
 *       writes <dir>/prompt.md (rubric + lines, for a judge agent) and <dir>/lines.json
 *   node tools/evals/judge.mjs --score <dir>/lines.json a.json [b.json]
 *       per criterion: pass rate with a 95% interval; with two judges, their
 *       agreement (Cohen's kappa), which says how far to trust the rates
 *
 * Judge answers: {"lines": [{"n": 1, "act": 1, "number": 1, "unit": 1, "brief": 1, "calm": 1, "why": "..."}]}
 * Method (docs/evals.md; research brief in the project folder): binary
 * criteria, one at a time, a short critique per fail; two independent judges;
 * calibrate against the owner's own labels before trusting a rate (critique
 * shadowing). Lines come from the replay sweep, so nothing personal is in them.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { adjustedWald } from '../ux-eval/stats.mjs';
import { rng } from './core.mjs';

/** The rubric: binary, observable, one question each. */
export const RUBRIC = [
  { id: 'act', q: 'Does the line tell the rider what to do right now, or make it plain that nothing needs doing?' },
  { id: 'number', q: 'If it asks for a change, does it give a target the rider can ride to (a number, a gear, an effort out of 10)? Pass when it asks for no change.' },
  { id: 'unit', q: "Are its numbers in the unit the screen is coaching by (watts or beats), or the one easy-watts number the screen itself shows near max? Pass when it has no number." },
  { id: 'brief', q: 'Would a panting rider, glancing away, get it in one hearing? (Short clauses; about 14 words or fewer unless every word earns its place.)' },
  { id: 'calm', q: 'Is it calm and exact, with no blame, no hype, and no term a new rider would not know (Z4, VO2, FTP, cadence) left unexplained?' },
];

/** Cohen's kappa for two lists of 0/1 labels. */
export function kappa(a, b) {
  const n = a.length;
  if (!n) return null;
  const agree = a.filter((x, i) => x === b[i]).length / n;
  const pa = a.filter(Boolean).length / n;
  const pb = b.filter(Boolean).length / n;
  const chance = pa * pb + (1 - pa) * (1 - pb);
  return chance === 1 ? 1 : Math.round(((agree - chance) / (1 - chance)) * 100) / 100;
}

const screenText = (s) => (s ? `coaching by ${s.mode === 'hr' ? 'heart rate' : 'power'}, band ${s.low}-${s.high} ${s.mode === 'hr' ? 'bpm' : 'W'}, rider ${s.zone ?? 'stopped'}${s.hot ? ', screen shows heart rate near max' : ''}${s.easeTo ? `, screen says ease to ${s.easeTo} W` : ''}` : 'no screen');

async function render(out, n, seed) {
  const { voiceSweep } = await import('./coach.mjs');
  const seen = new Map();
  for (const ride of voiceSweep({ seeds: [seed] })) {
    for (const l of ride.lines) {
      if (!l.spoken) continue;
      const key = l.text.replace(/\d+/g, '#');
      if (!seen.has(key)) seen.set(key, { text: l.text, kind: l.kind, screen: screenText(l.screen), from: `${ride.plan}/${ride.mode}/${ride.persona}` });
    }
  }
  const r = rng(seed);
  const pool = [...seen.values()].map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).slice(0, n).map((o, i) => ({ n: i + 1, ...o.x }));
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/lines.json`, JSON.stringify({ seed, rubric: RUBRIC, lines: pool }, null, 2));
  const prompt = [
    '# Judge the voice coach', '',
    'A cycling app coaches by voice during an indoor ride. The rider is mid-effort, sweaty and glancing. Below are lines the coach spoke, each with what the screen showed at that second.',
    'For each line, answer each question with 1 (yes) or 0 (no), judged on its own. Be strict: when unsure, 0. Give a one-line "why" for any 0.', '',
    ...RUBRIC.map((c) => `- **${c.id}**: ${c.q}`), '',
    'Reply with JSON only: {"lines": [{"n": 1, "act": 1, "number": 1, "unit": 1, "brief": 1, "calm": 1, "why": ""}, ...]}', '',
    ...pool.map((l) => `${l.n}. "${l.text}"  (screen: ${l.screen})`),
  ].join('\n');
  writeFileSync(`${out}/prompt.md`, prompt + '\n');
  console.log(`${pool.length} distinct lines from ${seen.size} -> ${out}/prompt.md`);
}

/** Score one or two judges' answers. @returns {{criteria: object[], lines: number}} */
export function score(lines, judges) {
  const criteria = RUBRIC.map((c) => {
    const per = judges.map((j) => lines.map((l) => (j.find((a) => a.n === l.n)?.[c.id] ? 1 : 0)));
    const pass = per[0].reduce((s, x) => s + x, 0);
    const ci = adjustedWald(pass, lines.length);
    return { id: c.id, rate: pass / lines.length, ci95: [Math.round(ci.lo * 100) / 100, Math.round(ci.hi * 100) / 100], kappa: per.length > 1 ? kappa(per[0], per[1]) : null, bothFail: per.length > 1 ? lines.filter((_, i) => !per[0][i] && !per[1][i]).map((l) => l.text) : [] };
  });
  return { criteria, lines: lines.length };
}

function main(argv) {
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  if (argv.includes('--render')) return render(opt('--out', '/tmp/judge'), Number(opt('--n', 40)), Number(opt('--seed', 7)));
  if (argv.includes('--score')) {
    const files = argv.slice(argv.indexOf('--score') + 1);
    const { lines } = JSON.parse(readFileSync(files[0], 'utf8'));
    const judges = files.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')).lines);
    const s = score(lines, judges);
    for (const c of s.criteria) console.log(`${c.id.padEnd(7)} ${Math.round(c.rate * 100)}% [${Math.round(c.ci95[0] * 100)}-${Math.round(c.ci95[1] * 100)}]${c.kappa === null ? '' : `  judges agree: kappa ${c.kappa}`}${c.bothFail.length ? `\n        both judges failed: ${c.bothFail.slice(0, 3).map((t) => `"${t}"`).join(' · ')}` : ''}`);
    return;
  }
  console.log('usage: --render --out <dir> | --score lines.json a.json [b.json]');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
