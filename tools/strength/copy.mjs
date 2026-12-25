#!/usr/bin/env node
/**
 * The copy test: fresh readers see only the pictures of a lift and say how they would do it (test/strength/copy/, ADR 0087).
 *
 *   node tools/strength/copy.mjs                         what still has to be read, or teaches the wrong lift (exit 1 if any)
 *   node tools/strength/copy.mjs prep <dir> [lift[:view+view] ...] [--readers n]
 *        a folder a reader: its picture and prompt. No lifts: those that need it: one reader for a drawing that changed,
 *        two more where the first was unsure or wrong. Give each folder to one fresh
 *        reader who is told nothing else (never the lift, the sheet or the key), the prompt pasted into its brief, and save
 *        its reply as answer.json beside the prompt. Pick the smallest agent that can Read a picture: a big one's own
 *        instructions cost ten times the picture.
 *   node tools/strength/copy.mjs take <dir>              reads the answers into test/strength/copy/readings.json and says what they show
 *
 * prep draws the PNG with @resvg/resvg-js: RESVG=/path/to/node_modules/@resvg/resvg-js/index.js (the repo has no dependencies).
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PIC, toSvg } from '../../src/strength/card.js';
import { PALETTE } from '../../src/strength/figure.js';
import { CANT, KEYS, READINGS, current, lookOf, open, pictures, verdicts } from '../../test/strength/copy/copy.js';

const [cmd, dir, ...rest] = process.argv.slice(2);
const file = new URL('../../test/strength/copy/readings.json', import.meta.url);

/** Rows of pictures, numbered in the order of the rep. */
function sheetSvg(id, views) {
  const rows = views.map((v) => pictures(id, v));
  const W = Math.max(...rows.map((r) => r.length)) * (PIC + 8) + 8, H = rows.length * (PIC + 8) + 8;
  let n = 0;
  const cells = rows.flatMap((r, y) => r.map((prims, x) => `<g transform="translate(${8 + x * (PIC + 8)} ${8 + y * (PIC + 8)})"><svg width="${PIC}" height="${PIC}" viewBox="0 0 ${PIC} ${PIC}">${prims.map(toSvg).join('')}</svg><text x="7" y="17" font-size="14" font-weight="700" fill="#fff">${++n}</text></g>`));
  const plain = (s) => s.replace(/var\((--[\w-]+)(?:,\s*(#\w+))?\)/g, (_, v, hex) => hex ?? Object.values(PALETTE).find((c) => c[0] === v)?.[1] ?? '#fff'); // a PNG has no style sheet
  return { svg: plain(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Liberation Sans"><rect width="${W}" height="${H}" fill="#22304d"/>${cells.join('')}</svg>`), rows: rows.map((r) => r.length) };
}

/** The order of the answers moves with the reader, so nobody is led by the first one. */
const options = (p, reader, i) => { const all = [p.right, ...p.wrong, ...p.harm]; const k = (reader + i) % all.length; return [...all.slice(k), ...all.slice(0, k), CANT]; };

function prompt(id, rows, reader, picture) {
  const last = rows.length > 1 ? ` Pictures 1 to ${rows[0]} are one rep in order; the rest show the same person and the same lift from another side.` : ` They are one rep, in order from 1 to ${rows[0]}.`;
  return `Someone drew how to do a strength exercise. You have never seen it before and nobody told you its name.
Look at the picture ${picture} with the Read tool. Open nothing else and search for nothing.${last}

1. In your own words, 60 to 90 words: how would you do this, so that a friend with the same gear could copy you? Say where the body is, where the arms and the weights go, how far, and where it ends. Only what the pictures show you, not what you know about exercises.
2. For each question pick ONE answer, copied word for word. If the pictures leave it open, pick "${CANT}". Go by what the pictures look like to you, even if that would be an odd way to train.
3. For each answer say how you got it: "saw" if the pictures show it plainly, "guessed" if you had to work it out from a hint, from what is usual, or by ruling answers out. Be strict: a right guess helps nobody.
${KEYS[id].points.map((p, i) => `\n${p.id}: ${p.ask}\n${options(p, reader, i).map((o) => `   - ${o}`).join('\n')}`).join('\n')}

4. What do the pictures NOT let you know that a friend copying you could get wrong? Say it in a sentence, and list the names of the questions above that it touches.

Reply with only this JSON, nothing before or after it:
{"says": "<your words from 1>", "picks": {${KEYS[id].points.map((p) => `"${p.id}": "<answer>"`).join(', ')}}, "how": {${KEYS[id].points.map((p) => `"${p.id}": "saw or guessed"`).join(', ')}}, "hard": "<your sentence from 4>", "unclear": ["<question name>"]}
`;
}

if (cmd === 'prep') {
  const n = rest.includes('--readers') ? Number(rest[rest.indexOf('--readers') + 1]) : 0;
  const asked = rest.filter((a, i) => !a.startsWith('--') && rest[i - 1] !== '--readers');
  const jobs = (asked.length ? asked : Object.keys(KEYS).filter((id) => open(id).some((w) => w.need !== 'draw'))).map((a) => { const [id, v] = a.split(':'); const had = v ? 0 : current(id)?.readers.length ?? 0; return { id, views: v?.split('+') ?? KEYS[id].views, had, n: n || (had ? 3 - had : 1) }; });
  const { Resvg } = await import(pathToFileURL(resolve(process.env.RESVG ?? 'node_modules/@resvg/resvg-js/index.js')).href);
  jobs.forEach(({ id, views, had, n: many }, k) => {
    const { svg, rows } = sheetSvg(id, views);
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1664 } }).render().asPng();
    for (let r = 0; r < many; r++) {
      const at = resolve(dir, `${k + 1}-${r + 1}`);
      mkdirSync(at, { recursive: true });
      writeFileSync(join(at, 'picture.png'), png);
      writeFileSync(join(at, 'prompt.txt'), prompt(id, rows, had + r, join(at, 'picture.png')));
    }
  });
  writeFileSync(resolve(dir, `jobs-${process.pid}.json`), JSON.stringify(jobs.map(({ id, views, n: many }, k) => ({ lift: id, views, look: lookOf(id, views), k: k + 1, n: many }))));
  console.log(`${jobs.map((j) => `${j.id} (${j.n})`).join(', ')} -> ${dir}`);
} else if (cmd === 'take') {
  const jobs = readdirSync(dir).filter((f) => /^jobs-.*json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
  const got = jobs.map(({ k, n, ...job }) => ({ ...job, when: new Date().toISOString().slice(0, 10), readers: Array.from({ length: n }, (_, r) => JSON.parse(readFileSync(join(dir, `${k}-${r + 1}`, 'answer.json'), 'utf8'))) }));
  for (const g of got) for (const r of g.readers) for (const p of KEYS[g.lift].points) if (![p.right, ...p.wrong, ...p.harm, CANT].includes(r.picks[p.id])) throw new Error(`${g.lift} ${p.id}: "${r.picks[p.id]}" is no answer we gave`); else if (!['saw', 'guessed'].includes(r.how?.[p.id])) throw new Error(`${g.lift} ${p.id}: say how, saw or guessed`);
  const same = (a, b) => a.lift === b.lift && String(a.views) === String(b.views) && a.look === b.look;
  for (const g of got) g.readers.unshift(...(READINGS.find((r) => same(g, r))?.readers ?? [])); // the second and third join the first
  writeFileSync(file, `${JSON.stringify([...READINGS.filter((r) => !got.some((g) => same(g, r))), ...got], null, 1)}\n`);
  for (const g of got) { console.log(`${g.lift} (${g.views.join(' and ')})`); for (const v of verdicts(g.lift, g.readers)) console.log(`  ${v.verdict.padEnd(6)} ${v.id}: ${v.right} of ${v.of} right, ${v.saw} saw it${v.verdict === 'taught' ? '' : ` | ${v.picks.join(' | ')}`}`); }
} else {
  const todo = Object.keys(KEYS).flatMap((id) => open(id).map((w) => w.why));
  console.log(todo.length ? todo.join('\n') : `${Object.keys(KEYS).length} lifts read, every safety point taught`);
  process.exitCode = todo.length ? 1 : 0;
}
