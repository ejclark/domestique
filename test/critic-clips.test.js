import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, lineRules, motionRules, pictureRules, screenRules, switches, weekRule } from '../tools/critic/rules.mjs';
import { codeHash, colors, empty, unlike } from '../tools/critic/frames.mjs';
import { BODY, LAYERS, PLAN_WAYS, VERSION, WAYS, clipPrompt, layerOf } from '../tools/critic/clips.mjs';
import { mayShow, neverShow, olderPasses, readClip } from '../tools/critic/clip.mjs';

const flat = (r, g, b) => Uint8Array.from({ length: 160 * 90 * 3 }, (_, i) => [r, g, b][i % 3]);
const page = (over = {}) => ({ buttons: [], drawings: [0.4], beside: 0.05, words: 4, small: [[40, 'Rep 3']], cut: [], ...over });
const button = (text, over = {}) => ({ text, lines: 1, w: 200, h: 60, top: 900, ...over });
const names = (list) => list.map((b) => b.rule);

test('a light ground and a red screen break settled rules, a dark one keeps them', () => {
  assert.deepEqual(names(pictureRules(flat(12, 16, 40), colors)), []);
  assert.deepEqual(names(pictureRules(flat(240, 240, 240), colors)), ['dark ground', 'dark ground']);
  assert.ok(names(pictureRules(flat(200, 30, 30), colors)).includes('red is pain'));
});

test('a color that switches on is told from one that grows with the work', () => {
  const row = (f) => Array.from({ length: 300 }, (_, i) => ({ part: 0.05, bright: f(i % 100) }));
  assert.equal(switches(row((i) => 0.35 + 0.4 * Math.sin((i / 100) * Math.PI)), 30), null);
  const got = switches(row((i) => (i < 60 ? 0.35 : 0.75)), 30);
  assert.equal(got.times, 3);
  assert.deepEqual([got.lo, got.hi], [35, 75]);
  assert.equal(switches(row(() => 0.5), 30), null);
});

test('a clip that cuts, jumps back at its end or stands still is named', () => {
  const m = { fps: 30, cuts: [3.6], seam: 9, table: {}, step: [0, 1] };
  assert.deepEqual(names(motionRules(m, 'rest')), ['no jumps', 'no jumps']);
  assert.deepEqual(names(motionRules({ ...m, cuts: [], seam: 0, step: [0, 0] }, 'set')), ['it moves']);
});

test('a set screen: no buttons, next to no words, the lifter the biggest thing', () => {
  assert.deepEqual(screenRules(page(), 'set'), []);
  assert.deepEqual(names(screenRules(page({ buttons: [button('Count off')] }), 'set')), ['few buttons']);
  assert.deepEqual(names(screenRules(page({ drawings: [0.12], beside: 0.17 }), 'set')), ['the lifter is the biggest thing']);
  assert.deepEqual(names(screenRules(page({ words: LIMITS.words.set + 1 }), 'set')), ['next to no words']);
  assert.deepEqual(names(screenRules(page({ small: [[12, 'lb']] }), 'set')), ['readable from 3 m']);
  assert.deepEqual(names(screenRules(page({ buttons: [button('More rest', { lines: 2 }), button('Skip rest')] }), 'page')), ['buttons of a row are alike']);
});

test('he never sees the same file again, nor the same topic twice running', () => {
  const shown = [{ sha: 'a', topic: 'bench' }, { sha: 'b', topic: 'squat' }];
  assert.deepEqual(lineRules(shown, { sha: 'c', topic: 'bench' }), []);
  assert.deepEqual(names(lineRules(shown, { sha: 'a', topic: 'squat' })), ['one look each', 'never the same topic twice running']);
});

test('the door: no judge, no show; an open stop, no show; an answer opens it', () => {
  const judged = { sha: 's', findings: [], version: VERSION, stops: [{ n: 1, what: 'no hand on the weight' }] };
  assert.match(mayShow('s', [])[0], /no judge/);
  assert.deepEqual(mayShow('s', [judged]), ['1. no hand on the weight']);
  assert.deepEqual(mayShow('s', [judged, { sha: 's', n: 1, answer: 'the hand is shown big before the set' }]), []);
});

test('when the questions grow, what passed before is listed, what failed is not', () => {
  const old = (sha, stops) => ({ sha, file: sha, findings: [], version: VERSION - 1, stops });
  assert.deepEqual(olderPasses([old('a', []), old('b', [{ n: 1, what: 'x' }]), { ...old('c', []), version: VERSION }]).map((r) => r.sha), ['a']);
});

test('a helper who did not look is sent back; one who did is read, worst and topmost layer first', () => {
  const job = { codes: { 'big-1.png': codeHash('big-1.png', 'ABCD') }, control: 'sheet-2.png' };
  const good = { codes: { 'big-1': 'abcd' }, spoilt: 'sheet-2', body: { nose: 'missing', feet: 'ok', wrists: 'thin; ok' }, findings: [{ way: 'LIFE', what: 'floats', hurts: 'slows' }, { way: 'COPY', what: 'where to sit', hurts: 'slows' }, { way: 'PATH', what: 'drifts', hurts: 'stops' }], first: ['no face'], knew: [] };
  const a = readClip(JSON.stringify(good), job);
  assert.equal(a.ok, true);
  assert.deepEqual(a.findings.map((f) => f.what), ['drifts', 'where to sit', 'floats']);
  assert.deepEqual(a.body, ['nose: missing']);
  assert.equal(readClip(JSON.stringify({ ...good, codes: { 'big-1': 'WXYZ' } }), job).ok, false);
  assert.equal(readClip(JSON.stringify({ ...good, spoilt: 'sheet-1' }), job).ok, false);
  assert.equal(readClip('{', job).ok, false);
});

test('every question has a layer, and the prompt carries the real numbers but not our spoilt sheet', () => {
  for (const [way, , layer] of [...WAYS, ...PLAN_WAYS]) { assert.ok(LAYERS.includes(layer), way); assert.equal(typeof layerOf(way), 'string'); }
  const t = clipPrompt({ dir: '/x', ask: 'Could you copy this?', pictures: [{ name: 'sheet-1.png', what: 'six frames' }], out: '/x/a.json', real: 'the bar moves 13 cm' });
  assert.match(t, /the bar moves 13 cm/);
  for (const part of BODY) assert.ok(t.includes(part));
  assert.doesNotMatch(clipPrompt({ dir: '/x', ask: 'q', pictures: [], out: 'o', plan: true, numbers: false }), /First the body/);
});

test('frames as unlike as can be are picked in time order, and an empty corner is left out', () => {
  assert.deepEqual(unlike([flat(0, 0, 0), flat(0, 0, 1), flat(255, 255, 255), flat(0, 0, 0)], 2), [0, 2]);
  assert.equal(empty(flat(9, 9, 9), 0, 0), true);
});

test('the setup question holds our words and drawing against the maker, for every lift', async () => {
  const { setups, setupPrompt } = await import('../tools/critic/setup.mjs');
  const list = await setups(new URL('../src/strength/moves', import.meta.url).pathname);
  assert.ok(list.length > 30);
  const curl = list.find((l) => l.id === 'leg-curl');
  assert.match(curl.words, /pad/i);
  assert.ok(curl.bench);
  assert.deepEqual(curl.drawn, ['incline 15', 'seat -15'], 'the slope it is drawn on');
  const text = setupPrompt(list, 'The maker says: decline 15 degrees.', '/tmp/x.json');
  assert.match(text, /decline 15 degrees/);
  assert.match(text, /- leg-curl: "Back pad/);
});

test('the working muscle shows from the first half second, and grows with the load', () => {
  const clip = (bright, hue = 'purple') => ({ cuts: [], seam: 0, step: [1], fps: 10, table: { [hue]: bright.map((b) => ({ part: 0.005, bright: b })) } });
  const wave = (lo, hi) => Array.from({ length: 80 }, (_, i) => lo + ((hi - lo) * (1 - Math.cos((i / 40) * 2 * Math.PI))) / 2);
  const rules = (m) => motionRules(m, 'lesson').map((r) => r.rule);
  assert.deepEqual(rules(clip(wave(0.5, 0.8))), []);
  assert.deepEqual(rules(clip(wave(0.34, 0.8), 'green')), ['green means good form', 'the muscle shows from the start']);
  assert.deepEqual(rules(clip(wave(0.6, 0.62))), ['color follows the load']);
});

test('effort: where a rep is fastest and what stood still come from plain code, and two versions are asked blind', async () => {
  const { pace, moved, effortPrompt } = await import('../tools/critic/effort.mjs');
  const v = pace([...Array(20).fill(4), ...Array(20).fill(1)]);
  assert.equal(v.length, 20);
  assert.equal(v[0], 100);
  assert.equal(v[19], 25);
  assert.deepEqual([...moved([Uint8Array.from([10, 10]), Uint8Array.from([10, 40])], 2)], [0, 90]);
  const text = effortPrompt({ names: ['A', 'B'], paces: [v, v], long: 4, about: '', dir: '/x', out: '/x/a.json' });
  assert.match(text, /not told which is newer/);
  assert.match(text, /"better"/);
});

test('joints: a back that never bends in a squat and hips out of place are caught by plain code, a measured person passes', async () => {
  const { against, jointsPrompt } = await import('../tools/critic/joints.mjs');
  const person = { leans: [[0, 0, 0], [6, 14, 22], [10, 27, 38]], hips: [[0.087, 0, 0], [-0.087, 0, 0]], front: 0.068, fold: 85, stands: true };
  assert.deepEqual(against(person), []);
  const said = (o) => against({ ...person, ...o }).join(' ');
  assert.match(said({ leans: [[2, 1, 0], [28, 27, 26]] }), /one block: the low back bends 0 degrees.*above the waist bends 0/);
  assert.equal(said({ leans: [[2, 1, 0], [28, 27, 26]], fold: 20 }), '', 'the numbers are about squats, so a curl is not held to them');
  assert.match(said({ hips: [[0.106, 0, 0], [-0.106, 0, 0]] }), /106 mm out.*too far out/);
  assert.match(said({ front: 0.117 }), /49 mm too far back/);
  assert.match(jointsPrompt({ id: 'goblet-squat', dir: '/x', out: '/x/a.json' }), /goblet squat[\s\S]*"knew"/);
});

test('muscles: the arm the owner objected to is caught by plain code, the body as it is now passes', async () => {
  const { FAR, far, misplaced, throwHolds } = await import('../tools/critic/muscles.mjs');
  const [{ readBody }, chart] = await Promise.all([import('../tools/lifter3d/body.mjs'), import('../src/lifter3d/muscles.js')]);
  const body = await readBody(), shares = (rows) => Object.fromEntries(rows.map((r) => [r.muscle, Math.round(r.wrong)]));
  assert.deepEqual(far(misplaced(body, chart)), []);
  // The front of the arm as it was drawn when he said the red sits on the triceps side (1844c3b): a centimeter or two too far out, and no picture from his side yet.
  const asHeSawIt = {
    'biceps-short': [[0.224, 1.322], [0.25, 1.336], [0.286, 1.301], [0.327, 1.25], [0.36, 1.207], [0.346, 1.193], [0.312, 1.213], [0.275, 1.245], [0.245, 1.279], [0.226, 1.303]],
    'biceps-long': [[0.25, 1.337], [0.283, 1.339], [0.314, 1.314], [0.343, 1.277], [0.366, 1.239], [0.377, 1.215], [0.36, 1.206], [0.327, 1.25], [0.286, 1.302]],
    brachialis: [[0.318, 1.311], [0.347, 1.315], [0.368, 1.286], [0.403, 1.247], [0.398, 1.222], [0.379, 1.215], [0.367, 1.24], [0.345, 1.277]],
  };
  const PARTS = { ...chart.PARTS, ...Object.fromEntries(Object.entries(asHeSawIt).map(([n, edge]) => [n, { front: [{ edge }] }])) };
  PARTS.brachialis.back = [{ edge: [[0.33, 1.31], [0.345, 1.3], [0.364, 1.27], [0.395, 1.238], [0.376, 1.232], [0.355, 1.255], [0.336, 1.288]] }];
  const old = misplaced(body, { ...chart, PARTS }, { fromOutside: false });
  assert.ok(shares(old).biceps > 2 * FAR, `biceps ${shares(old).biceps}%`);
  assert.match(far(old).join(), /biceps: \d+% of its color lies on the wrong side/);
  assert.ok(far(misplaced(body, chart, { fromOutside: false })).length, 'without the picture from his side the thighs smear round too');
  const shader = readFileSync(new URL('../src/lifter3d/lifter.js', import.meta.url), 'utf8');
  assert.ok(throwHolds(shader), 'the skin throws its color on in another way: bring lit() and THROW in tools/critic/muscles.mjs up to it');
  for (const [was, is] of [['0.55 * max', '0.6 * max'], ['return vec3(much, (vRest.z +', 'return vec3(much, (-vRest.z +'], ['vec2(0.25 + 0.75 * s.b, 1.0) * k.x', 'vec2(0.25 + 0.75 * s.b, 1.0) * k.y'], ['c.w) * c.z), o.x); }', 'c.w) * c.z), 0.0); }']]) {
    assert.ok(shader.includes(was), was);
    assert.equal(throwHolds(shader.replace(was, is)), false, `${is}: noticed`);
  }
});

test('muscles: the reader is told what is lit and nothing the owner said, and its answer is told but is no stop', async () => {
  const { MUSCLES_VERSION, litBy, musclesPrompt, readMuscles } = await import('../tools/critic/muscles.mjs');
  assert.equal(await litBy(['curl', 'no-such-lift']), 'biceps');
  assert.equal(await litBy([]), '');
  const text = musclesPrompt({ dir: '/x', lit: 'biceps', out: '/x/m.json', pictures: [{ name: 'big-1.png', what: 'the whole picture' }] });
  assert.match(text, /big-1\.png: the whole picture/);
  assert.match(text, /PLACE[\s\S]*OUTLINE[\s\S]*FIBERS/);
  assert.doesNotMatch(text, /triceps side|too low/);
  assert.equal(readMuscles('{}'), null);
  assert.deepEqual(readMuscles('{"muscles": [{"says": "too high", "where": "left arm"}]}'), { version: MUSCLES_VERSION, said: ['too high (left arm)'], knew: [] });
  for (const bad of ['done', 'null', '[]', '{"muscles": "none"}']) assert.equal(readMuscles(bad).broken, true, `${bad}: said to be unreadable, never thrown`);
});

test('what the owner settled about words, days and steps is plain code, and a clean page passes', () => {
  const rule = (o, role = 'start') => names(screenRules(page({ says: 'Upper body. Start', ...o }), role));
  assert.deepEqual(rule({ week: ['today', 'sat', 'sun', 'mon', 'tue'], today: 5, steps: [['Sit tall', 'Elbows in', 'Press up']] }), []);
  assert.deepEqual(rule({ week: ['mon', 'tue', 'wed', 'thu', 'fri'], today: 5 }), ['the week rolls, today first']);
  assert.equal(weekRule(['fri', 'sat', 'sun', 'mon', 'tue'], 5), null);
  assert.match(weekRule(['fri', 'sun', 'sat', 'mon', 'tue'], 5), /out of order/);
  assert.deepEqual(rule({ says: 'One lift at a time' }), ['no filler words']);
  assert.deepEqual(rule({ says: 'As on Strava' }), ['no other app on it']);
  assert.deepEqual(rule({ steps: [['a', 'b', 'c', 'd']] }), ['three short steps']);
  assert.deepEqual(rule({ mic: false }), ['it shows that it listens']);
  assert.deepEqual(rule({ opens: false }), ['it opens']);
  assert.deepEqual(rule({ back: ['"All apps" stands to the right of "Lifting"'] }), ['a way back stands first']);
  assert.deepEqual(rule({ scrolls: ['Leg day'] }), ['nothing to scroll']);
  assert.deepEqual(rule({ over: ['"Rep 8" and "30 lb"'] }), ['words never overlap']);
});

test('the quick look: every requirement is asked by number, and the worst three come back', async () => {
  const { asks, quickPrompt, readQuick } = await import('../tools/critic/quick.mjs');
  const list = asks('# Title\n- The rest shows what is next | a timer app | words\n\n2. One number is the biggest | a bike | letters\n');
  assert.deepEqual(list, ['The rest shows what is next | a timer app | words', 'One number is the biggest | a bike | letters']);
  assert.deepEqual(asks('- REST: a | b\n- FINISH: c | d\n- ALL: e\n- f', 'end'), ['FINISH: c | d', 'ALL: e', 'f']);
  assert.match(quickPrompt({ dir: '/x', role: 'rest', ask: 'What next?', list, shots: ['a.png'], out: '/x/a.json' }), /R2\. One number/);
  const said = readQuick({ worst: ['a', 'b', 'c', 'd'], fails: { R2: 'three are as big' }, first: 'Why so small?', answer: 'rest' }, list);
  assert.equal(said.worst.length, 3);
  assert.deepEqual(said.fails, ['One number is the biggest: three are as big']);
});

test('is the lifter alive to the eye, and does anything vanish: a still head is a robot, a dumbbell that goes is named', async () => {
  const { seenRules } = await import('../tools/critic/seen.mjs');
  const { eyePrompt, EYES } = await import('../tools/critic/eyes.mjs');
  const w = 160, h = 90;
  const man = (head, arm, gone) => { const f = new Uint8Array(w * h).fill(10); const box = (x, y, a, b) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) f[j * w + i] = 120 + ((i - x) * 7 + (j - y) * 11) % 90; }; box(70 + head, 5, 12, 12); box(66, 18, 20, 66); if (!gone) box(90, 60 - arm, 34, 16); return f; };
  const names = (l) => seenRules(l, 6, w, h).broken.map((b) => b.rule);
  assert.ok(names([0, 2, 4, 6, 4, 2, 0].map((a) => man(0, a))).includes('the whole man lifts'));
  assert.ok(!names([0, 2, 4, 6, 4, 2, 0].map((a) => man(a >> 1, a))).includes('nothing comes or goes'));
  assert.ok(names([man(0, 0), man(0, 2), man(0, 4), man(0, 4, true), man(0, 4), man(0, 2), man(0, 0)]).includes('nothing comes or goes'));
  assert.equal(Object.keys(EYES).length, 7);
  assert.match(eyePrompt({ ways: Object.keys(EYES), most: 14, files: ['a.png'], dir: '/x', out: '/x/o.json' }), /a\.png/);
});

test('likeness: asked first and alone, an empty answer is no yes, and a harmful one is a stop nobody can answer away', async () => {
  const { LIKENESS, likenessPrompt, readLikeness } = await import('../tools/critic/likeness.mjs');
  const t = likenessPrompt({ pictures: ['/x/big-1.png'], out: '/x/l.json', then: 'Then read /x/then.md and do exactly what it says.' });
  assert.ok(t.includes(LIKENESS));
  assert.doesNotMatch(t, /muscle|lift|gym|workout|owner|TV/i, 'it gives away what the picture is for');
  assert.ok(t.indexOf(LIKENESS) < t.indexOf('/x/then.md'));
  assert.equal(readLikeness('{}').ok, false);
  assert.equal(readLikeness('not JSON').ok, false);
  assert.equal(readLikeness('{"answer": "", "stop": false}').ok, false);
  assert.deepEqual(readLikeness('{"answer": "an advert", "stop": false, "knew": "nothing"}'), { ok: true, stop: false, answer: 'an advert', knew: '' });
  const judged = { sha: 's', findings: [], version: VERSION, stops: [{ n: 1, what: 'an insult', likeness: true }, { n: 2, what: 'too dark' }] };
  const answers = [1, 2].map((n) => ({ sha: 's', n, answer: 'he asked to see it this minute' }));
  assert.deepEqual(mayShow('s', [judged, ...answers]), ['1. an insult']);
  assert.equal(neverShow('s', [judged, ...answers]), true);
  assert.equal(neverShow('s', [{ ...judged, stops: [judged.stops[1]] }]), false);
  assert.equal(neverShow('s', []), false);
});

test('likeness: the judge hands it out before its own questions, and records nothing without it', async (t) => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  if (spawnSync('ffmpeg', ['-version']).status !== 0) return t.skip('no ffmpeg here');
  const dir = mkdtempSync(join((await import('node:os')).tmpdir(), 'like-')), pic = join(dir, 'a.png'), tool = new URL('../tools/critic/clip.mjs', import.meta.url).pathname;
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=0x0c1028:s=640x360,drawbox=w=${process.pid % 300 + 9}:h=20:color=0x101830:t=fill`, '-frames:v', '1', pic]);
  const env = { ...process.env, CLIP_LEDGER: join(dir, 'clips.jsonl'), TMPDIR: dir }, run = (...a) => spawnSync(process.execPath, [tool, ...a], { env, encoding: 'utf8' });
  const ask = /Read (\S+ask\.md)/.exec(run(pic, '--ask', 'What next?').stdout)[1], first = readFileSync(ask, 'utf8');
  assert.match(first, /mistaken for/);
  assert.doesNotMatch(first, /What next\?/);
  const then = /Then read (\S+then\.md)/.exec(first)[1], second = readFileSync(then, 'utf8');
  assert.match(second, /What next\?/);
  const at = join(then, '..'), job = JSON.parse(readFileSync(join(at, 'job.json'), 'utf8'));
  // The codes are only in the pictures, so a made-up helper gets jobs with none to read.
  writeFileSync(join(at, 'job.json'), JSON.stringify({ ...job, codes: {}, broken: [] }));
  writeFileSync(join(at, 'answer.json'), JSON.stringify({ codes: {}, body: {}, findings: [], first: [], knew: [] }));
  assert.match(run('record', pic).stderr, /mistaken for/);
  writeFileSync(join(at, 'likeness.json'), JSON.stringify({ answer: 'an insult', stop: true, knew: 'nothing' }));
  assert.match(run('record', pic).stdout, /harmful likeness/);
  run('answer', pic, '1', 'he asked to see it this minute');
  assert.equal(run('gate', pic).status, 1);
  assert.equal(run('show', pic, '--topic', 'x', '--unseen', 'he asked to see it this minute').status, 1);
});

test('likeness: the tool hides the names, shows a clip as moments, chains its asks and stops on a harmful answer', async (t) => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const { existsSync, mkdtempSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  if (spawnSync('ffmpeg', ['-version']).status !== 0) return t.skip('no ffmpeg here');
  const dir = mkdtempSync(join((await import('node:os')).tmpdir(), 'like-')), tool = new URL('../tools/critic/likeness.mjs', import.meta.url).pathname;
  const make = (name, ...a) => { execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=320x180:r=10:d=2', ...a, join(dir, name)]); return join(dir, name); };
  const pic = make('a-telling-name.png', '-frames:v', '1'), film = make('film.webm', '-c:v', 'libvpx');
  const env = { ...process.env, CLIP_WORK: dir }, run = (...a) => spawnSync(process.execPath, [tool, ...a], { env, encoding: 'utf8' }), at = (f) => join(dir, 'likeness', f);
  assert.equal(run().status, 1);
  assert.equal(run(join(dir, 'not-there.png')).status, 1);
  assert.match(run(pic, film).stdout, /1\.md/);
  const one = readFileSync(at('1.md'), 'utf8');
  assert.doesNotMatch(one, /telling/);
  assert.ok(one.includes(at('2.md')) && !one.includes('many small pictures'));
  assert.match(readFileSync(at('2.md'), 'utf8'), /one word: done/);
  assert.ok(existsSync(at('2.png')));
  assert.match(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width', '-of', 'csv=p=0', at('2.png')], { encoding: 'utf8' }), /^19\d\d/, 'a clip is four moments wide');
  assert.equal(run('read').status, 1, 'no answer is no yes');
  for (const n of [1, 2]) writeFileSync(at(`${n}.json`), JSON.stringify({ answer: 'a test card', stop: false, knew: 'nothing' }));
  assert.equal(run('read').status, 0);
  writeFileSync(at('2.json'), JSON.stringify({ answer: 'an insult', stop: true, knew: 'nothing' }));
  const last = run('read');
  assert.equal(last.status, 1);
  assert.match(last.stdout, /STOP.*film\.webm: an insult/);
  run(pic, '--many');
  assert.match(readFileSync(at('1.md'), 'utf8'), /many small pictures/);
});

test('poses: every lift that moves is on a sheet, in order, and none twice', async () => {
  const { MOMENTS, ROWS, SIDE, sheetsOf } = await import('../tools/critic/poses.mjs');
  const { MOVED } = await import('../src/strength/in3d.js');
  const sheets = sheetsOf(MOVED);
  assert.deepEqual(sheets.flatMap((s) => s.lifts), [...MOVED]);
  assert.ok(sheets.every((s) => s.lifts.length > 0 && s.lifts.length <= ROWS));
  assert.equal(new Set(sheets.map((s) => s.sheet)).size, sheets.length);
  assert.ok(ROWS * SIDE <= 2000 && MOMENTS.length * SIDE <= 2000, 'a reader is given 2000 dots at most');
});
