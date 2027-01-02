// Deploy shots (tools/deploy-shots): which changes get which artifacts, which
// before/after pairs are kept, the voice and numbers diffs, the note, the
// range and the published index. No Chrome or git: the pure parts only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, themesFor, visible, MIN_STRONG, keepPairs, whereChanged, pairFiles, voiceDiff, numbersDiff, noteText, pickBefore, updateIndex, SCREENS } from '../tools/deploy-shots/plan.mts';
import { decodePng, comparePng } from '../tools/deploy-shots/png.mts';
import { RIDES } from '../tools/deploy-shots/voice.mts';
import { madeUp } from '../tools/types/made-up.mts';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, body) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  const tb = Buffer.concat([Buffer.from(type, 'latin1'), body]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(tb));
  return Buffer.concat([len, tb, c]);
};
/** A PNG from RGBA pixels (fn(x, y) -> [r, g, b, a]), each row with filter y % 5 so every filter is decoded. */
function png(w, h, fn, { rgb = false }: { rgb?: boolean } = {}) {
  const bpp = rgb ? 3 : 4;
  const rows = [];
  let prev = Buffer.alloc(w * bpp);
  for (let y = 0; y < h; y++) {
    const cur = Buffer.alloc(w * bpp);
    for (let x = 0; x < w; x++) fn(x, y).slice(0, bpp).forEach((v, i) => (cur[x * bpp + i] = v));
    const f = y % 5;
    const out = Buffer.alloc(w * bpp + 1);
    out[0] = f;
    for (let i = 0; i < w * bpp; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      const p = a + b - c;
      const pr = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const pred = [0, a, b, (a + b) >> 1, pr][f];
      out[i + 1] = (cur[i] - pred) & 255;
    }
    rows.push(out);
    prev = cur;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = rgb ? 2 : 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
const base = (x, y) => [(x * 37 + y * 11) & 255, (x * 5 + y * 53) & 255, (x ^ y) & 255, 255];

test('classify: screens, voice and numbers by path; docs and tests are none of them', () => {
  assert.deepEqual(classify(['docs/x.md', 'test/a.test.js', 'tools/ux-eval/x.mjs', 'metrics/ci.jsonl']), { visual: false, voice: false, numbers: false, other: ['docs/x.md', 'test/a.test.js', 'tools/ux-eval/x.mjs', 'metrics/ci.jsonl'] });
  assert.equal(classify(['styles.css']).visual, true);
  assert.equal(classify(['ride.html']).visual, true);
  assert.equal(classify(['strength.html']).visual, true);
  assert.equal(classify(['src/strength/render.ts']).visual, true);
  assert.equal(classify(['tools/deploy-shots/x.css']).visual, false, 'only top-level sheets are the app');
  const coach = classify(['src/coach.ts']);
  assert.equal(coach.voice, true);
  assert.equal(coach.visual, true, 'the coach also draws the zone on screen');
  for (const f of ['director', 'cue', 'voice', 'workout', 'plan', 'difficulty', 'bookends']) assert.equal(classify([`src/${f}.js`]).voice, true, f);
  assert.equal(classify(['src/icu-ui.ts']).voice, false);
  assert.equal(classify(['src/summary.ts']).numbers, true);
  assert.equal(classify(['src/coach.test.js'.replace('src', 'test')]).visual, false);
});

test('themes: day always, night only when night styling is touched', () => {
  assert.deepEqual(themesFor(['styles.css'], '+.card { padding: 4px }'), ['day']);
  assert.deepEqual(themesFor(['styles.css'], '+:root[data-theme="night"] .card {}'), ['day', 'night']);
  assert.deepEqual(themesFor(['theme.css']), ['day', 'night']);
  assert.deepEqual(themesFor(['src/theme.ts']), ['day', 'night']);
  assert.deepEqual(themesFor(['src/app.ts']), ['day']);
});

test('PNG decode: RGB and RGBA, every row filter', () => {
  for (const rgb of [false, true]) {
    const img = decodePng(png(7, 6, base, { rgb }));
    assert.equal(img.width, 7);
    assert.equal(img.height, 6);
    for (const [x, y] of [[0, 0], [6, 5], [3, 4], [5, 2]]) assert.deepEqual([...img.data.subarray((y * 7 + x) * 4, (y * 7 + x) * 4 + 4)], base(x, y), `${rgb ? 'rgb' : 'rgba'} ${x},${y}`);
  }
  assert.throws(() => decodePng(Buffer.from('nope')), /not a PNG/);
});

test('compare: same pixels are the same; a visible pixel is found with its box; faint ones are counted apart', () => {
  const a = png(20, 30, base);
  assert.equal(comparePng(a, png(20, 30, base)).same, true);
  const b = png(20, 30, (x, y) => (x === 4 && y === 25 ? [0, 0, 0, 255] : base(x, y)));
  const d = comparePng(a, b);
  assert.equal(d.same, false);
  assert.equal(d.changed, 1);
  assert.equal(d.strong, 1);
  assert.deepEqual(d.box, { x0: 4, y0: 25, x1: 4, y1: 25 });
  assert.equal(whereChanged(d), 'bottom, 0.2% of pixels');
  const faint = comparePng(a, png(20, 30, (x, y) => (y === 3 ? base(x, y).map((v, i) => (i < 3 ? v ^ 8 : v)) : base(x, y))));
  assert.equal(faint.changed, 20, 'a hairline one shade off');
  assert.equal(faint.strong, 0);
  assert.deepEqual(faint.box, { x0: 0, y0: 3, x1: 19, y1: 3 }, 'with no visible change, the box is around any change');
  const taller = comparePng(a, png(20, 33, base));
  assert.equal(taller.sizeChanged, true);
  assert.equal(taller.same, false);
  assert.equal(taller.dh, 3);
  assert.equal(taller.changed, 0, 'compared over the area both cover');
});

test('compare: a text edge moved by a fraction of a pixel is not a visible change; a new mark is', () => {
  const edge = (at) => (x) => { const cov = Math.max(0, Math.min(1, x + 1 - at)); const v = Math.round(255 - 255 * cov); return [v, v, v, 255]; };
  const a = png(20, 4, (x) => edge(10)(x));
  const shifted = comparePng(a, png(20, 4, (x) => edge(10.6)(x)));
  assert.ok(shifted.changed > 0, 'the edge pixels did change');
  assert.equal(shifted.strong, 0, 'but only by a sub-pixel shift');
  const dot = comparePng(a, png(20, 4, (x, y) => (x === 3 && y === 2 ? [0, 0, 0, 255] : edge(10)(x))));
  assert.equal(dot.strong, 1);
});

test('visible: enough visibly changed pixels or a real size change; render noise is not a change', () => {
  // measured on two renders of the same screens (Dec 19): changed 2-7k pixels, only 0-12 of them visibly
  for (const noise of [{ changed: 2732, strong: 12, dh: 0 }, { changed: 2992, strong: 2, dh: 0 }, { changed: 2492, strong: 3, dh: 0 }, { changed: 400, strong: 0, dh: 1, sizeChanged: true }]) assert.equal(visible(noise), false, JSON.stringify(noise));
  assert.equal(visible({ changed: 109068, strong: 43294, dh: 0 }), true, 'the heart-rate zone bar taken off Focus');
  assert.equal(visible({ strong: MIN_STRONG, dh: 0 }), true);
  assert.equal(visible({ strong: MIN_STRONG - 1, dh: 0 }), false);
  assert.equal(visible({ strong: 0, dh: 40, sizeChanged: true }), true, 'a summary that grew a line');
  assert.equal(visible({ strong: 0, dh: 0, sizeChanged: true }), true, 'a different width');
  assert.equal(visible(null), false);
  assert.match(whereChanged({ box: { y0: 0, y1: 10 }, height: 100, changed: 5, strong: 5, total: 100, dh: 40 }), /taller by 20 px/);
});

test('pairs: keep only screens whose pixels differ; a screen on one side only is new or gone', () => {
  const same = { same: true, changed: 0, strong: 0, dh: 0 };
  const noise = { same: false, changed: 2732, strong: 12, dh: 0 };
  const diff = { same: false, changed: 1000, strong: 900, total: 10000, box: { y0: 0, y1: 1 }, height: 10, dh: 0 };
  const kept = keepPairs([
    { screen: 'start', theme: 'day', before: 'b', after: 'a', diff: same },
    { screen: 'focus', theme: 'day', before: 'b', after: 'a', diff: noise },
    { screen: 'summary', theme: 'day', before: 'b', after: 'a', diff },
    { screen: 'strength', theme: 'day', before: null, after: 'a', diff: null },
    { screen: 'settings', theme: 'day', before: 'b', after: null, diff: null },
    { screen: 'rest', theme: 'day', before: null, after: null, diff: null },
  ]);
  assert.deepEqual(kept.map((k) => `${k.screen}:${k.status}`), ['summary:changed', 'strength:new', 'settings:gone']);
  assert.deepEqual(pairFiles({ screen: 'focus', theme: 'night' }), { before: 'before-focus-night.png', after: 'after-focus-night.png' });
  assert.deepEqual(SCREENS, ['start', 'start-strap', 'focus', 'rest', 'stopped', 'summary', 'settings', 'strength', 'demo-warmup', 'demo-effort', 'demo-end', 'workout', 'lab', 'lab-list', 'lab-choice', 'group', 'focus-hr', 'free', 'reopened', 'track', 'dial',
    'lift-today', 'lift-body', 'lift-ready', 'lift-set', 'lift-rest', 'lift-remark', 'lift-next', 'lift-bar', 'lift-last', 'lift-done', 'lift-watch', 'lift-taps', 'lift-taps-rest', 'apps', 'dinner-start', 'dinner-play', 'dinner-match', 'dinner-out']);
});

test('the coach’s words for a release are read off a checkout, by the files as they are on the disk', () => {
  const root = mkdtempSync(join(tmpdir(), 'voice-')), repo = fileURLToPath(new URL('..', import.meta.url));
  symlinkSync(join(repo, 'src'), join(root, 'src')); cpSync(join(repo, 'package.json'), join(root, 'package.json'));
  const r = spawnSync(process.execPath, [join(repo, 'tools/deploy-shots/voice.mts'), '--root', root, '--rides', 'vo2/power/steady'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); const { harness, rides } = JSON.parse(r.stdout);
  assert.equal(harness, 'current'); assert.ok(rides[0].lines.length > 10);
});

test('voice diff: only differing spoken lines, same second side by side, with ride time', () => {
  const before = [{ ride: 'vo2/power/steady', lines: [{ t: 5000, text: 'Go.' }, { t: 65000, text: 'Ease 6 beats.' }] }, { ride: 'steady/power/eager', lines: [{ t: 1000, text: 'Hi.' }] }];
  const after = [{ ride: 'vo2/power/steady', lines: [{ t: 5000, text: 'Go.' }, { t: 65000, text: 'Ease under 110 watts.' }, { t: 70000, text: 'Back in your band.' }] }, { ride: 'steady/power/eager', lines: [{ t: 1000, text: 'Hi.' }] }];
  const d = voiceDiff(before, after);
  assert.equal(d.changed, 3);
  assert.equal(d.rides, 1);
  assert.match(d.md, /\| 1:05 \| Ease 6 beats\. \| Ease under 110 watts\. \|/);
  assert.match(d.md, /\| 1:10 \| {2}\| Back in your band\. \|/);
  assert.doesNotMatch(d.md, /Go\.|Hi\.|steady\/power\/eager/);
  assert.match(d.md, /Audio clips are not made yet/);
  assert.equal(voiceDiff(before, before).changed, 0);
  assert.match(voiceDiff(before, before).md, /No spoken line changed/);
  const many = [{ ride: 'r', lines: Array.from({ length: 40 }, (_, i) => ({ t: i * 1000, text: `L${i}` })) }];
  assert.match(voiceDiff([{ ride: 'r', lines: [] }], many, { maxRows: 30 }).md, /and 10 more rows/);
  assert.ok(RIDES.some((r) => r.endsWith('/hr/steady')), 'heart-rate coaching is ridden too');
});

test('numbers diff: two columns, only what changed', () => {
  assert.deepEqual(numbersDiff({ 'avg watts': '180' }, { 'avg watts': '180' }), { changed: 0, md: '' });
  const d = numbersDiff({ 'avg watts': '180', 'moving time': '15:00' }, { 'avg watts': '182', 'moving time': '15:00', drift: '3%' });
  assert.equal(d.changed, 2);
  assert.match(d.md, /\| avg watts \| 180 \| 182 \|/);
  assert.match(d.md, /\| drift \| — \| 3% \|/);
  assert.doesNotMatch(d.md, /moving time/);
});

test('note: one line saying what changed and where to look, or that there is nothing to rate', () => {
  const kinds = { visual: true, voice: false, numbers: false };
  const n = noteText({ before: 'aaaaaaa1111', after: 'bbbbbbb2222', subjects: ['Put readiness on the start screen'], kinds, pairs: [{ screen: 'start', theme: 'day', status: 'changed', diff: { box: { y0: 100, y1: 400 }, height: 1688, changed: 9000, strong: 5000, total: 1316640, dh: 0 } }, { screen: 'strength', theme: 'day', status: 'new' }] });
  const lines = n.split('\n');
  assert.equal(lines[0], '# Deploy bbbbbbb');
  assert.equal(lines[2], 'Put readiness on the start screen. Look at screens: start, strength (new).');
  assert.match(n, /Range: aaaaaaa\.\.bbbbbbb \(1 commit\)/);
  assert.match(n, /- start \(day\): top, 0\.4% of pixels/);
  const docs = noteText({ before: 'a', after: 'b', subjects: ['Document deploy shots', 'Add a test'], kinds: { visual: false, voice: false, numbers: false } });
  assert.match(docs, /Nothing to rate: docs\/test\/tooling only\./);
  const quiet = noteText({ before: 'a', after: 'b', subjects: ['Refactor app.js'], kinds, pairs: [] });
  assert.match(quiet, /Nothing to rate: no screen or spoken line differs\./);
  const voice = noteText({ before: 'a', after: 'b', subjects: ['x'], kinds: { visual: false, voice: true, numbers: false }, voice: { changed: 4, rides: 2 } });
  assert.match(voice, /voice: 4 spoken lines differ in 2 rides \(voice-diff\.md\)/);
  assert.match(voice, /Audio clips are out of scope/);
  const long = noteText({ before: 'a', after: 'b', subjects: ['1', '2', '3', '4', '5'], kinds, pairs: [] });
  assert.match(long, /^1; 2; 3; \+2 more\./m);
});

test('range: compare with what the previous push deploy shipped, else the parent', () => {
  const runs = [{ id: 30, head_sha: 'c' }, { id: 20, head_sha: 'c' }, { id: 10, head_sha: 'a' }];
  assert.equal(pickBefore(madeUp(runs), { runId: 30, after: 'c', parent: 'b' }), 'a', 'skips an older run of the same commit');
  assert.equal(pickBefore(madeUp(runs), { runId: 99, after: 'c', parent: 'b' }), 'b', 'unknown run: the parent');
  assert.equal(pickBefore([], { runId: null, after: 'c', parent: 'b' }), 'b');
});

test('index: newest first, one entry per deploy, keep the last 20 and name the rest to drop', () => {
  let index = [];
  for (let i = 0; i < 22; i++) index = updateIndex(index, { sha: `s${i}`, at: `t${i}` }).index;
  assert.equal(index.length, 20);
  assert.equal(index[0].sha, 's21');
  const r = updateIndex(index, { sha: 'new', at: 'x' });
  assert.deepEqual(r.drop, ['s2']);
  const again = updateIndex(madeUp(r.index), { sha: 's21', at: 'y' });
  assert.equal(again.index[0].at, 'y');
  assert.equal(again.index.filter((e) => e.sha === 's21').length, 1);
});

test('server: an old checkout gets the tools\' own copy of an app file the tools import, and nothing else (P-225)', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileFor, toolSrcDeps } = await import('../tools/deploy-shots/shots.mts');
  const dir = mkdtempSync(join(tmpdir(), 'ds-serve-'));
  const put = (rel, text = '') => {
    mkdirSync(join(dir, rel, '..'), { recursive: true });
    writeFileSync(join(dir, rel), text);
  };
  try {
    put('tools/tools/replay/riders.mts', "import { heartAt } from '../../src/heart-model.ts';\n");
    put('tools/src/heart-model.ts', "export { zone } from './zones.ts';\n");
    put('tools/src/zones.ts');
    put('tools/src/app.ts', 'new');
    put('tools/src/new-page.ts');
    put('old/index.html');
    put('old/src/app.ts', 'old');
    const toolsRoot = join(dir, 'tools');
    const old = join(dir, 'old');
    assert.deepEqual([...toolSrcDeps(toolsRoot)].sort(), ['/src/heart-model.ts', '/src/zones.ts'], 'followed through the riders, transitively');
    const at = (rel) => fileFor(old, rel, { toolsRoot });
    assert.equal(at('/src/heart-model.js'), join(toolsRoot, 'src/heart-model.ts'), 'missing from the old checkout: the tools\' copy');
    assert.equal(at('/src/zones.js'), join(toolsRoot, 'src/zones.ts'));
    assert.equal(at('/src/app.js'), join(old, 'src/app.ts'), 'the old app\'s own files never change');
    assert.equal(at('/src/new-page.js'), null, 'a new app file the tools don\'t import stays missing');
    assert.equal(at('/'), join(old, 'index.html'));
    assert.equal(at('/ride.html'), join(old, 'index.html'), 'before ADR 0057 the ride page was the bare address');
    assert.equal(at('/tools/replay/riders.mjs'), join(toolsRoot, 'tools/replay/riders.mts'));
    put('old/src/heart-model.ts', 'old heart');
    assert.equal(at('/src/heart-model.js'), join(old, 'src/heart-model.ts'), 'the checkout\'s own copy wins when it has one');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.ok(toolSrcDeps().has('/src/heart-model.ts'), 'this repo: the riders import the heart model');
});
