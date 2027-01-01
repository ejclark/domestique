/** The kit's live reading (src/kit/read, ADR 0148): no reading is never 0, a number is judged as it is shown, and nobody judges one any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { LOST, NONE, SILENT, beats, shown, sits, whole } from '../../src/kit/read/reading.js';

test('no reading is no number: written as a dash, never 0; nought watts is a reading, a heart at nought isn\'t', () => {
  assert.deepEqual([null, undefined, NaN, 0, 150.4].map(whole), [null, null, null, 0, 150]);
  assert.deepEqual([shown(null), shown(NaN), shown(0), shown(18.04, 1)], [NONE, NONE, '0', '18.0']);
  assert.deepEqual([0, -1, null, undefined, 61].map(beats), [null, null, null, null, 61]);
});

test('judged as it is shown: a hair under the edge reads as the edge, so nobody is asked for 0 more', () => {
  assert.deepEqual([224.4, 224.6, 225, 254.4, 254.6].map((w) => sits(w, [225, 254])), [{ at: 'under', by: 1 }, { at: 'on', by: 0 }, { at: 'on', by: 0 }, { at: 'on', by: 0 }, { at: 'over', by: 1 }]);
  for (let w = 200; w < 280; w += 0.1) assert.equal(sits(w, [225, 254]).by === 0, sits(w, [225, 254]).at === 'on', `${w}`);
});

test('a target either way it is kept; none, and one with no top; no reading is judged by nothing', () => {
  assert.deepEqual(sits(200, { lo: 225, hi: 254 }), { at: 'under', by: 25 });
  assert.deepEqual([sits(200, null), sits(200, undefined), sits(900, [0, Infinity]), sits(0, [225, 254]), sits(null, [225, 254])].map((s) => s.at), ['free', 'free', 'on', 'under', 'missing']);
});

/** Not a live number against a target, or not one he reads: the file, a piece of the line, and why. */
const OTHERS = [
  ['src/parts.js', 'band[0]', 'Today\'s gauges: hours of sleep and the like, with their decimals'], ['src/part-atoms.js', "'–'", 'the same gauges\' own dash'], ['src/two-mics.js', "'–'", 'a table of seconds on a test page'],
];
const words = [...new Set([...Object.values(LOST), ...Object.values(SILENT)])].join('|');
const BY_HAND = [
  /(['"`])(--|–|—)\1/, /\?\? ?['"`]-/, // no reading, written by hand
  /(?<!=)[<>]=?\s*[\w.]*[bB]and(\[\s*[01]\s*\]|\.(lo|hi)\b|\.at\()/, /[bB]and(\[\s*[01]\s*\]|\.(lo|hi))\s*[<>]=?\s*(live|v|w|hr|watts|value)\b/, // judged by hand, either way round
  /\b(live|last|snap)\??\.(watts|hr|rpm)\s*(\?\?|\|\|)\s*0/, /Number\((live|last)\.(watts|hr|rpm)\)|[^\w.]\+(live|last)\.(watts|hr|rpm)\b/, // a missing one turned into nought
  new RegExp(`['"\`>](${words})\\b`), // a lost sensor, named by hand
];
const bare = (t) => t.replace(/\/\*[^]*?\*\/|(?<=^|\s)\/\/.*$/gm, '');
const byHand = (f, t) => bare(t).split('\n').filter((l) => BY_HAND.some((re) => re.test(l)) && !OTHERS.some(([file, piece]) => file === f && l.includes(piece)));
const SRC = new URL('../../', import.meta.url);
const scripts = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => /\.m?[jt]s$/.test(f) && !/\/vendor\/|^src\/(lifter3d|kit\/read|strength)\//.test(f)).map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);
const HOW = `A live number comes from the kit, src/kit/read/reading.ts: whole() and shown() for the number, NONE where there is none, sits() for where it is against its target, LOST and SILENT for a sensor that is gone.
None of them fits? Name the line in OTHERS in test/kit/read.test.ts, with why, in a few words.`;

test('no script writes or judges a live number by hand: the library does', () => {
  assert.deepEqual(scripts.flatMap(([f, t]) => byHand(f, t).map((l) => `${f}: ${l.trim().slice(0, 140)}`)), [], HOW);
  for (const [f, piece, why] of OTHERS) assert.ok(scripts.find(([n]) => n === f)?.[1].includes(piece), `${f} no longer has "${piece}" (${why}): take it out of OTHERS`);
});

test('a way round it is refused, and what only looks like one is let through', () => {
  const ways = [
    "el.textContent = v ?? '--';", 'el.textContent = v ?? "--";', 'el.textContent = `${v ?? `--`}`;', "const DASH = '--';", "return '—';", "x = v ?? '-';", 'if (v < band[0]) push();', "const at = v > band.hi ? 'over' : 'on';", 'const ok = live.watts >= aimBand[0];', 'if (band[0] > live.watts) push();',
    'if (band.lo > v) push();', 'draw(live.watts ?? 0);', 'draw(live.hr || 0);', 'const w = Number(live.watts);', 'const w = +live.watts;', "text('strap lost');", '`<text>no heart signal</text>`', 'const t = `pedals lost: wake them`;', 'if (v<band[ 0 ]) push();', 'const o = { lost: "no power signal" };',
  ];
  for (const w of ways) assert.equal(byHand('src/new.js', w).length, 1, w);
  assert.equal(byHand('src/parts.js', "const DASH = '--';").length, 1, 'another one in a file that is excused for the first');
  const fine = ["el.style.setProperty('--x', 1);", "// v ?? '--'", '/** v < band[0] */', "import { sits } from './kit/read/reading.js'; const { at } = sits(v, band);", 'const mid = (band[0] + band[1]) / 2;', 'if (band[0] > 0) draw();', 'const n = count ?? 0;', "say('Your strap is lost in the drawer');", "a.split('-');", 'for (const b of bands) go(b);'];
  for (const w of fine) assert.equal(byHand('src/new.js', w).length, 0, w);
});
