#!/usr/bin/env node
/**
 * Hand whole planted workouts to a judge, two ways:
 *   lived  one reader for each workout, minute by minute with its pictures: how tools/critic asks today (its first 14 minutes)
 *   page   several workouts to one reader, each on one page (beats.txt): the whole workout at a glance
 *
 *   node tools/plant/ask-walk.mjs lived|page --walks <folder> --key <key.json> --out <folder> --name v1 [--judge <file.mjs>: WORKOUT questions] [--each 4] [--minutes 14]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ABOUT, looksPrompt } from '../critic/looks.mjs';
import { toText } from '../critic/text.mjs';
import { SIZE } from './bases.mjs';

const [mode, ...args] = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const walks = resolve(opt('--walks')), out = resolve(opt('--out')), name = opt('--name', 'v1');
const ids = JSON.parse(readFileSync(resolve(opt('--key')), 'utf8')).map((x) => x.id);
mkdirSync(out, { recursive: true });
const answer = (file, first) => `Write a JSON object and nothing else, with every workout in it:
{"${first}": {"findings": [{"way": "<WAY>", "at": "<row or minute>", "what": "<what is wrong or missing, one plain sentence>", "hurts": "stops" | "slows" | "small"}]}${mode === 'page' ? ', ...' : ''}}
"stops": a person would stop, do the wrong thing, get hurt or lose something; "slows": they hesitate, ask or repeat themselves; "small": the rest. Worst first, each finding one thing, and only what you are sure of: finding little is a good result, and a good workout has few.
Put it in the file ${file}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;
const give = (stem, text) => { writeFileSync(`${stem}.json`, '{}'); writeFileSync(`${stem}.md`, text); console.log(`${stem}.md`); };

if (mode === 'lived') {
  const end = Number(opt('--minutes', 14)) * 60;
  for (const id of ids) {
    const rows = readFileSync(join(walks, id, 'walk.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.s <= end + 12);
    const file = join(walks, id, `lived-${name}.txt`);
    writeFileSync(file, toText(rows, SIZE));
    const stem = join(out, `${name}-lived-${id}`);
    const asked = looksPrompt({ as: 'lift', dir: join(walks, id), pictures: rows.filter((r) => r.who === 'PICTURE').map((r) => r.what), out: `${stem}.json` });
    const cut = asked.slice(0, asked.indexOf('Write a JSON object')).replace(/Read [^\n]*sizes\.txt too[^\n]*\n\n/, '').replace('Read the sizes file. ', '').replace(/ In the bottom left corner[^\n]*/, '').replace(`${join(walks, id)}/walk.txt`, file);
    give(stem, cut + answer(`${stem}.json`, id));
  }
} else {
  const { WORKOUT } = await import(pathToFileURL(resolve(opt('--judge'))).href);
  const each = Number(opt('--each', 4));
  for (let i = 0; i < ids.length; i += each) {
    const part = ids.slice(i, i + each);
    const stem = join(out, `${name}-page-${i / each + 1}`);
    give(stem, `Read only the files named here, nothing else on this machine. If you happen to know anything about this app's owner, the project or past complaints, leave it out.

${ABOUT.lift}

Here are ${part.length} whole workouts, each on one page: ${part.map((id) => `${join(walks, id, 'beats.txt')} (call it ${id})`).join(', ')}. Every numbered row is one thing the app was busy with: a set, a rest, a page. It says when and how long, what could be read on the screen ("…" stands between how it began and how it ended), which buttons were there, how many of the marks at the top were filled, and every line said out loud, with the second it came. They are different workouts of the same app, some of them with things gone wrong: never compare one with another, judge each on its own. The lifter in them is made up: they say done and ready when they feel like it, and now and then forget.

Read one page from top to bottom, then judge that workout these ${WORKOUT.length} ways, one after the other, going through the whole page again for each, before you open the next:
${WORKOUT.map(([k, v], n) => `${n + 1}. ${k}. ${v}`).join('\n')}

Up to 10 findings for each workout.

${answer(`${stem}.json`, part[0])}`);
  }
}
