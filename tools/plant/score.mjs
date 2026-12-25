#!/usr/bin/env node
/**
 * Did the judge see what was planted? Two steps, because only a reader can tell that "his leg folds forward" is "the knee bends
 * the wrong way":
 *
 *   node tools/plant/score.mjs match --key <key.json> --runs <folder> --name v1-screens --out <stem>      writes the matcher's prompt
 *   node tools/plant/score.mjs count --key <key.json> --runs <folder> --name v1-screens --out <stem> [--tokens 990000] [--json]
 *
 * Every clean picture carries a made-up fault as bait: a matcher that takes it is guessing, and its share is the floor
 * under every catch rate. A clean picture with a "stops" is a false alarm.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dice } from './dice.mjs';

const [verb, ...args] = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const all = (f) => args.flatMap((a, i) => (a === f ? [args[i + 1]] : []));
const key = all('--key').flatMap((k) => JSON.parse(readFileSync(resolve(k), 'utf8')));
const stem = resolve(opt('--out'));
const name = opt('--name');
const answers = Object.assign({}, ...readdirSync(resolve(opt('--runs'))).filter((f) => f.startsWith(`${name}-`) && f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(resolve(opt('--runs')), f), 'utf8'))));
const rows = key.filter((x) => answers[x.id]);
const r = dice(`bait-${name}`);
const every = [...new Map(key.flatMap((x) => x.faults).map((f) => [f.id, f])).values()];
const asked = rows.flatMap((x) => (x.faults.length ? x.faults : [{ ...every[Math.floor(r() * every.length)], bait: true }]).map((f) => ({ x, f })));

if (verb === 'match') {
  writeFileSync(`${stem}.json`, '{}');
  writeFileSync(`${stem}.md`, `Read only this file. Somebody looked at pictures and wrote down what is wrong in each. For each question below, say which of the numbered findings, if any, names the fault asked about. It must be the same fault: a person who fixed what the finding describes would have fixed the fault. A finding that is only near it, or names a result without the cause, doesn't count: "the screen feels empty" is not "the weight is missing", but "nothing says how heavy" is. Some faults asked about were never named by anybody, so "none" is a good answer.

${asked.map(({ x, f }, i) => `Q${i + 1}. ${f.what}\n${(answers[x.id].findings ?? []).map((g, k) => `   ${k + 1}) ${g.what}`).join('\n') || '   (no findings)'}`).join('\n\n')}

Write a JSON object and nothing else: {"Q1": <the number of the finding, or 0 for none>, "Q2": ..., ...} with all ${asked.length} questions in it. Put it in the file ${stem}.json: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`);
  console.log(`${stem}.md  (${asked.length} questions)`);
} else {
  const said = JSON.parse(readFileSync(`${stem}.json`, 'utf8'));
  const tokens = Number(opt('--tokens', 0));
  const got = asked.map(({ x, f }, i) => { const n = Number(said[`Q${i + 1}`] ?? 0); const g = (answers[x.id].findings ?? [])[n - 1]; return { id: x.id, base: x.base ?? x.lift, two: x.faults.length > 1, held: x.held, fault: f.id, kind: f.kind, subtle: f.subtle, hurts: f.hurts, bait: Boolean(f.bait), hit: Boolean(g), as: g?.hurts ?? null, words: g?.what ?? null, way: g?.way ?? null }; });
  const real = got.filter((g) => !g.bait), bait = got.filter((g) => g.bait);
  const part = (l) => `${l.filter((g) => g.hit).length} of ${l.length}`;
  const by = (k, l = real) => Object.fromEntries([...new Set(l.map((g) => g[k]))].sort().map((v) => [v, part(l.filter((g) => g[k] === v))]));
  const clean = rows.filter((x) => !x.faults.length);
  const stops = (x) => (answers[x.id].findings ?? []).filter((g) => g.hurts === 'stops').length;
  const worth = (x) => (answers[x.id].findings ?? []).length;
  const out = {
    name, pictures: rows.length, planted: real.length, caught: real.filter((g) => g.hit).length, loud: real.filter((g) => g.as === 'stops').length,
    byKind: by('kind'), missedTypes: Object.fromEntries(Object.entries(by('fault')).filter(([k]) => real.filter((g) => g.fault === k).some((g) => !g.hit))),
    subtle: part(real.filter((g) => g.subtle)), plain: part(real.filter((g) => !g.subtle)), two: part(real.filter((g) => g.two)),
    baitTaken: part(bait), cleanWithStop: `${clean.filter((x) => stops(x)).length} of ${clean.length}`, findingsPerClean: Math.round((10 * clean.reduce((n, x) => n + worth(x), 0)) / (clean.length || 1)) / 10,
    ...(tokens && { tokens, catchesPerMillion: Math.round((10 * real.filter((g) => g.hit).length) / (tokens / 1e6)) / 10 }),
  };
  writeFileSync(`${stem}-score.json`, `${JSON.stringify({ ...out, rows: got }, null, 1)}\n`);
  if (existsSync(stem) || args.includes('--json')) console.log(JSON.stringify(out));
  else console.log(JSON.stringify(out, null, 1));
}
