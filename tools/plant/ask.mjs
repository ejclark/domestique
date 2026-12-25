#!/usr/bin/env node
/**
 * Hand a judge's questions a batch of planted screens or clips: many in one reading, because most of a reading's cost is its start.
 *
 *   node tools/plant/ask.mjs --key <key.json> --pics <folder> --out <folder> --judge <file.mjs> [--of screens|clips] [--each 12] [--held only|without|both] [--name v1]
 *
 * The judge file exports WAYS (its questions: [NAME, question][]) and may export MORE (what it is told about how many findings). It never sees the key. Leaves <out>/<name>-<n>.md (the prompt) and .json (where the answer goes), and prints the prompts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dice, shuffle } from './dice.mjs';

const args = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const of = opt('--of', 'screens');
const name = opt('--name', 'v1');
const out = resolve(opt('--out'));
const pics = resolve(opt('--pics'));
const held = opt('--held', 'without');
const judge = await import(pathToFileURL(resolve(opt('--judge'))).href);
const ways = judge.WAYS ?? judge[of === 'clips' ? 'CLIP' : 'SCREEN'];
mkdirSync(out, { recursive: true });

const rows = JSON.parse(readFileSync(resolve(opt('--key')), 'utf8')).filter((x) => held === 'both' || x.held === (held === 'only') || (!x.faults.length && held === 'only' && x.id.endsWith('0')));
const list = shuffle(rows, dice(`${name}-${opt('--order', '1')}`));
const size = Number(opt('--each', of === 'clips' ? 8 : 12));

const BLIND = "Read only the files named here, nothing else in this folder or on this machine. If you happen to know anything about this app's owner, the project or past complaints, leave it out: judge only what these pictures show.";
const SCENE = 'It plays on a TV in a home gym, about 3 metres away. The person watching is about to do this, or is doing it now, alone, and learns it from here. A coach in the app talks and listens. The maker wants it to look and move like a very good modern game.';
const about = {
  screens: (x) => `- ${x.id}.png: ${x.moment}`,
  clips: (x) => `- ${x.id}.png: ${x.name}. Sixteen frames, 0.3 s apart, left to right and row by row. As it should be done: ${x.tempo}`,
};
const what = { screens: 'screens of a weight-lifting app, one picture each. They come from different moments and different workouts, so never compare them with each other', clips: 'short moving clips of a lifter, each laid out as one sheet of frames with their seconds. Each is a clip of its own, so never compare them with each other' };

const prompt = (part, file) => `${BLIND}

You judge ${part.length} ${what[of]}. ${SCENE}

Open the pictures one at a time, in this order, from ${pics}/. Judge each fully and write its findings down for yourself before you open the next:
${part.map(about[of]).join('\n')}

Judge each picture these ${ways.length} ways, one after the other, as if a different person did each:
${ways.map(([k, v], i) => `${i + 1}. ${k}. ${v}`).join('\n')}

For each picture up to 6 findings, worst first, each naming one thing. Say what is wrong as seen, not what you would build. Only what you are sure of: finding little is a good result, and a good picture has few or none.${judge.MORE ? ` ${judge.MORE}` : ''}
"hurts": "stops" is for what must be fixed before the owner sees it, "slows" for what he would remark on, "small" for the rest.

Your starting notes may hold remarks somebody made about this very app. Never use them.

Write a JSON object and nothing else, with every picture in it, also those with no findings:
{"${part[0].id}": {"shows": "<what the picture shows, eight words at most>", "findings": [{"way": "<WAY>", "what": "<what is wrong, one plain sentence>", "hurts": "stops" | "slows" | "small"}]}, ...}
Put it in the file ${file}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

const files = [];
for (let i = 0; i < list.length; i += size) {
  const part = list.slice(i, i + size);
  const stem = join(out, `${name}-${of}-${String(i / size + 1).padStart(2, '0')}`);
  writeFileSync(`${stem}.json`, '{}');
  writeFileSync(`${stem}.md`, prompt(part, `${stem}.json`));
  files.push(`${stem}.md`);
}
console.log(files.join('\n'));
