#!/usr/bin/env node
/**
 * How long the coach takes to answer on this machine (ADR 0075): npm run gym:measure
 *
 * Asks Claude Code the same made-up between-sets lines three ways: started for each answer, one kept waiting, one session
 * kept open. Prints the wait in parts, from the end of the lifter's words to the first word back. --json for the raw times.
 * It draws on the plan `claude` is signed in to: 15 short questions. With COACH_API_KEY set it asks the API as well, and
 * that key pays (about a cent and a half); the key is used for these calls and not kept.
 */
import { pathToFileURL } from 'node:url';
import { SETTLE_MS } from '../../src/talk-listen.ts';
import { askClaude, MODEL } from '../../src/talk-claude.ts';
import { TURN_MS } from '../../src/strength/buddy.ts';
import { SCHEMA, SYSTEM, buddyRequest, readBuddy, turnText } from '../../src/strength/buddy-claude.ts';
import { createClaude, type Answer } from './claude.mts';

/** Made up. Said between sets, one after another. */
export const SAID = ['that felt pretty easy', 'why am I doing rows after the squat', 'I got nine and could have done two more', 'give me a bit longer', 'what is next'];
const NOW = 'Workout: Day T, 3 of 9 sets done.\nNow: resting, 60 seconds left. The clock waits while you two talk.\nSets so far:\n1. Goblet squat, set 1 of 3, 10 reps × 25 lb (planned numbers; they have not said how it went)\nNext: Row, 10 reps. Load: 20 pound dumbbells. Form: Back flat. Pull to the hip.\nWeight: the program allows the same or lighter.';
/** Our own waits before anyone is asked: the words settle, the thought is over, and the next look (4 a second, half on average). */
export const OURS = { settle: SETTLE_MS, thought: TURN_MS, look: 125 };
/** From handing the voice a line to its first sound: Chrome's own, not timed here. */
const median = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

/** @param gap between two questions, as a set would be */
export async function timeAnswers(ask: (turn: Parameters<typeof turnText>[0]) => Promise<Partial<Answer>>, { said = SAID, gap = 0, now = () => performance.now() }: { said?: string[]; gap?: number; now?: () => number } = {}) {
  const rows = [];
  const history = [];
  for (const words of said) {
    const from = now();
    const a = await ask({ said: words, situation: NOW, history: [...history] });
    const reply = a.text ? readBuddy(a.text) : null;
    rows.push({ ms: Math.round(now() - from), claudeMs: a.parts?.claudeMs ?? null, ok: Boolean(reply), error: reply ? null : a.error ?? 'unreadable', say: reply?.say });
    history.push({ said: words, reply: reply?.say ?? '' });
    if (gap) await new Promise((ok) => setTimeout(ok, gap));
  }
  return rows;
}

export function summary({ name, rows }: {name: string, rows: Loose[]}) {
  const good = rows.filter((r) => r.ok);
  if (!good.length) return { name, answered: `0 of ${rows.length}`, error: rows[0]?.error };
  const ms = median(good.map((r) => r.ms));
  const ours = OURS.settle + OURS.thought + OURS.look;
  const claudeMs = median(good.map((r) => r.claudeMs));
  return { name, answered: `${good.length} of ${rows.length}`, ours, ms, slowest: Math.max(...good.map((r) => r.ms)), claudeMs, around: claudeMs === null ? null : ms - claudeMs, total: ours + ms };
}

const s = (ms) => (ms === null ? '?' : `${(ms / 1000).toFixed(2)} s`);
export const line = (x) => (x.error ? `${x.name}: no answer (${x.error})` : `${x.name}: ${s(x.total)} from your last word to the answer: ${s(x.ours)} making sure you were done, ${s(x.ms)} for the answer (Claude ${s(x.claudeMs)}, Claude Code around it ${s(x.around)}). Slowest answer ${s(x.slowest)}. ${x.answered} answered.`);

async function main(argv) {
  const out = [];
  for (const [keep, name] of [['ready', 'One kept waiting (what the app uses)'], ['open', 'One session kept open'], ['none', 'Started for each answer']] as const) {
    const c = createClaude({ system: SYSTEM, schema: SCHEMA, model: MODEL, keep, answerMs: 30000 });
    await new Promise((ok) => setTimeout(ok, 3000)); // as in a workout, where it has had a whole set to start
    out.push({ name, rows: await timeAnswers((turn) => c.ask(turnText(turn)), { gap: 3000 }) });
    c.close();
    if (!argv.includes('--json')) console.log(line(summary(out.at(-1))));
    if (out.at(-1).rows.every((r) => !r.ok)) break; // the others would say the same
  }
  const key = process.env.COACH_API_KEY;
  if (key) {
    out.push({ name: 'The API, with your key', rows: await timeAnswers((turn) => askClaude(key, buddyRequest(turn)), { gap: 3000 }) });
    if (!argv.includes('--json')) console.log(line(summary(out.at(-1))));
  }
  if (argv.includes('--json')) console.log(JSON.stringify(out.map((w) => ({ ...summary(w), rows: w.rows }))));
  else console.log('\nNot in these times: how long Chrome takes to begin speaking.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
