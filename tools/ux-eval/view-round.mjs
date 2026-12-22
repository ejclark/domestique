#!/usr/bin/env node
/**
 * A picture round for ride views: riders look at phone pictures (view-shots.mjs), one agent answering as a panel
 * of three, and the answers are graded against keys written from the ride's facts before anyone saw a screen.
 *
 *   node tools/ux-eval/view-round.mjs prompt --bank bank.json --shots <dir> --out <dir> [--expert] [--glance]
 *   node tools/ux-eval/view-round.mjs grade  --bank bank.json --out <dir> [--label name] [--json]
 *
 * prompt writes <out>/prompt.md (no keys, pictures under opaque names) and prints the one line to spawn a rider
 * with; the panel writes <out>/r1.json to r3.json ([{id, answer, ease, ...}]). --glance tells riders they get one
 * look and shows a softened, small picture made by the caller. --expert asks one UX reviewer for friction and
 * for what is missing instead. grade prints task success with its 95% interval on tasks (three riders in one
 * agent share a mind, so tasks are the honest n, ADR 0029), ease, and every miss with its answer to read.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { adjustedWald, pct } from './stats.mjs';
import { SEQ_STEM, SEQ_ENDS } from './seq.mjs';

const WHO = {
  owner: 'an experienced rider who knows your FTP is 200 W, your max heart rate 190 and what zones are',
  new: 'new to structured riding, little jargon',
  fader: 'very tired, late in a hard effort',
  older: 'in your sixties, eyesight not great, no reading glasses on the bike',
  'tech-averse': 'not a gadget person; you want to be told plainly',
};
const HABITS = ['skims: the biggest thing first, then gives up', 'reads carefully', 'is impatient and mid-effort: one look, one conclusion'];

/** One line of the coach's voice, as heard. */
const heardLine = (h) => (h?.length ? `Just heard: ${h.map((x) => `"${x.text}" (${x.ago} s ago)`).join(' ')}` : 'Heard nothing in the last 20 seconds.');

/** Grade one answer against its key. @param {{must: string[][], mustNot?: string[]}} task @param {string} answer */
export function passes(task, answer) {
  const has = (re) => new RegExp(re, 'i').test(answer);
  return task.must.every((g) => g.some(has)) && !(task.mustNot ?? []).some(has);
}

/**
 * Task success and ease over a panel's replies.
 * @param {object[]} tasks @param {Array<Array<{id: string, answer: string, ease: number}>>} riders
 */
export function gradeRound(tasks, riders) {
  const rows = tasks.map((t) => {
    const got = riders.map((r) => r.find((x) => x.id === t.id)).filter(Boolean);
    return { id: t.id, kind: t.kind, asked: t.question, key: t.key, pass: got.filter((a) => passes(t, a.answer)).length, n: got.length, ease: got.reduce((s, a) => s + a.ease, 0) / Math.max(1, got.length), answers: got.map((a) => ({ ok: passes(t, a.answer), ease: a.ease, answer: a.answer })) };
  });
  const n = rows.reduce((s, r) => s + r.n, 0);
  const pass = rows.reduce((s, r) => s + r.pass, 0);
  const solved = rows.filter((r) => r.pass * 2 > r.n).length;
  const eases = rows.map((r) => r.ease);
  const mean = eases.reduce((a, b) => a + b, 0) / Math.max(1, eases.length);
  const sd = Math.sqrt(eases.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, eases.length - 1));
  return { tasks: rows.length, attempts: n, pass: pass / Math.max(1, n), solved, ci: adjustedWald(solved, rows.length), ease: mean, easeHalf: 2.2 * sd / Math.sqrt(Math.max(1, eases.length)), rows };
}

function prompt({ bank, shots, out, expert, glance }) {
  mkdirSync(join(out, 'pics'), { recursive: true });
  const truth = JSON.parse(readFileSync(join(shots, 'truth.json'), 'utf8'));
  const parts = bank.tasks.map((t) => {
    // a name that says nothing about the build, the view or the task
    const pic = join(out, 'pics', `${createHash('sha1').update(`${out}${t.id}`).digest('hex').slice(0, 8)}.png`);
    copyFileSync(join(shots, `${t.id}.png`), pic);
    const row = truth.find((x) => x.id === t.id);
    return `## ${t.id}\nPicture: ${pic}\nYou are ${WHO[t.persona] ?? t.persona}. ${heardLine(row.heard)}\nQuestion: ${t.question}`;
  });
  const files = expert ? [join(out, 'expert.json')] : HABITS.map((_, i) => join(out, `r${i + 1}.json`));
  const look = glance ? 'The pictures are small and soft on purpose: that is what a bouncing phone an arm\'s length away gives you. Look at each one once.' : 'Look at each picture the way a rider glances at a phone on the handlebars.';
  const body = expert
    ? `You are a senior UX researcher who also trains with power. Open each picture (Read tool) below: a phone cycling app mid-ride, on the handlebars, night or day theme. Read nothing else.\nFor each: could a rider answer the question in a two-second glance, mid-effort? List friction: {"id", "where" (the element), "what" (what goes wrong for the rider), "severity" 0-4 (Nielsen; frequency x impact x persistence; be harsh but don't pad), "fix" (one line)}. Merge repeats across pictures into one entry naming all ids. Then "missing": up to 6 things a rider needs mid-ride that these screens don't give, each {"need" (as "when..., I want..., so I can..."), "evidence" (what in the pictures shows the gap), "where" (which screen)}, best first. Then "keep": up to 4 things that work well.\nWrite one JSON object {"friction": [...], "missing": [...], "keep": [...]} to ${files[0]} and make your final message only the word done.`
    : `You are a panel of three blind test riders for a phone app that coaches bike rides. ${look} Open each picture with the Read tool; read nothing else, run nothing, search nothing.\nAnswer every task three times, as three different riders who do not share answers: rider 1 ${HABITS[0]}; rider 2 ${HABITS[1]}; rider 3 ${HABITS[2]}. Each wears the task's description of who they are. Answer in one or two sentences what that rider would conclude and do, with a rough number where the question asks for one, using only the picture and what was just heard. If the screen doesn't say, give what the rider would really conclude and rate it low. Do not be kind.\nThen rate each: "${SEQ_STEM}" ${SEQ_ENDS}, using the whole scale. Add "wish": a few words on what would have made it easier, or "".\nWrite one JSON array per rider, [{"id", "answer", "ease", "wish"}], to:\n${files.map((f, i) => `- rider ${i + 1}: ${f}`).join('\n')}\nMake your final message only the word done.`;
  writeFileSync(join(out, 'prompt.md'), `${body}\n\n${parts.join('\n\n')}\n`);
  console.log(`Read the file ${join(out, 'prompt.md')} and do exactly what it says. Open only the pictures it names. Call no mcp tools.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
  const has = (k) => process.argv.includes(`--${k}`);
  const bank = JSON.parse(readFileSync(arg('bank'), 'utf8'));
  const out = resolve(arg('out'));
  if (process.argv[2] === 'prompt') prompt({ bank, shots: resolve(arg('shots')), out, expert: has('expert'), glance: has('glance') });
  else {
    const riders = [1, 2, 3].map((i) => join(out, `r${i}.json`)).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')));
    const g = gradeRound(bank.tasks, riders);
    if (has('json')) console.log(JSON.stringify(g));
    else {
      console.log(`${arg('label') ?? out}: ${Math.round(g.pass * 100)}% of ${g.attempts} answers right; ${g.solved} of ${g.tasks} tasks solved (95% ${pct(g.ci)}); ease ${g.ease.toFixed(1)} of 7 (±${g.easeHalf.toFixed(1)})`);
      for (const r of [...g.rows].sort((a, b) => a.pass / a.n - b.pass / b.n || a.ease - b.ease)) {
        console.log(`${r.id} ${r.pass}/${r.n} ease ${r.ease.toFixed(1)}  ${r.kind}`);
        if (r.pass < r.n) { console.log(`   asked: ${r.asked}\n   key: ${r.key}`); r.answers.filter((a) => !a.ok).forEach((a) => console.log(`   MISS (${a.ease}): ${a.answer}`)); }
      }
    }
  }
}
