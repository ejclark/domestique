/**
 * Write one blind-rider prompt per task: only what the rider sees (and just
 * heard) plus the question, never the answer key.
 *
 *   node tools/ux-eval/render.mjs [--out dir] [--ids live-01,sum-02] [--area live]
 *
 * Default out is tools/ux-eval/out/ (not committed). See docs/ux-eval.md.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { SCREENS } from './screens.mjs';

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

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const bank = JSON.parse(readFileSync(new URL('../../test/ux/tasks.json', import.meta.url), 'utf8'));
  const ids = opt('ids')?.split(',');
  const tasks = bank.tasks.filter((t) => (!ids || ids.includes(t.id)) && (!opt('area') || t.area === opt('area')));
  const out = opt('out') ?? new URL('./out/', import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  for (const t of tasks) writeFileSync(`${out}/${t.id}.md`, `${promptFor(t, bank.personas)}\n`);
  console.log(`Wrote ${tasks.length} prompts to ${out}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
