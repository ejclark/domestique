/**
 * Write one blind-rider prompt per task: only what the rider sees (and just
 * heard) plus the question, never the answer key.
 *
 *   node tools/ux-eval/render.mjs [--bank tasks.json] [--out dir] [--ids live-01,sum-02] [--area live] [--batch 10]
 *
 * --bank reads another task bank in the same format (default test/ux/tasks.json).
 *
 * --batch N also writes batch-1.md, batch-2.md...: N prompts each under one
 * instruction asking for a JSON array, ready to hand to one fresh rider each;
 * their replies concatenated are score.mjs's answers.json.
 *
 * Default out is tools/ux-eval/out/ (not committed). See docs/ux-eval.md.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { SCREENS } from './screens.mjs';
import { bankPath, loadBank } from './bank.mjs';

/**
 * The prompt text for one task.
 * @param {object} task a tasks.json task
 * @param {Record<string, string>} personas
 */
export function promptFor(task, personas) {
  const { screen, heard = [] } = SCREENS[task.screen](task.state ?? {});
  return [
    `# Task ${task.id}`,
    '',
    `Who you are: ${personas[task.persona]}`,
    // `where` is for the scorer and can give the answer away ("rest ridden too hard"), so the rider gets `context` or its first two parts
    `Where you are: ${task.context ?? task.where.split(',').slice(0, 2).join(',')}. This is a phone app that coaches a bike ride by voice.`,
    '',
    'What the phone screen shows (as text; [button: ...] is a button, ▸ is a section you can tap to open):',
    '```',
    screen,
    '```',
    heard.length ? `What you just heard from the voice coach:\n${heard.map((h) => `- ${h}`).join('\n')}` : 'You have not heard anything from the voice coach in the last 45 seconds.',
    '',
    `Your question: ${task.question}`,
    '',
    'Answer the question in one or two sentences, using only what is on the screen and what you heard. Then rate how easy it was to find the answer, 1 (very hard) to 7 (very easy).',
  ].join('\n');
}

/** The instruction above a batch: answer each task blind, reply with JSON only. */
export const BATCH_HEAD = 'You are a blind test rider for a cycling app. Below are separate tasks. For each, read only that task\'s screen and voice lines, answer its question in one or two sentences as that rider would, using only what is shown, and rate how easy the answer was to find (1 very hard to 7 very easy). If the screen does not say, answer what you would conclude and rate it low. Do not read any other files or the app\'s code. Reply with only a JSON array: [{"id": "<task id>", "answer": "...", "ease": <1-7>}]';

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const bank = loadBank(bankPath(argv));
  const ids = opt('ids')?.split(',');
  const tasks = bank.tasks.filter((t) => (!ids || ids.includes(t.id)) && (!opt('area') || t.area === opt('area')));
  const out = opt('out') ?? new URL('./out/', import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  for (const t of tasks) writeFileSync(`${out}/${t.id}.md`, `${promptFor(t, bank.personas)}\n`);
  const n = Number(opt('batch'));
  for (let i = 0; n > 0 && i * n < tasks.length; i++) {
    const part = tasks.slice(i * n, i * n + n).map((t) => promptFor(t, bank.personas));
    writeFileSync(`${out}/batch-${i + 1}.md`, `${BATCH_HEAD}\n\n${part.join('\n\n==================\n\n')}\n`);
  }
  console.log(`Wrote ${tasks.length} prompts to ${out}${n > 0 ? ` in ${Math.ceil(tasks.length / n)} batches` : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
