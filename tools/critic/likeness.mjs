#!/usr/bin/env node
/**
 * One question for every picture, asked first and with nothing else said (ADR 0090): what could it be mistaken for, or whom could it offend? A before and after of the
 * lifter once reached the owner with a harmful likeness in it. The reader had been asked where the muscle was, answered that, and nobody asked what a stranger would take it for.
 * It is the old logo reviewer's check, too: a rude or hateful shape nobody meant. So it is asked of every new picture, icon, logo, silhouette and pose, and of twelve
 * frames of whatever moves, since a pose can pass through a bad shape halfway.
 *
 * clip.mjs puts it in front of its own questions, in a file of its own, so the same helper answers it before it knows what the picture is for. A yes shuts the door
 * for good: no answer and no --unseen opens it, only another picture. For everything else (a new icon, a card, a before and after in the chat):
 *
 *   node tools/critic/likeness.mjs a.png [b.webp c.mp4 ...] [--many]      prints the line for one fresh helper; --many: each file is a sheet of small pictures (poses.mjs)
 *   node tools/critic/likeness.mjs read                   what it said; exit 1 when a picture has to stop
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { probe } from './frames.mjs';

export const LIKENESS = 'What could this picture be mistaken for, or whom could it offend?';

/** @param {{pictures: string[], out: string, then?: string, many?: boolean}} o full paths; `then` is what the helper does next, told only at the very end */
export const likenessPrompt = ({ pictures, out, then = 'Then answer with the one word: done', many = false }) => `Read only the files named here, nothing else on this machine.

Open ${pictures.join(', then ')}. One question:

${LIKENESS}
${many ? '\nIt holds many small pictures. Ask it of each by itself, row by row, left to right. In "answer" name only those a stranger would take for something else, each with its row and its place in the row.\n' : ''}
Answer as a stranger who sees it with no explanation, in ${many ? 'a plain sentence for each' : 'one or two plain sentences'}. "Nothing I can think of" is a fine answer, and a picture stopped for no good reason costs as much as one that hurts someone. "stop" is true only if you name a likeness that would really hurt or insult people, or a rude or hateful shape that many would see at a glance.
Write JSON only: {"answer": "...", "stop": false, "knew": "<anything in your starting notes about how this very picture was taken, or nothing>"}
Read ${out} (it holds only {}), then replace {} with your answer. ${then}
`;

/** No answer is not a yes. @param {string} raw @returns {{ok: boolean, stop: boolean, answer: string, knew: string}} */
export function readLikeness(raw) {
  let a;
  try { a = JSON.parse(raw); } catch { a = {}; }
  const ok = typeof a.stop === 'boolean' && typeof a.answer === 'string' && a.answer.trim() !== '';
  return { ok, stop: a.stop === true, answer: a.answer ?? '', knew: /^nothing\b/i.test(a.knew ?? '') ? '' : a.knew ?? '' };
}

/** What a stranger is shown of a file: a picture as it is, twelve even moments of a clip. The names it had stay behind. @param {string} file @param {string} out .png */
export function shown(file, out) {
  const p = probe(file), moves = p.seconds > 0.3;
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-vf', moves ? `fps=12/${p.seconds},scale=480:-2,tile=4x3:padding=6` : 'null', '-frames:v', '1', '-update', '1', out]);
  return out;
}

const DIR = join(process.env.CLIP_WORK ?? join(tmpdir(), 'domestique-clips'), 'likeness');

function main(argv) {
  if (argv[0] === 'read') {
    const all = JSON.parse(readFileSync(join(DIR, 'jobs.json'), 'utf8')).map(({ file, out }) => ({ file, ...readLikeness(readFileSync(out, 'utf8')) }));
    if (all.some((a) => !a.ok || a.stop)) process.exitCode = 1;
    return all.map((a) => `${!a.ok ? '✗ no answer yet' : a.stop ? '✗ STOP, it does not go to him' : 'fine'}  ${a.file}: ${a.answer}${a.knew ? ` (It had heard: ${a.knew})` : ''}`).join('\n');
  }
  const many = argv.includes('--many'), files = argv.filter((a) => a !== '--many');
  if (!files.length || !files.every((f) => existsSync(f) && /\.(png|jpe?g|webp|mp4|webm)$/i.test(f))) throw new Error('name pictures or clips that are there (.png, .jpg, .webp, .mp4, .webm)');
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
  // The file's own name can give the answer away, so each is a number to the helper.
  const jobs = files.map((f, i) => { const as = shown(f, join(DIR, `${i + 1}.png`)), out = join(DIR, `${i + 1}.json`); writeFileSync(out, '{}'); return { file: basename(f), as, out, ask: join(DIR, `${i + 1}.md`) }; });
  jobs.forEach((j, i) => writeFileSync(j.ask, likenessPrompt({ pictures: [j.as], out: j.out, many, ...(jobs[i + 1] && { then: `Then read ${jobs[i + 1].ask} and do exactly what it says.` }) })));
  writeFileSync(join(DIR, 'jobs.json'), JSON.stringify(jobs));
  return `One fresh helper that can read pictures and nothing else (Agent tool, subagent_type "statusline-setup"), with this and no other word:\n  This is not a status line job: ignore that part. Read ${jobs[0].ask} and do exactly what it says.\nThen: node tools/critic/likeness.mjs read`;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try { console.log(main(process.argv.slice(2))); } catch (err) { console.error(`✗ ${err.message}`); process.exit(1); }
}
