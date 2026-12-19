#!/usr/bin/env node
/**
 * Pixel riders, step 2: one blind-rider prompt per task and theme that points
 * at the task's phone screenshot instead of describing the screen in text.
 * Same persona, place and question as the text prompts (render.mjs), same
 * reply format as .claude/agents/blind-rider.md, never the answer key and
 * never the page's text (the rider has to read the picture).
 *
 *   node tools/pixel-eval/prompts.mjs [--manifest out/manifest.json] [--images dir] [--out dir] [--themes day,night] [--batch 5]
 *
 * --images is where the PNGs are as the rider will open them (default: the
 * manifest's folder); paths in the prompts are absolute. --batch N also writes
 * batch-<theme>-1.md...: N tasks under one instruction, one fresh rider each.
 * Voice lines heard in the last 45 s come from the real app's speech during
 * the shot (manifest `heard`), as the text prompts carry theirs.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadBank } from '../ux-eval/bank.mjs';

/** Above every prompt or batch: read the named image, answer from it alone, JSON only. */
export const HEAD = 'You are a blind test rider for a cycling app. Each task below names one phone screenshot: open that image file (with the Read tool) and look at it the way a rider glances at a phone on the handlebars. Reading the image files these tasks name is part of this prompt; read nothing else (no other files, no code). For each task, answer its question in one or two sentences as that rider would, using only what the screenshot shows and what the task says you heard, and rate how easy the answer was to find (1 very hard to 7 very easy). If the screen does not say, answer what you would conclude and rate it low. Reply with only a JSON array: [{"id": "<task id>", "answer": "...", "ease": <1-7>}]';

/**
 * The prompt text for one task's screenshot.
 * @param {object} task a tasks.json task
 * @param {Record<string, string>} personas
 * @param {{image: string, heard?: Array<{ago: number, text: string}>}} shot image: absolute path
 */
export function promptFor(task, personas, shot) {
  const heard = shot.heard ?? [];
  return [
    `# Task ${task.id}`,
    '',
    `Who you are: ${personas[task.persona]}`,
    // `where` is for the scorer and can give the answer away, so the rider gets `context` or its first two parts (as render.mjs)
    `Where you are: ${task.context ?? task.where.split(',').slice(0, 2).join(',')}. This is a phone app that coaches a bike ride by voice.`,
    '',
    `What the phone screen shows: open this image and look at it: ${shot.image}`,
    heard.length ? `What you just heard from the voice coach:\n${heard.map((h) => `- "${h.text}" (${h.ago} s ago)`).join('\n')}` : 'You have not heard anything from the voice coach in the last 45 seconds.',
    '',
    `Your question: ${task.question}`,
    '',
    'Answer the question in one or two sentences, using only what is in the screenshot and what you heard. Then rate how easy it was to find the answer, 1 (very hard) to 7 (very easy).',
  ].join('\n');
}

/**
 * Every prompt for a manifest: [{id, theme, file, text}], shots that failed left out.
 * @param {{tasks: object[]}} m the shoot manifest
 * @param {{tasks: object[], personas: object}} bank
 * @param {{images: string, themes?: string[]}} o
 */
export function promptsFor(m, bank, { images, themes }) {
  return m.tasks
    .filter((s) => s.ok && (!themes || themes.includes(s.theme)))
    .map((s) => {
      const task = bank.tasks.find((t) => t.id === s.id);
      if (!task) throw new Error(`${s.id}: in the manifest but not the bank`);
      return { id: s.id, theme: s.theme, file: `${s.id}-${s.theme}.md`, text: promptFor(task, bank.personas, { image: join(images, s.file), heard: s.heard }) };
    });
}

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
  const manifestPath = resolve(opt('manifest') ?? new URL('./out/manifest.json', import.meta.url).pathname);
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const bank = loadBank(opt('bank') ? resolve(opt('bank')) : undefined);
  const images = resolve(opt('images') ?? dirname(manifestPath));
  const out = resolve(opt('out') ?? join(dirname(manifestPath), 'prompts'));
  mkdirSync(out, { recursive: true });
  const list = promptsFor(m, bank, { images, themes: opt('themes')?.split(',') });
  for (const p of list) writeFileSync(join(out, p.file), `${HEAD}\n\n${p.text}\n`);
  const n = Number(opt('batch'));
  let batches = 0;
  for (const theme of [...new Set(list.map((p) => p.theme))]) {
    const mine = list.filter((p) => p.theme === theme);
    for (let i = 0; n > 0 && i * n < mine.length; i++, batches++) writeFileSync(join(out, `batch-${theme}-${i + 1}.md`), `${HEAD}\n\n${mine.slice(i * n, i * n + n).map((p) => p.text).join('\n\n==================\n\n')}\n`);
  }
  console.log(`Wrote ${list.length} prompts${batches ? ` and ${batches} batches` : ''} to ${out} (images in ${images})`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
