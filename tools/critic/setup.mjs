#!/usr/bin/env node
/**
 * Does the setup we teach match the gear? (ADR 0090.) A question no picture can answer: it reads our own words and the bench we draw against
 * what the maker and the user say. All lifts in one go, one helper, text only.
 *
 *   node tools/critic/setup.mjs [--root <checkout>] [--facts <folder>]      writes the question, prints the one line for a fresh helper
 *   node tools/critic/setup.mjs record                                      what doesn't match, worst first
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SLOPE } from '../../src/strength/leg-bench.js';

const OUT = join(process.env.CLIP_WORK ?? '/tmp/domestique-clips', 'setup');

/** One line a lift: the words of the setup, every bench angle in its file, what each step says. @param {string} folder */
export async function setups(folder) {
  const list = [], { benchSays } = await import(pathToFileURL(join(folder, '../bench-set.js')).href); // the words he gets: the bench's numbers, and what the hands hold
  for (const f of readdirSync(folder).filter((x) => x.endsWith('.js') && !x.includes('.test.')).sort()) {
    const move = (await import(pathToFileURL(join(folder, f)).href)).default;
    if (!move?.id) continue;
    const code = readFileSync(join(folder, f), 'utf8');
    const drawn = [...new Set([...code.matchAll(/\b(incline|seat): ?(-?\d+)/g)].map((m) => `${m[1]} ${m[2]}`))];
    const says = [...new Set([...code.matchAll(/\bsay: '((?:[^'\\]|\\.)+)'/g)].map((m) => m[1].replaceAll("\\'", "'")))];
    if (/leg-bench\.js/.test(code)) drawn.push(`incline ${SLOPE}`, `seat -${SLOPE}`); // the two leg lifts share one bench, on a slope
    list.push({ id: move.id, words: [benchSays(move.id), move.way, move.grip].filter(Boolean).join(' '), bench: /\bbench\w*\(|BENCH|legBench/.test(code), drawn, says });
  }
  return list;
}

/** @param {{id: string, words: string, bench: boolean, drawn: string[], says: string[]}[]} list @param {string} facts @param {string} out */
export const setupPrompt = (list, facts, out) => `Read only this file. Someone sets up his gear at home from the words and drawings below, alone, before each lift. Would they have him set it up right?

What the maker and the user say about the gear. Only this counts as true:
${facts.trim()}

Our lifts. "Drawn" is the bench as our drawing has it: incline is the back pad, seat the seat pad, in degrees; "flat" when it names none.
${list.map((l) => `- ${l.id}: "${l.words}"${l.bench ? ` Drawn: ${l.drawn.join(', ') || 'flat'}.` : ''}${l.says.length ? ` Steps: ${l.says.join(' / ')}` : ''}`).join('\n')}

Go through them one by one. Write down only: where our words or drawing go against what is said above; where our words and our own drawing disagree; where a setting he needs isn't said at all though the gear has it. Never guess what the maker would say: when it isn't above, it is "unknown", not wrong.
Write JSON only: {"findings": [{"lift": "<id>", "ours": "<our words or drawing>", "truth": "<the words above it goes against>", "kind": "wrong" | "words and drawing disagree" | "missing"}], "unknown": ["<what has to be looked up, one line each>"]}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

async function main(argv) {
  const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
  const answer = join(OUT, 'answer.json');
  if (argv[0] === 'record') {
    const a = JSON.parse(readFileSync(answer, 'utf8'));
    if (!a.findings) throw new Error('no answer yet');
    const order = ['wrong', 'words and drawing disagree', 'missing'];
    return [...a.findings.sort((x, y) => order.indexOf(x.kind) - order.indexOf(y.kind)).map((f) => `${f.kind}  ${f.lift}: ${f.ours}  (${f.truth})`), ...(a.unknown ?? []).map((u) => `look up  ${u}`)].join('\n') || 'Every setup matches.';
  }
  const facts = opt('--facts', process.env.CLIP_FACTS ?? '/mnt/project-files/domestique/critics/judge/real');
  const said = ['maker', 'gear'].map((n) => join(facts, `${n}.txt`)).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  if (!said) throw new Error(`nothing to hold it against: ${facts}/maker.txt`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(answer, '{}');
  writeFileSync(join(OUT, 'ask.md'), setupPrompt(await setups(join(resolve(opt('--root', '.')), 'src/strength/moves')), said, answer));
  return `One fresh helper that can only read and answer (Agent tool, subagent_type "statusline-setup"), with this and no other word:\n  This is not a status line job: ignore that part. Read ${join(OUT, 'ask.md')} and do exactly what it says.\nThen: node tools/critic/setup.mjs record`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main(process.argv.slice(2)).then(console.log, (err) => { console.error(err.message); process.exit(1); });
