/** The phone test (hear.html, ADR 0158): from the reader's numbers to an order, where a line begins and ends, and what the lifter is told. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Clock, Cutter, ORDERS, chance, said, spellings, table } from '../hear-worker.ts';
import { LOOK, features, pieces, verdict } from '../src/hear.ts';
import type { Seen } from '../src/hear.ts';
import { parseHeard } from '../src/strength/heard.ts';
import { bring } from '../tools/hear/fetch.mts';

const LIST = ['<unk> 0', '▁done 1', '▁d 2', 'one 3', '▁go 4', '▁stop 5', '▁back 6', '<blk> 7'].join('\n'), OF = pieces(LIST), SIZE = 8;
/** What the reader would say for these pieces, one a frame, sure of itself. */
const lps = (...ids) => Float32Array.from(ids.flatMap((k) => Array.from({ length: SIZE }, (_, i) => (i === k ? -0.01 : -9))));

const T = table(LIST, ['done', 'go', 'stop', 'go back']);
test('an order is found however the reader spells it, held long or cut short', () => {
  assert.deepEqual(spellings('done', OF), [[1], [2, 3]]);
  for (const lp of [lps(7, 1, 7), lps(1, 1, 1, 7), lps(7, 2, 3, 7)]) assert.deepEqual(said(lp, SIZE, 1, T), { text: 'done', order: true, wrote: 'done' });
});

test('a near miss is the order, and talk stays as it was written', () => {
  const near = lps(7, 4, 7, 5, 7); // "go stop", with "back" nearly as likely
  near[3 * SIZE + 6] = -2;
  assert.deepEqual(said(near, SIZE, 1, T), { text: 'go back', order: true, wrote: 'go stop' });
  assert.equal(said(near, SIZE, 3.5, T).order, false, 'a long line is talk');
  assert.deepEqual(said(lps(7, 4, 5, 1, 6, 7), SIZE, 1, T), { text: 'go stop done back', order: false, wrote: 'go stop done back' });
  assert.equal(said(lps(7, 7, 7), SIZE, 1, T).text, '', 'silence is nobody’s order');
});

test('each order on the list is one that the lifting page takes; five are taken by the coach himself (buddy-commands.ts)', () => {
  assert.deepEqual(ORDERS.filter((o) => !parseHeard(o)), ["that's it", 'skip this', 'stop', 'help', 'how many']);
});

/** Looks of 32 ms: [how many, loudness, how sure of speech]. */
const cut = (...parts) => { const c = new Cutter(), out = []; for (const [n, loud, sure] of parts) for (let i = 0; i < n; i++) { const l = c.look(loud, sure); if (l) out.push([l.from, l.to, l.loud].map((x) => x / LOOK)); } return out; };
test('a line begins with speech and ends a quarter of a second after it', () => {
  assert.deepEqual(cut([40, 0.002, 0], [20, 0.1, 0.9], [20, 0.002, 0]), [[40 - 6.25, 68, 60]]);
  assert.deepEqual(cut([40, 0.002, 0], [1, 0.1, 0.9], [20, 0.002, 0]), [], 'one look is a click');
  assert.equal(cut([500, 0.05, 0.9]).length, 1, 'a song without an end is cut, and doesn’t pile up');
});
test('over a song that sounds like speech all the time, a louder voice is a line of its own', () => {
  const [one] = cut([70, 0.03, 0.9], [15, 0.2, 0.9], [20, 0.03, 0.9]);
  assert.ok(one[0] >= 60 && one[0] < 70 && one[1] <= 94 && one[2] === 85, `${one}`);
});

test('the chance of a spelling is the sum over every way it can lie in time', () => {
  const lp = Float32Array.from([0.6, 0.4, 0.3, 0.7].map(Math.log)); // two frames; piece 0, blank 1
  assert.ok(Math.abs(Math.exp(chance(lp, 2, [0])) - (0.6 * 0.3 + 0.6 * 0.7 + 0.4 * 0.3)) < 1e-6);
  assert.equal(Math.exp(chance(lp, 2, [0, 0])), 0, 'the same piece twice takes a blank between');
});

test('what the reader is fed: 80 bands, a hundred steps a second, each band evened out', () => {
  const { data, frames } = features(Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 9) * 0.2 * (i > 8000 ? 1 : 0.3)));
  assert.equal(data.length, 80 * frames);
  assert.ok(Math.abs(frames - 100) <= 2);
  for (const b of [0, 40, 79]) assert.ok(Math.abs(data.subarray(b * frames, (b + 1) * frames).reduce((a, x) => a + x, 0) / frames) < 1e-3);
});

const film = { ready: true, man: 'film' };
const GOOD: Seen = { alone: 9, ofAlone: 10, over: 3, ofOver: 4, secs: [0.5, 0.6, 1.9], before: 58, during: 50, worst: 90, first: film, last: film, why: null, fell: null, spoke: true, picked: true, headset: false, wrong: 0 };
const why = (x: Partial<Seen>) => { const v = verdict({ ...GOOD, ...x }); return [v.title, v.rows.filter((r) => !r.ok).map((r) => [r.name, r.ok])]; };
test('the verdict is yes only when all of it was tested and held', () => {
  assert.deepEqual(why({}), ['Yes, your phone can do it', []]);
  assert.match(verdict(GOOD).rows[1].text, /^0\.6 seconds.*slowest took 1\.9/);
  for (const bad of [{ alone: 7 }, { secs: [0.9] }, { secs: [] }, { during: 23 }, { during: 46 }, { worst: 251 }, { over: 2 }, { wrong: 1 }, { fell: 'line 3 of 14' }, { last: { ready: false, man: null } }, { last: { ready: true, man: 'drawn' } }]) assert.equal((why(bad)[1]).length, 1, JSON.stringify(bad));
});
test('a phone that hears him alone but not over its own loudspeaker is told that, and not that it can’t hear him', () => {
  assert.deepEqual(why({ over: 0 }), ['It heard you, but not while the coach talks', [['Over the coach', false]]]);
  assert.equal(why({ alone: 3, over: 0 })[0], 'Your phone can’t hear you well enough yet');
});
test('what wasn’t tested is neither a yes nor a no, and it says why', () => {
  const untested = 'It heard you, but not everything was tested';
  assert.deepEqual(why({ spoke: false, picked: false }), [untested, [['Over the coach', null], ['The coach’s voice', null]]], 'a phone without a voice');
  assert.deepEqual(why({ picked: false }), [untested, [['The coach’s voice', null]]], 'the sound turned down');
  assert.deepEqual(why({ picked: false, headset: true }), ['Yes, your phone can do it', []], 'in a headset it can’t reach the microphone, and that is how he lifts');
  assert.deepEqual(why({ first: { ready: false, man: null }, last: { ready: false, man: null }, during: 0, why: 'no graphics card for 3D' }), [untested, [['Lifter', null]]]);
  assert.match(verdict({ ...GOOD, first: { ready: false, man: null }, last: { ready: false, man: null }, why: 'no graphics card for 3D' }).rows[2].text, /didn’t start here \(no graphics card/);
  assert.match(verdict({ ...GOOD, during: 2, before: 2 }).rows[2].text, /slow before it listened too/);
});

test('sound that waited while a line was read keeps its own moment, so a phone that falls behind shows it', () => {
  const c = new Clock(), ms = 32, at = Array.from({ length: 100 }, (_, n) => c.at(n, 1000 + n * ms + (n >= 50 && n < 70 ? (70 - n) * ms : 0))); // twenty looks came all at once
  assert.ok(Math.abs(at[50] - (1000 + 50 * ms)) < 15, `${at[50] - 1000 - 50 * ms}`);
  assert.ok(Math.abs(c.when(99) - (1000 + 99 * ms)) < 5);
});

test('a file that isn’t the one that was tested never reaches the site', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hear-')), out = join(dir, 'voice');
  mkdirSync(join(dir, 'p'));
  writeFileSync(join(dir, 'p', 'a'), 'the reader');
  execFileSync('tar', ['-cf', join(dir, 'p.tar'), '-C', dir, 'p/a']);
  const pack = readFileSync(join(dir, 'p.tar')), from = [{ url: 'https://example.com/p.tar', sha256: createHash('sha256').update(pack).digest('hex'), take: { 'reader.onnx': 'p/a' } }];
  await bring(out, { from, get: async () => new Response(pack) });
  assert.equal(readFileSync(join(out, 'reader.onnx'), 'utf8'), 'the reader');
  await bring(out, { from: [{ ...from[0], take: undefined, as: 'alone' }], get: async () => new Response(pack) });
  assert.deepEqual(readFileSync(join(out, 'alone')), pack, 'and one that comes by itself');
  await assert.rejects(bring(join(dir, 'other'), { from, get: async () => new Response('something else') }), /not the file that was tested/);
});

test('only a real deploy fetches the files, and nothing of the test is kept on the phone', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('.github/workflows/deploy.yml'), /HEAR_FILES=1 \.github\/workflows\/build-site\.sh "\$SRC" _site /);
  assert.match(read('.github/workflows/build-site.sh'), /if \[ -n "\$\{HEAR_FILES:-\}" \]/);
  assert.match(read('sw.ts'), /includes\('\/voice\/'\)[^\n]*\) return;/);
  assert.doesNotMatch(read('src/hear-page.ts'), /indexedDB|caches\.|sendBeacon|method: 'POST'/);
  assert.deepEqual([...read('src/hear-page.ts').matchAll(/localStorage\.\w+\('([^']+)'/g)].map((m) => m[1]), ['hear-at', 'hear-at', 'hear-at'], 'only where the test is, so that a page the phone closed can say so');
});
