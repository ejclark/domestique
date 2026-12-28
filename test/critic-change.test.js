// A reading that fits the change (ADR 0114): what plain code lets by, and what always gets a person's eye.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { byChance, crowded, fit, lines, pixels, same, touches } from '../tools/critic/change.mjs';
import { encodePng } from '../tools/fidelity/png.mjs';
import { openStops } from '../tools/critic/gate.mjs';

const small = { read: true, joined: 1, files: ['src/strength/plan.js'], touchy: [], changed: 0, of: 300, lines: 0 };
const reading = (o) => fit({ ...small, ...o }).reading;

test('how much reading does a change need?', () => {
  assert.equal(reading({}), 'none');
  assert.equal(reading({ changed: 2 }), 'part');
  assert.equal(reading({ lines: 1 }), 'part', 'a line said differently is a change too');
  assert.equal(reading({ joined: 2 }), 'full', 'a release that joins several');
  assert.equal(reading({ changed: 200 }), 'full', 'most of it changed');
  assert.equal(reading({ read: false }), 'full', 'nobody read what it comes from');
  assert.equal(reading({ files: ['src/lifter3d/rep.js'] }), 'full', 'the 3D lifter is not in these pictures');
});

test('pain, help, saved data and sign-in always get a reader, also when no screen changed', () => {
  const near = (files, diff = '') => touches(files, diff).map((t) => t.what);
  assert.deepEqual(near(['src/strength/hurt-ask.js']), ['pain']);
  assert.ok(near(['src/saved.js']).includes('saved data'));
  assert.ok(near(['src/home/sync.js']).includes('sign-in'));
  assert.deepEqual(near(['src/strength/plan.js'], "+ say('Does anything hurt?')"), ['pain'], 'by its words, in any file');
  assert.deepEqual(near(['src/strength/plan.js'], '+ const signal = design(1)'), []);
  assert.equal(reading({ touchy: touches(['src/strength/hurt.js'], '') }), 'part');
});

test('a clock a minute off is no change; a weight, a word, a color or a sentence is', () => {
  const a = { words: ['Done by 3:21 11 min early', '20 lb'], said: ['Ten left.'] };
  assert.ok(same(a, { ...a, words: ['Done by 3:22 10 min early', '20 lb'] }, 420));
  assert.ok(!same(a, { ...a, words: ['Done by 3:21 11 min early', '25 lb'] }, 90));
  assert.ok(!same(a, a, 420), 'the same words, other pixels');
  assert.ok(!same(a, { ...a, words: ['Done by 3:22 10 min early', '20 lb'] }, 5000), 'the clock does not cover this much');
  assert.ok(!same(a, { ...a, said: ['Five left.'] }, 0));
});

test('what the coach says, and how long a line stands', () => {
  const walk = (sec, line = 'Rest a minute.') => `0:10  COACH: ${line}\n0:20  GONE AGAIN: "Weights to your chest" after ${sec} s\n`;
  assert.deepEqual(lines(walk(4.3), walk(5.8)), []);
  assert.equal(lines(walk(4.3), walk(9)).length, 1);
  assert.deepEqual(lines(walk(4), walk(4, 'Rest two minutes.')), ['no longer: COACH: Rest a minute.', 'new: COACH: Rest two minutes.']);
});

test('a part reading never closes a point that was open on the version before', () => {
  const full = { id: 'K-1', kind: 'full', stops: [{ n: 1, moment: 'rest', what: 'old' }], answers: {} };
  const part = { id: 'K-2', kind: 'part', of: 'K-1', stops: [{ n: 1, moment: 'set', what: 'new' }], answers: { 1: 'answered in a sentence' } };
  assert.deepEqual(openStops(part, [full, part]).map((s) => `${s.id} ${s.n}`), ['K-1 1']);
  assert.equal(openStops({ ...part, of: 'K-9' }, [part]).length, 1);
});

test('a thin line or a small dot is seen; stray pixels on the edges of letters are not', () => {
  const w = 64, blank = () => new Uint8Array(w * 64 * 3), draw = (dots) => { const f = blank(); for (const [x, y] of dots) f[(y * w + x) * 3] = 200; return f; };
  assert.equal(crowded(blank(), draw([[3, 3], [20, 9], [21, 9], [40, 50]]), w), 0);
  assert.equal(crowded(blank(), draw(Array.from({ length: 64 }, (_, x) => [x, 30])), w), 64);
  assert.equal(crowded(blank(), draw(Array.from({ length: 16 }, (_, i) => [i % 4, (i / 4) | 0])), w), 16);
});

test('two saved pictures, read without any other program', () => {
  const dir = mkdtempSync(join(tmpdir(), 'change-')), size = 32;
  const put = (name, line) => { const data = new Uint8Array(size * size * 4).fill(255); if (line) for (let x = 0; x < size; x += 1) data[(9 * size + x) * 4] = 0; writeFileSync(join(dir, name), encodePng({ width: size, height: size, data })); return join(dir, name); };
  assert.equal(pixels(put('a.png'), put('b.png')), 0);
  assert.equal(pixels(put('a.png'), put('c.png', true)), size);
});

test('a screen that reads as before in the last pictures was chance; one that still reads otherwise is a change', () => {
  const row = (state, words) => ({ size: 'tv', state, words: [words], said: [] });
  const left = [{ key: 'tv/finish', why: 'words' }, { key: 'tv/week', why: 'words' }, { key: 'tv/body', why: '900 pixels' }];
  const before = [row('finish', 'Up'), row('week', 'Mon'), row('body', 'Chest')];
  assert.deepEqual(byChance(left, [row('finish', 'Up'), row('week', 'Tue'), row('body', 'Chest')], before), ['tv/finish']);
});
