/** The hearing test (hear.html, ADR 0119): from the reader's numbers to a command, and what the lifter is told. How often it hears right: research/whose-voice, on recordings of other people. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CUTS, MOMENTS, chance, command, features, pieces, spellings, verdict } from '../src/hear.ts';
import { bring } from '../tools/hear/fetch.mts';

const OF = pieces(['<unk> 0', '▁done 1', '▁d 2', 'one 3', '▁go 4', '▁stop 5', '▁back 6', '<blk> 7'].join('\n')), SIZE = 8;
/** What the reader would say for these pieces, one a frame, sure of itself. */
const said = (...ids) => Float32Array.from(ids.flatMap((k) => Array.from({ length: SIZE }, (_, i) => (i === k ? -0.01 : -9))));

test('a word is found however the reader spells it, held long or cut short', () => {
  assert.deepEqual(spellings('done', OF), [[1], [2, 3]]);
  for (const lp of [said(7, 1, 7), said(1, 1, 1, 7), said(7, 2, 3, 7)]) assert.equal(command(lp, SIZE, 'set', OF).command, 'done');
});

test('the chance of a spelling is the sum over every way it can lie in time', () => {
  const lp = Float32Array.from([0.6, 0.4, 0.3, 0.7].map(Math.log)); // two frames; piece 0, blank 1
  assert.ok(Math.abs(Math.exp(chance(lp, 2, [0])) - (0.6 * 0.3 + 0.6 * 0.7 + 0.4 * 0.3)) < 1e-6);
  assert.equal(Math.exp(chance(lp, 2, [0, 0])), 0, 'the same piece twice takes a blank between');
});

test('silence, and a word that makes no sense at that moment, are nobody’s command', () => {
  assert.equal(command(said(7, 7, 7), SIZE, 'rest', OF).command, null);
  assert.equal(command(said(7, 4, 7), SIZE, 'set', OF).command, null, '"go" does nothing in a set');
  assert.equal(command(said(7, 4, 7), SIZE, 'rest', OF).command, 'go');
  for (const m of Object.keys(MOMENTS)) assert.ok(MOMENTS[m].includes('pause') && CUTS[m] < 0);
});

test('what the reader is fed: 80 bands, a hundred steps a second, each band evened out', () => {
  const { data, frames } = features(Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 9) * 0.2 * (i > 8000 ? 1 : 0.3)));
  assert.equal(data.length, 80 * frames);
  assert.ok(Math.abs(frames - 100) <= 2);
  for (const b of [0, 40, 79]) assert.ok(Math.abs(data.subarray(b * frames, (b + 1) * frames).reduce((a, x) => a + x, 0) / frames) < 1e-3);
});

test('the verdict: one line for each thing that decides it, and yes only when all four hold', () => {
  const good = { music: 'own' as const, words: 10, of: 12, song: 1, songLoud: -40, ms: 700 };
  assert.equal(verdict(good).title, 'Yes, in this room, with this headset');
  for (const bad of [{ music: null }, { words: 9 }, { song: 2 }, { ms: 701 }]) {
    const v = verdict({ ...good, ...bad });
    assert.equal(v.ok, false);
    assert.equal(v.rows.filter((r) => !r.ok).length, 1);
  }
  assert.match(verdict({ ...good, music: null, song: 0 }).rows[0].text, /sounded worse/, 'worse isn’t stopped');
  assert.equal(verdict({ ...good, music: null, song: 0 }).rows[2].ok, true, 'and the song alone still counts');
  assert.match(verdict({ ...good, song: 0, songLoud: -75 }).rows[2].text, /didn’t reach the microphone/, 'nor does one the phone never heard');
  assert.match(verdict({ ...good, song: 0 }).rows[2].text, /reached the microphone, and was never/);
  assert.match(verdict({ ...good, music: 'headset' }).rows[0].text, /headset’s microphone/);
});

test('a file that isn’t the one that was tested never reaches the site', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hear-')), out = join(dir, 'voice');
  mkdirSync(join(dir, 'p'));
  writeFileSync(join(dir, 'p', 'a'), 'the reader');
  execFileSync('tar', ['-cf', join(dir, 'p.tar'), '-C', dir, 'p/a']);
  const pack = readFileSync(join(dir, 'p.tar')), from = [{ url: 'https://example.com/p.tar', sha256: createHash('sha256').update(pack).digest('hex'), take: { 'reader.onnx': 'p/a' } }];
  await bring(out, { from, get: async () => new Response(pack) });
  assert.equal(readFileSync(join(out, 'reader.onnx'), 'utf8'), 'the reader');
  await assert.rejects(bring(join(dir, 'other'), { from, get: async () => new Response('something else') }), /not the file that was tested/);
});

test('only a real deploy fetches the files, and nothing of the test is kept on the phone', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('.github/workflows/deploy.yml'), /HEAR_FILES=1 \.github\/workflows\/build-site\.sh "\$SRC" _site /);
  assert.match(read('.github/workflows/build-site.sh'), /if \[ -n "\$\{HEAR_FILES:-\}" \]/);
  assert.match(read('sw.ts'), /includes\('\/voice\/'\)[^\n]*\) return;/);
  assert.doesNotMatch(read('src/hear-page.ts'), /localStorage|indexedDB|caches\.|sendBeacon|method: 'POST'/);
});
