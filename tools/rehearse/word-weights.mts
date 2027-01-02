#!/usr/bin/env node
/**
 * Learns which words sound said to a trainer and which to anybody else, from made-up lines of both (test/fixtures/to-whom.json), and writes
 * them to src/strength/to-whom.ts (ADR 0100). A plain logistic fit on words and pairs of words; the same file gives the same weights.
 *
 *   node tools/rehearse/word-weights.mts            write the weights
 *   node tools/rehearse/word-weights.mts --check    each source of lines left out in turn: how many of its lines are known at 2, 5 and 10% of the others'
 *
 * The weights decide whether to ask "Was that for me?", and whether the next set is said aloud (next). With nobody else heard they also decide what is only talk
 * and may be answered. Nothing that changes the workout happens on them.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parts, scoreOf } from '../../src/strength/to-whom-score.ts';

const FILE = new URL('../../test/fixtures/to-whom.json', import.meta.url);
const OUT = new URL('../../src/strength/to-whom.ts', import.meta.url);
/** Only this many weights are kept, the strongest: past that the unseen lines are known no better. */
const MOST = Number(process.env.MOST ?? 500);
const PASSES = 60;
const PULL = 0.02;

/** A fixed shuffle: the order matters a little, chance doesn't. */
function shuffled(list, seed) {
  const out = [...list];
  let a = seed * 7919 + 1;
  for (let i = out.length - 1; i > 0; i -= 1) { a = (a * 48271) % 2147483647; const j = a % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** @param to said to the trainer @param not said to somebody else */
export function fit(to: string[], not: string[], most = MOST): {bias: number, weights: Record<string, number>} {
  const seen = new Map();
  for (const l of [...to, ...not]) for (const p of parts(l)) seen.set(p, (seen.get(p) ?? 0) + 1);
  const rows = [...to.map((l) => [l, 1] as const), ...not.map((l) => [l, 0] as const)].map(([l, y]) => [parts(l).filter((p) => seen.get(p) > 1), y]);
  const w: Loose = {};
  let bias = 0;
  for (let e = 0; e < PASSES; e += 1) {
    const step = 0.3 / (1 + e * 0.1);
    for (const [ps, y] of shuffled(rows, e + 1)) {
      const n = Math.sqrt(Math.max(1, ps.length));
      const z = bias + ps.reduce((s, p) => s + (w[p] ?? 0), 0) / n;
      const g = 1 / (1 + Math.exp(-z)) - y;
      bias -= step * g * 0.1;
      for (const p of ps) w[p] = (w[p] ?? 0) - step * (g / n + PULL * 0.1 * (w[p] ?? 0));
    }
  }
  const weights = Object.fromEntries(Object.entries(w).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, most).map(([p, v]) => [p, Math.round(v * 10) / 10]).filter(([, v]) => v).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  return { bias: Math.round(bias * 10) / 10, weights };
}

/** What a line can be about, and which of their other lines it must not be taken for. */
const ABOUT = { next: ['talk', 'done', 'ready'], talk: [], done: ['talk'], ready: ['talk'], stop: ['talk', 'done', 'ready'] };
const teaches = (all, kind) => all.filter((s) => !s.only || s.only.includes(kind)); // only: lines said in a set, their own small talk too, which says nothing about "done" or "ready"
export const learn = (all, kind, from = teaches(all, kind)) => fit(from.flatMap((s) => s.to[kind]), from.flatMap((s) => [...s.not, ...ABOUT[kind].flatMap((k) => s.to[k].filter((l) => !s.to[kind].includes(l)))]), kind === 'next' ? 300 : MOST);
const run = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
/** Lines by where they come from. to: said to a trainer, by what each is about; not: to somebody else; only: what they teach, if not all. */
type Source = { to: Record<string, string[]>; not: string[]; only?: string[] };
const { sources }: { sources?: Record<string, Source> } = run ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
if (run && process.argv.includes('--check')) {
  for (const kind of Object.keys(ABOUT)) for (const [name, held] of Object.entries(sources)) {
    if (held.to[kind].length < 20) continue;
    const m = learn(Object.entries(sources).filter(([k]) => k !== name).map(([, v]) => v), kind);
    const others = held.not.map((l) => scoreOf(l, m)).sort((a, b) => b - a);
    console.log(kind.padEnd(6), name.padEnd(6), `${held.to[kind].length} to, ${held.not.length} not:`, [0.01, 0.02, 0.05, 0.1].map((share) => { const t = others[Math.floor(share * others.length)]; return `${share * 100}% ${Math.round(100 * held.to[kind].filter((l) => scoreOf(l, m) > t).length / held.to[kind].length)}% (over ${t.toFixed(1)})`; }).join('  '));
  }
} else if (run) {
  const all = Object.values(sources);
  const body = Object.keys(ABOUT).map((kind) => {
    const m = learn(all, kind);
    const lines = [];
    for (const [p, v] of Object.entries(m.weights)) { const x = `${JSON.stringify(p)}: ${v}`; if (lines.length && lines.at(-1).length + x.length < 176) lines[lines.length - 1] += `, ${x}`; else lines.push(x); }
    return `  ${kind}: { bias: ${m.bias}, weights: {\n${lines.map((l) => `    ${l},`).join('\n')}\n  } },`;
  });
  writeFileSync(OUT, `/** Written by tools/rehearse/word-weights.mts from test/fixtures/to-whom.json: don't edit. Over nothing, the words of somebody saying that to a trainer. */\nexport const TO_WHOM = {\n${body.join('\n')}\n};\n`);
  console.log('weights written');
}
