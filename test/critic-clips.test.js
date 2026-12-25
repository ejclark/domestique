import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, lineRules, motionRules, pictureRules, screenRules, switches, weekRule } from '../tools/critic/rules.mjs';
import { codeHash, colors, empty, unlike } from '../tools/critic/frames.mjs';
import { BODY, LAYERS, PLAN_WAYS, VERSION, WAYS, clipPrompt, layerOf } from '../tools/critic/clips.mjs';
import { mayShow, olderPasses, readClip } from '../tools/critic/clip.mjs';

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
