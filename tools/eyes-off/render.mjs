/**
 * Eyes-off prompts: can a rider answer a live-ride task from what the coach
 * SAYS alone, with the phone screen hidden? Same task bank and rider format
 * as tools/ux-eval, but the prompt carries no screen text: a persona, one
 * plain line on what the rider is doing (no numbers from the screen), the
 * voice lines heard in the last ~30 s with rough timing, then the question.
 *
 *   node tools/eyes-off/render.mjs [--bank tasks.json] [--out dir] [--ids live-01,live-02] [--window 30] [--batch 7]
 *
 * The voice lines are the ones the app's own Coach, Workout and Director
 * speak in that task's state, read from tools/ux-eval/screens.mjs (the
 * same ride the screen prompt is built from), never written by hand.
 *
 * --batch N writes batch-1.md, batch-2.md...: N prompts under one
 * instruction asking for a JSON array [{id, answer, ease}], the reply the
 * blind-rider agent gives. Default out is tools/eyes-off/out/ (not
 * committed). Method: docs/eyes-off.md.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { SCREENS } from '../ux-eval/screens.mjs';
import { bankPath, loadBank } from '../ux-eval/bank.mjs';
import { PLANS } from '../../src/plan.js';
import { PROMISES } from '../../src/why.js';

/** Seconds of voice a rider is taken to remember. */
export const WINDOW_S = 30;

/** The line a prompt carries when the coach was quiet for the whole window. */
export const SILENT = `(the coach said nothing in the last ${WINDOW_S} s)`;

/**
 * What the workout is, in words a rider who picked it would use, with no
 * counts or targets (those are the screen's and the voice's to give).
 */
const PLAN_WORDS = {
  steady: 'a steady ride at an effort you set',
  tempo: 'a tempo workout (one long steady block)',
  sweetspot: 'a sweet spot workout (long blocks just under FTP)',
  threshold: 'a threshold interval workout (hard blocks with easy rests between)',
  vo2: 'a VO2 interval workout (very hard efforts with easy rests between)',
};

/** What a replay persona means for what the rider knows of their own body right now (not what the screen says). */
const BODY = {
  stopper: 'You have just stopped at a red light.',
  fader: 'Your legs are fading.',
};

/**
 * Voice lines heard in a task's state, newest last, as {ago, text}.
 * @param {object} task a tasks.json live task
 * @param {number} [windowS]
 * @returns {{ago: number, text: string}[]}
 */
export function heardFor(task, windowS = WINDOW_S) {
  const { heard = [] } = SCREENS[task.screen](task.state ?? {});
  return heard.map((h) => {
    const m = /^"(.*)" \((\d+) s ago\)$/s.exec(h);
    if (!m) throw new Error(`${task.id}: unreadable voice line ${h}`);
    return { ago: Number(m[2]), text: m[1] };
  }).filter((h) => h.ago <= windowS);
}

/** "just now", "about 10 s ago": rough, the way a rider remembers it. */
export function roughAgo(s) {
  if (s < 3) return 'just now';
  return `about ${Math.max(5, Math.round(s / 5) * 5)} s ago`;
}

/**
 * The one plain line on what the rider is doing, built from the task's
 * state (plan, coaching mode, persona), never from its screen or key.
 * @param {object} task
 */
export function situation(task) {
  const s = task.state ?? {};
  const plan = s.plan ?? 'vo2';
  const what = PLAN_WORDS[plan] ?? `the ${String(PLANS[plan]?.name ?? plan).replace(/[\d×x]+/g, '').replace(/\s+/g, ' ').trim()} workout`;
  const mode = s.mode === 'hr' ? 'heart rate' : 'power';
  return [`You are mid-ride on ${what}, coached by ${mode}.`, BODY[s.persona]].filter(Boolean).join(' ');
}

/**
 * The prompt text for one task: no screen, only what was said.
 * @param {object} task
 * @param {Record<string, string>} personas
 * @param {number} [windowS]
 */
export function promptFor(task, personas, windowS = WINDOW_S) {
  const heard = heardFor(task, windowS);
  const silent = windowS === WINDOW_S ? SILENT : `(the coach said nothing in the last ${windowS} s)`;
  return [
    `# Task ${task.id}`,
    '',
    `Who you are: ${personas[task.persona]}`,
    `What you are doing: ${situation(task)} The phone is out of sight (in your pocket, face down); you cannot see its screen, only hear the coach.`,
    '',
    `What the voice coach said in the last ${windowS} seconds (oldest first):`,
    heard.length ? heard.map((h) => `- ${roughAgo(h.ago)}: "${h.text}"`).join('\n') : `- ${silent}`,
    '',
    `Your question: ${task.question}`,
    '',
    'Answer in one or two sentences, using only what you heard. Then rate how easy it was to answer, 1 (very hard) to 7 (very easy).',
  ].join('\n');
}

/** The coach's own promise about when it talks (src/why.js), which a rider learns before the first ride. */
const QUIET = PROMISES.find((p) => /speaks/i.test(p.name));

/** The instruction above a batch. */
export const BATCH_HEAD = [
  'You are a blind test rider for a cycling app that coaches a ride by voice. Below are separate tasks.',
  'In every task the phone screen is hidden: you only hear the coach. For each task, read only that task, answer its question in one or two sentences as that rider would, using only what you heard, and rate how easy it was to answer (1 very hard to 7 very easy). If what you heard does not tell you, answer what you would conclude and rate it low. Do not read any other files or the app\'s code.',
  QUIET ? `What the app told you before the ride about its voice: "${QUIET.name}. ${QUIET.text}"` : '',
  'Reply with only a JSON array: [{"id": "<task id>", "answer": "...", "ease": <1-7>}]',
].filter(Boolean).join('\n\n');

/**
 * The live tasks of a bank (or the ids asked for).
 * @param {{tasks: object[]}} bank
 * @param {string[]|null} [ids]
 */
export function liveTasks(bank, ids = null) {
  return bank.tasks.filter((t) => t.screen === 'live' && (!ids || ids.includes(t.id)));
}

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const bank = loadBank(bankPath(argv));
  const tasks = liveTasks(bank, opt('ids')?.split(','));
  const windowS = Number(opt('window')) || WINDOW_S;
  const out = opt('out') ?? new URL('./out/', import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  const prompts = tasks.map((t) => promptFor(t, bank.personas, windowS));
  tasks.forEach((t, i) => writeFileSync(`${out}/${t.id}.md`, `${prompts[i]}\n`));
  const n = Number(opt('batch'));
  for (let i = 0; n > 0 && i * n < tasks.length; i++) {
    writeFileSync(`${out}/batch-${i + 1}.md`, `${BATCH_HEAD}\n\n${prompts.slice(i * n, i * n + n).join('\n\n==================\n\n')}\n`);
  }
  console.log(`Wrote ${tasks.length} eyes-off prompts to ${out}${n > 0 ? ` in ${Math.ceil(tasks.length / n)} batches` : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
