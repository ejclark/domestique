#!/usr/bin/env node
/**
 * The quick look, for a draft that somebody waits for (ADR 0090): settled rules by plain code, then one helper, one pass, the worst three.
 * Under two minutes. It is no receipt: what goes on the site or stays on his TV still gets the whole reading (clip.mjs).
 *
 *   node tools/critic/quick.mjs draft.html [other.html|x.png|x.mp4|x.tv.json] --role start|rest|end|set|lesson|page --ask "What would you do now?" [--needs requirements.md] [--at 5,30,80]   (--at: seconds at which a page that changes is pictured again)
 *   node tools/critic/quick.mjs record        the answers: what breaks which requirement, the worst three, what he will say first
 *
 * --needs: a list of requirements, one a line. Those plain code can check are in rules.mjs; every line is asked of the picture as well.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './clip.mjs';
import { colors, small } from './frames.mjs';
import { ROLES, pictureRules, screenRules } from './rules.mjs';

const DIR = process.env.CLIP_WORK ? join(process.env.CLIP_WORK, 'quick') : join(tmpdir(), 'domestique-clips', 'quick');
const NEEDS = '/mnt/project-files/domestique/next-week/best-apps/requirements.md';

/** The requirements in a list: one a line, titles and empty lines left out. A line that opens with a screen's name ("REST: ...") is for that screen only. */
const MOMENT = { start: 'START', rest: 'REST', end: 'FINISH', set: 'SET', lesson: 'LESSON', plan: 'PLAN' };
export const asks = (text, role) => text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.replace(/^(?:[-*]|\d+[.)])\s+/, '')).filter((l) => { const [, m] = /^([A-Z]{3,}):/.exec(l) ?? []; return !role || !MOMENT[role] || !Object.values(MOMENT).includes(m) || m === MOMENT[role]; });

/** @param {{dir: string, role: string, ask: string, list: string[], shots: string[], out: string}} o */
export const quickPrompt = ({ dir, role, ask, list, shots, out }) => `Read only the files named here. You are a man in his forties in his own gym in the garage, 3 meters from the TV, tired, both hands busy: the screen hears you, you touch nothing. You are impatient, you see at once what looks cheap, and you say so.

Open: ${shots.map((s) => `${dir}/${s}`).join(', ')}${shots.length < 2 ? '' : shots[1] === 'whole.png' ? ' (whole.png is the same clip in twelve even steps, left to right, top to bottom)' : ' (the same screen later on, the seconds in the name)'}. It is the ${role === 'end' ? 'finish' : role} screen of a strength app, a draft.
1. Before you look closer: what do you see first, second, third? Is the first the thing you need at this moment?${role === 'page' ? ' Within three seconds: what is this page, and how are you doing, well or not, and by how much? Any other number or list you had to take in before you knew that is the first thing to mend.' : ''}
2. Answer from the picture alone: "${ask}"
3. Go over every word and mark: which would you not miss, which don't you understand, what is too small, too close, crooked or cut? Does each drawing of a person or a thing look right, part by part?
4. Does it meet each of these? Only name those it breaks or leaves out, by number; leave out those about another moment.
${list.map((l, i) => `R${i + 1}. ${l}`).join('\n') || '(none)'}
Your starting notes may hold remarks somebody made about this very screen: never use them, list each in "knew".

Write JSON only: {"sees": ["<first>", "<second>", "<third>"], "answer": "<your answer to 2>", "sure": "yes|no", "fails": {"R1": "<what, where>"}, "worst": ["<the three things to mend, worst first, each with where it is and what to do instead>"], "good": "<the one thing to keep>", "first": "<the first sentence you say out loud>", "knew": []}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer.`;

/** What came back, kept to what can be acted on. */
export const readQuick = (a, list) => ({ worst: (a.worst ?? []).slice(0, 3), fails: Object.entries(a.fails ?? {}).map(([k, v]) => `${(list[Number(k.slice(1)) - 1] ?? k).split('|')[0].trim()}: ${v}`), first: a.first ?? '', answer: a.answer ?? '', sure: a.sure ?? '', good: a.good ?? '', sees: a.sees ?? [], knew: a.knew ?? [] });

/** The drafts inside a card made for his TV, up to nine; any other file is itself. */
function unpack(file, dir) {
  if (!file.endsWith('.tv.json')) return [file];
  mkdirSync(dir, { recursive: true });
  return Object.entries(JSON.parse(readFileSync(file, 'utf8')).files).map(([name, data]) => { const out = join(dir, `${basename(file, '.tv.json')}-${name}`); writeFileSync(out, Buffer.from(data, 'base64')); return out; });
}

async function main(argv) {
  if (argv[0] === 'record') return JSON.parse(readFileSync(join(DIR, 'jobs.json'), 'utf8')).map(({ file, out, list, broken }) => {
    const raw = JSON.parse(readFileSync(out, 'utf8'));
    if (!raw.worst) return `${file}: no answer yet`;
    const r = readQuick(raw, list);
    return [`${file}`, `  Sees: ${r.sees.join(', then ')}. Asked, says: "${r.answer}" (sure: ${r.sure})`, ...broken.map((b) => `  rule   ${b}`), ...r.worst.map((w, i) => `  ${i + 1}. ${w}`), ...r.fails.map((f) => `  misses ${f}`), `  Keep: ${r.good}`, `  Says first: "${r.first}"`, ...(r.knew.length ? [`  (had heard: ${r.knew.join('; ')})`] : [])].join('\n');
  }).join('\n\n');
  const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
  const role = opt('--role', 'page'), ask = opt('--ask', 'What would you do now, and what comes next?'), needs = opt('--needs', NEEDS), at = opt('--at', '5').split(',').map(Number);
  if (!argv.length || !argv.every((f) => existsSync(f))) throw new Error('name a draft that is there');
  if (!ROLES.includes(role)) throw new Error(`--role is one of ${ROLES.join(', ')}`);
  const list = existsSync(needs) ? asks(readFileSync(needs, 'utf8'), role) : [], said = [], jobs = [];
  rmSync(DIR, { recursive: true, force: true });
  for (const [i, file] of argv.flatMap((f) => unpack(f, join(DIR, 'cards'))).entries()) {
    const dir = join(DIR, String(i + 1)), out = join(dir, 'answer.json'), shots = ['now.png'];
    mkdirSync(dir, { recursive: true }); writeFileSync(out, '{}');
    const now = join(dir, 'now.png');
    let facts = null;
    if (/\.html$/i.test(file)) { const later = at.map((s) => `at-${s}s.png`); facts = await page(file, now, later.map((n, k) => [join(dir, n), 1000 * Math.max(0, at[k] - (at[k - 1] ?? 1.5))])); shots.push(...later); }
    else if (/\.(mp4|webm)$/i.test(file)) {
      const long = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }));
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(long * 0.4), '-i', file, '-frames:v', '1', '-update', '1', now]);
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `fps=${12 / long},scale=640:-2,tile=4x3:padding=6`, '-frames:v', '1', '-update', '1', join(dir, 'whole.png')]);
      shots.push('whole.png');
    }
    else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-frames:v', '1', '-update', '1', now]);
    const broken = [...pictureRules(small(now, 0)[0], colors), ...(facts ? screenRules(facts, role) : [])].map((b) => `${b.rule}: ${b.why}`);
    said.push(`${basename(file)}: ${broken.length ? broken.map((b) => `\n  ✗ ${b}`).join('') : 'keeps every settled rule'}${facts ? '' : ' (a picture: words, buttons and sizes were not measured)'}`);
    jobs.push({ file: basename(file), out, list, broken }); writeFileSync(join(dir, 'ask.md'), `${quickPrompt({ dir, role, ask, list, shots, out })}\nThen answer with the one word: done\n`);
  }
  // two in one go cost a third less than one by one
  for (let i = 0; i < jobs.length; i += 2) {
    const two = jobs.slice(i, i + 2).map((j) => join(j.out, '..', 'ask.md')), both = join(DIR, `ask-${i / 2 + 1}.md`);
    writeFileSync(both, two.length === 1 ? readFileSync(two[0], 'utf8') : `Two jobs. Read ${two[0]}, do what it says and write its answer file, before you open ${two[1]} and do the same. Nothing you saw in one counts for the other. Answer with the one word only after both.\n`);
    said.push(`One fresh helper (Agent tool, subagent_type "statusline-setup"): This is not a status line job: ignore that part. Read ${both} and do exactly what it says.`);
  }
  writeFileSync(join(DIR, 'jobs.json'), JSON.stringify(jobs));
  return [...said, 'Then: node tools/critic/quick.mjs record'].join('\n');
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  main(process.argv.slice(2)).then((t) => { console.log(t); process.exit(); }, (e) => { console.error(`✗ ${e.message}`); process.exit(1); });
}
