/**
 * Write one blind-rider prompt per task: only what the rider sees (and just
 * heard) plus the question, never the answer key.
 *
 *   node tools/ux-eval/render.mjs [--bank tasks.json] [--out dir] [--ids live-01,sum-02] [--area live] [--batch 10]
 *                                 [--personas beginner,pro,...] [--bank-personas] [--mode expert]
 *
 * --bank reads another task bank in the same format (default test/ux/tasks.json).
 *
 * Who rides (personas.mjs): --personas renders each task once per listed
 * persona that fits it (live-01--pro.md), so one task is ridden by a mix.
 * --batch mixes by default: each task gets one library persona, rotated,
 * so every batch meets several people. --bank-personas rides every task as
 * the bank's own persona (new, owner, fader), as rounds before Dec 19 did.
 * Without --batch or --personas, tasks ride as the bank's persona.
 * --ask adds the open question (ASK) and an "idea" field: what would make
 * this more useful right now. Log good ideas with tools/loop/spark.mjs
 * --source rider|expert.
 *
 * --mode expert: the rider also names each friction point with its Nielsen
 * heuristic and severity 0-4 (a short primer comes with the prompt);
 * friction.mjs ranks them across riders, score.mjs ignores them. The primer
 * also carries the standing sweaty-hand criteria S1-S5 (sweaty.mjs).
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
import { personaText, fits, mixFor } from './personas.mjs';
import { SWEATY_PRIMER } from './sweaty.mjs';

/** Nielsen's 10 usability heuristics, as an expert rider names them. */
export const HEURISTICS = [
  'Visibility of system status', 'Match between system and the real world', 'User control and freedom', 'Consistency and standards',
  'Error prevention', 'Recognition rather than recall', 'Flexibility and efficiency of use', 'Aesthetic and minimalist design',
  'Help users recognize, diagnose, and recover from errors', 'Help and documentation',
];

/** The expert rider's training: heuristics, severity scale, what a useful note looks like. */
export const EXPERT_PRIMER = [
  'You are also a trained UX evaluator. Staying in this rider\'s shoes, list every friction point they hit: anything that made them think, guess, hunt, re-read, doubt or remember.',
  `Name each with one of Nielsen's heuristics: ${HEURISTICS.map((h, i) => `H${i + 1} ${h}`).join('; ')}.`,
  'Severity (Nielsen): 0 not a problem, 1 cosmetic, 2 minor (slows you), 3 major (you could get it wrong or give up), 4 catastrophe (you would ride wrongly or stop).',
  '"where" names the exact element or voice line ("Rest row: 110 W ceiling", "voice: Push above 212 watts"); "note" says what the rider expected and what they got, in one sentence. No friction: an empty list.',
  'Expert mode reply for a task: {"id", "persona" (if named), "answer", "ease", "friction": [{"heuristic": "H1"-"H10", "severity": 0-4, "where", "note"}]}.',
  // standing sweaty-hand criteria (sweaty.mjs), every expert round from Dec 19
  SWEATY_PRIMER,
].join('\n');

/**
 * The prompt text for one task.
 * @param {object} task a tasks.json task
 * @param {Record<string, string>} personas the bank's personas block
 * @param {{as?: string|null, mode?: 'expert'|null}} [o] as: a library persona
 *   to ride as (personas.mjs), else the bank's own; mode expert adds friction
 */
export function promptFor(task, personas, { as = null, mode = null } = {}) {
  const { screen, heard = [] } = SCREENS[task.screen](task.state ?? {});
  return [
    `# Task ${task.id}${as ? ` (rider: ${as})` : ''}`,
    '',
    `Who you are: ${personaText(task.persona, as, personas)}`,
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
    ...(mode === 'expert' ? ['', EXPERT_PRIMER] : []),
  ].join('\n');
}

/** The instruction above a batch: answer each task blind, reply with JSON only. */
export const BATCH_HEAD = 'You are a blind test rider for a cycling app. Below are separate tasks. For each, read only that task\'s screen and voice lines, answer its question in one or two sentences as that rider would, using only what is shown, and rate how easy the answer was to find (1 very hard to 7 very easy). If the screen does not say, answer what you would conclude and rate it low. Do not read any other files or the app\'s code. Reply with only a JSON array: [{"id": "<task id>", "answer": "...", "ease": <1-7>}]';

/** The open question every round asks besides the task (owner, Dec 19): opportunities, not only friction. */
export const ASK = 'Also, staying in this rider\'s shoes: what would make this screen more useful right now? Think of a moment it could delight you, save you a step, teach you something, or that another app you know does better. One short idea in your own words, or "" if nothing comes to mind.';

/**
 * The instruction above a batch, for a mode, whether tasks name a rider and
 * whether to ask the open opportunity question.
 * @param {{mode?: 'expert'|null, riders?: boolean, ask?: boolean}} [o]
 */
export function batchHead({ mode = null, riders = false, ask = false } = {}) {
  if (!mode && !riders && !ask) return BATCH_HEAD; // unchanged, so older rounds compare
  const who = riders ? ' Each task names its rider; be that person, including what annoys them.' : '';
  const fields = ['"id": "<task id>"', ...(riders ? ['"persona": "<rider>"'] : []), '"answer": "..."', '"ease": <1-7>',
    ...(mode === 'expert' ? ['"friction": [{"heuristic": "H1-H10", "severity": <0-4>, "where": "...", "note": "..."}]'] : []),
    ...(ask ? ['"idea": "..."'] : [])];
  const head = BATCH_HEAD.replace(/ Reply with only.*$/, `${who} Reply with only a JSON array: [{${fields.join(', ')}}]`);
  const withAsk = ask ? `${head}\n\n${ASK}` : head;
  return mode === 'expert' ? `${withAsk}\n\n${EXPERT_PRIMER}` : withAsk;
}

/**
 * Who rides which task: [task, persona] pairs.
 * @param {object[]} tasks
 * @param {{personas?: string[]|null, mix?: boolean}} o personas: each task once
 *   per listed persona that fits it; mix: one rotated persona per task
 * @returns {Array<[object, string|null]>}
 */
export function riderPairs(tasks, { personas = null, mix = false } = {}) {
  if (personas) return tasks.flatMap((t) => personas.filter((p) => fits(p, t.persona)).map((p) => [t, p]));
  if (mix) return mixFor(tasks).map((p, i) => [tasks[i], p]);
  return tasks.map((t) => [t, null]);
}

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const bank = loadBank(bankPath(argv));
  const ids = opt('ids')?.split(',');
  const tasks = bank.tasks.filter((t) => (!ids || ids.includes(t.id)) && (!opt('area') || t.area === opt('area')));
  const out = opt('out') ?? new URL('./out/', import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  const n = Number(opt('batch'));
  const mode = opt('mode') === 'expert' ? 'expert' : null;
  const pairs = riderPairs(tasks, { personas: opt('personas')?.split(',') ?? null, mix: n > 0 && !argv.includes('--bank-personas') });
  const riders = pairs.some(([, p]) => p);
  const prompt = ([t, as]) => promptFor(t, bank.personas, { as, mode });
  for (const pr of pairs) writeFileSync(`${out}/${pr[0].id}${pr[1] ? `--${pr[1]}` : ''}.md`, `${prompt(pr)}\n`);
  for (let i = 0; n > 0 && i * n < pairs.length; i++) {
    const part = pairs.slice(i * n, i * n + n).map(prompt);
    writeFileSync(`${out}/batch-${i + 1}.md`, `${batchHead({ mode, riders, ask: argv.includes('--ask') })}\n\n${part.join('\n\n==================\n\n')}\n`);
  }
  const who = riders ? `, riders ${[...new Set(pairs.map(([, p]) => p))].join(', ')}` : '';
  console.log(`Wrote ${pairs.length} prompts to ${out}${n > 0 ? ` in ${Math.ceil(pairs.length / n)} batches` : ''}${who}${mode ? ', expert mode' : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
