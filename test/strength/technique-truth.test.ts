/**
 * Every lift is drawn with sound technique (ADR 0087): each drawing is measured against its sheet in
 * src/strength/technique-sheets/. On Dec 24 a bench press with its elbows on its ribs and its dumbbells lengthwise had
 * passed every test here, under words that said 45 degrees and palms to the feet: the other tests ask whether a body
 * could move that way, not whether it should.
 *
 * technique-debt.json lists the drawings known to be wrong and not yet redrawn. It only shrinks: a new miss fails, and
 * so does a line whose drawing has been put right. `node tools/strength/technique.mts` prints the misses, worst for
 * safety first; `--prune` takes the settled lines out.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../../src/strength/look.ts';
import { MOVES } from '../../src/strength/technique.ts';
import { SHEETS, WAITING } from '../../tools/strength/sheets.ts';
import { SOURCES, LISTS } from '../../tools/strength/sheet-sources/index.ts';
import { arm, dumbbell } from '../../src/strength/figure.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { misses, gaps, moments, benchMisses, padsOf } from './technique-truth.ts';
import { BENCHES } from '../../src/strength/technique-sheets/benches.ts';
import { BACK_NOTCHES, SEAT_NOTCHES } from '../../src/strength/gear-draw.ts';
import { MEASURES, picture, handleOf } from './technique-measure.ts';
import { RIGHT } from './technique-right.ts';
import type { Card } from '../../src/strength/technique.ts';

const DEBT = JSON.parse(readFileSync(new URL('technique-debt.json', import.meta.url), 'utf8'));
const key = (m) => `${m.lift}: ${m.check}`;
const found = Object.values(SHEETS).flatMap((s) => misses(MOVES[s.id], s));

test('every lift has a technique sheet, or is on the short list still waiting', () => {
  const none = Object.keys(MOVES).filter((id) => !SHEETS[id] && !WAITING.includes(id));
  assert.deepEqual(none, [], 'no sheet in src/strength/technique-sheets/');
  assert.deepEqual(WAITING.filter((id) => SHEETS[id] || !MOVES[id]), [], 'has its sheet now: take it off WAITING');
});

test('no lift is drawn against its sheet', () => {
  const known = new Set(DEBT.map(key));
  const news = found.filter((m) => !known.has(key(m)));
  assert.deepEqual(news.map((m) => `${key(m)} reads ${m.reads}, wants ${m.wants}: ${m.fault}`), []);
});

test('the list of drawings to put right only shrinks', () => {
  const still = new Set(found.map(key));
  assert.deepEqual(DEBT.map(key).filter((k) => !still.has(k)), [], 'drawn right now: node tools/strength/technique.mts --prune');
});

test('a sheet names its phases, its views, what each check protects and what backs it', () => {
  for (const s of Object.values(SHEETS)) assert.deepEqual(gaps(s, SOURCES, MOVES[s.id]), []);
});

const KINDS = ['growth', 'strength', 'injury', 'load', 'activity', 'motion', 'coaching'];
const MUSCLES = ['back', 'shoulders', 'rear-delts', 'chest', 'biceps', 'triceps', 'forearms', 'core', 'lower-back', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves'];

test('every source a sheet or an answer names says who, where, what, and what kind of proof it is', () => {
  const used = new Set(Object.values(SHEETS).flatMap((s) => [...s.checks, ...s.ask, ...s.map.load, s.map].flatMap((x) => x.src ?? [])));
  for (const id of used) {
    const s = SOURCES[id];
    assert.ok(s?.who && s.says.length > 40 && /^https:\/\//.test(s.url), id);
    assert.ok(KINDS.includes(s.kind), `${id}: kind ${s.kind}`);
  }
  const ids = LISTS.flatMap((l) => Object.keys(l));
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i || !used.has(id)), [], 'named twice, or never used');
});

test('no answer or check claims a better kind of proof than its sources hold', () => {
  for (const s of Object.values(SHEETS)) {
    for (const x of [...s.checks.map((c) => ({ what: c.fault, sure: c.backing, src: c.src })), ...s.own.map((a) => ({ what: a.ask, sure: a.sure, src: a.src }))]) {
      if (['ours', 'none'].includes(x.sure)) continue;
      assert.ok(x.src.some((id) => SOURCES[id].kind === x.sure), `${s.id}: "${x.what}" says ${x.sure}, its sources are ${x.src.map((id) => SOURCES[id].kind)}`);
    }
  }
});

test('an answered question says what moves, what it did to the sheet, and points at a check or a view that is there', () => {
  for (const s of Object.values(SHEETS)) {
    assert.ok(s.ask.length >= 6, `${s.id}: ${s.ask.length} questions`);
    for (const a of s.own) {
      const who = `${s.id}: ${a.ask}`;
      assert.match(a.ask, /^What if .+\?$/, who);
      assert.ok(['better', 'same', 'worse'].includes(a.job) && a.answer.length > 30, who);
      for (const m of [...a.gains, ...a.loses]) assert.ok(MUSCLES.includes(m), `${who}: muscle ${m}`);
      const [did, measure] = a.did.split(':');
      assert.ok(['check', 'view', 'words', 'nothing'].includes(did), who);
      if (did === 'check') assert.ok(s.checks.some((c) => c.measure === measure), `${who}: no check on ${measure}`);
      if (did === 'view') assert.ok(s.views.second, `${who}: no second view`);
    }
  }
});

test('the muscles a sheet maps are the ones the week counts', () => {
  for (const s of Object.values(SHEETS)) {
    const ex = EXERCISES[s.id];
    for (const m of ex.muscles) assert.ok(s.map.main.includes(m), `${s.id}: the week counts ${m} as main, the sheet does not`);
    for (const m of ex.also) assert.ok([...s.map.main, ...s.map.helpers].includes(m), `${s.id}: the week counts ${m} as a helper, the sheet does not`);
    for (const m of [...s.map.main, ...s.map.helpers, ...s.map.steady]) assert.ok(MUSCLES.includes(m), `${s.id}: muscle ${m}`);
  }
});

// ---- the bench stands as it really does ------------------------------------------------------

test('every lift drawn on the bench says how it is set, on notches the bench has', () => {
  for (const [id, b] of Object.entries(BENCHES)) {
    assert.ok(MOVES[id], id);
    assert.ok(BACK_NOTCHES.includes(b.back) && SEAT_NOTCHES.includes(b.seat), `${id}: ${b.back} and ${b.seat} are notches`);
  }
  // hip thrusts and the ready position of a bar on the bench use it as a box, not a bed
  const box = ['db-hip-thrust', 'ez-hip-thrust'];
  const on = Object.values(MOVES).filter((m) => padsOf(m, 'start').length).map((m) => m.id);
  assert.deepEqual(on.filter((id) => !BENCHES[id] && !box.includes(id)), [], 'drawn on a bench, no setting in benches.js');
});

test('with the leg attachment on, both lifts share one slope, high end at the lever: flat, upright and head-high all miss', () => {
  // Dec 24: the leg curl was drawn on a flat bench and the leg extension against an upright back pad, which that bench cannot do
  for (const id of ['leg-curl', 'leg-extension']) {
    const on = (kit) => benchMisses({ ...MOVES[id], kit: () => kit }, SHEETS[id]).filter((m) => m.check !== 'bench words').map((m) => m.check);
    const ramp = (rise) => [{ k: 'cap', a: [10, 150], b: [40, 150 - 30 * rise], w: 5, c: 'panel' }, { k: 'cap', a: [44, 150 - 34 * rise], b: [124, 150 - 114 * rise], w: 5, c: 'panel' }];
    const tan15 = Math.tan(Math.PI / 12);
    assert.deepEqual(on(ramp(tan15)), [], `${id}: the slope passes`);
    assert.deepEqual(on(ramp(-tan15)), ['bench ends'], `${id}: head high fails`);
    assert.deepEqual(on(ramp(0)), ['bench slope'], `${id}: flat fails`);
    assert.deepEqual(on([]), ['bench slope'], `${id}: no bench fails`);
    assert.deepEqual(benchMisses(MOVES[id], SHEETS[id]).filter((m) => m.check === 'bench words'), [], `${id}: the words give both notches`);
  }
});

// ---- the ruler reads true ------------------------------------------------------------------

/** The bench press with other arms: points in the picture for the wrist and the elbow at the bottom. */
function bench({ wrist, elbow, start, hold }: { wrist?: any; elbow?: any; start?: any; hold?: any } = {}) {
  const m = MOVES['db-bench'];
  const cards = structuredClone({ start: m.cards.start.pose, bottom: m.cards.bottom.pose, up: m.cards.up.pose });
  const put = (p, w, e?) => { for (const s of ['near', 'far']) p.arms[s] = { ...arm(w, -1), free: Boolean(e), ...(e && { elbow: e }) }; };
  if (wrist) for (const k of ['bottom', 'up']) put(cards[k], wrist, elbow);
  if (start) put(cards.start, start);
  const { inset, ...bottom } = m.cards.bottom;
  return { ...m, hold: hold ?? m.hold, cards: { ...m.cards, start: { ...m.cards.start, pose: cards.start }, bottom: { ...bottom, pose: cards.bottom }, up: { ...m.cards.up, pose: cards.up } } };
}
const across = (j) => ({ near: dumbbell(j.near.wrist, { yaw: 90 }), far: dumbbell(j.far.wrist, { yaw: 90, faint: true }) });
const missed = (m) => new Set(misses(m, SHEETS['db-bench']).map((x) => x.check));

test('a limb drawn short points out of the picture: 45, 50 and 90 degrees read back', () => {
  for (const deg of [45, 50, 70, 90]) {
    const a = (deg * Math.PI) / 180;
    const elbow = [126 - 28 * Math.cos(a), 128];
    const v = MEASURES.armToTorso(picture(bench({ wrist: [elbow[0], 101], elbow }), 1), 'near');
    assert.ok(Math.abs(v - deg) < 1, `${deg} reads ${v}`);
  }
});

test('a handle reads as it lies: lengthwise, half way, end on', () => {
  for (const yaw of [0, 45, 90]) assert.ok(Math.abs(handleOf(dumbbell([100, 100], { yaw, inset: true })).turn - yaw) < 1);
});

test('both faults Eric saw on the bench press are caught', () => {
  const old = bench({ wrist: [100, 110] }); // Dec 24: the arm flat in the picture, a handle that reads as lengthwise
  const m = missed(old);
  assert.ok(m.has('armToTorso at 1'), 'elbows on the ribs');
  assert.ok(m.has('handDownTorso at 1'), 'the weight over the belly');
  assert.ok(missed(bench({ hold: (j) => ({ near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }), far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8 }) }) })).has('handleOffAcross at 0 to 1'));
  assert.ok(missed(bench({ hold: (j) => ({ near: dumbbell(j.near.wrist), far: dumbbell(j.far.wrist) }) })).has('handleOffAcross at 0 to 1'), 'fully lengthwise');
});

test('a lift drawn right passes its whole sheet', () => {
  for (const [id, m] of Object.entries(RIGHT)) assert.deepEqual(misses(m, SHEETS[id]).filter((x) => !x.check.startsWith('second view')).map((x) => `${id}: ${x.check} reads ${x.reads}, wants ${x.wants}`), []);
});

test('every check can fail: some drawing of some lift breaks it', () => {
  const all = Object.values(MOVES).flatMap((m) => [0, 0.5, 1, 'mistake'].map((at) => picture(m, at)));
  const free = ['heelUp', 'kneeOverFoot']; // no drawing does: planted below
  for (const s of Object.values(SHEETS)) for (const c of s.checks) {
    if (free.includes(c.measure)) continue;
    const hit = all.some((p) => ['near', 'far'].some((side) => { const v = MEASURES[c.measure](p, side); return v < (c.min ?? -Infinity) || v > (c.max ?? Infinity); }));
    assert.ok(hit, `${s.id}: nothing ever breaks ${c.measure}`);
    assert.ok(moments(c.at, MOVES[s.id]).length, s.id);
  }
});

/** A right-drawn lift with its poses changed: the checks it then misses. */
function spoiled(id, change) {
  const m = RIGHT[id];
  const cards = Object.fromEntries(Object.entries<Card>(m.cards).map(([k, c]) => [k, c?.pose ? { ...c, pose: change(structuredClone(c.pose), k) ?? c.pose } : c]));
  return new Set(misses({ ...m, cards }, SHEETS[id]).map((x) => x.check));
}
const far = (k) => k === 'bottom' || k === 'top';
const arms = (p, fn) => { for (const s of ['near', 'far']) fn(p.arms[s]); return p; };
const by = (pt, d) => { pt[0] += d[0]; pt[1] += d[1]; };

test('planted on a right bench press: a T, hanging deep, a tipped forearm, over the face, over the belly', () => {
  const low = (d, e = d) => (p, k) => (k === 'bottom' ? arms(p, (a) => { by(a.wrist, d); by(a.elbow, e); }) : p);
  assert.ok(spoiled('db-bench', low([17, -6])).has('armToTorso at 1'), 'a T');
  assert.ok(spoiled('db-bench', low([0, 12])).has('elbowBehind at 1'), 'deep');
  assert.ok(spoiled('db-bench', low([-16, 4], [0, 0])).has('foreOffUpright at 0 to 1'), 'forearm');
  assert.ok(spoiled('db-bench', low([-10, 0])).has('handDownTorso at 1'), 'belly');
  assert.ok(spoiled('db-bench', (p, k) => (k === 'start' ? arms(p, (a) => { by(a.wrist, [22, 6]); by(a.elbow, [10, 2]); }) : p)).has('handDownTorso at 0'), 'face');
});

test('planted: knees that cave in on the front panel, an arm whose depth does not add up', () => {
  const p = picture(MOVES['bodyweight-squat'], 1);
  const front = structuredClone(p.front);
  front.near.knee[0] -= 10;
  assert.ok(MEASURES.kneeOverFoot({ ...p, front }, 'near') < -0.2);
  const m = MOVES['db-bench'];
  const long = { ...m.cards.bottom.pose, arms: { near: { ...arm([108, 107], -1), elbow: [90, 150], free: true }, far: m.cards.bottom.pose.arms.far } };
  assert.ok(misses({ ...m, cards: { ...m.cards, bottom: { ...m.cards.bottom, pose: long } } }, SHEETS['db-bench']).some((x) => x.check.startsWith('limbOff')));
});

test('planted on the other four: tipping back, heels up, a half squat, a heaved row, a wide pull, a swung curl, a half curl', () => {
  assert.ok(spoiled('bodyweight-squat', (p, k) => { if (k === 'bottom') by(p.hip, [-6, 0]); return p; }).has('balance at 0 to 1'));
  assert.ok(spoiled('bodyweight-squat', (p, k) => { if (k === 'bottom') for (const s of ['near', 'far']) { p.legs[s].foot = 30; by(p.legs[s].ankle, [0, -6]); } return p; }).has('heelUp at 0 to 1'));
  assert.ok(spoiled('bodyweight-squat', (p, k) => { if (k === 'bottom') by(p.hip, [6, -16]); return p; }).has('thighOverLevel at 1'));
  assert.ok(spoiled('row', (p, k) => { if (k === 'top') p.lean = 56; return p; }).has('torsoSway at 0 to 1'));
  assert.ok(spoiled('row', (p, k) => { if (k === 'top') by(p.arms.near.wrist, [16, -6]); return p; }).has('handDownTorso at 1 (near)'), 'to the armpit');
  assert.ok(spoiled('row', (p, k) => { if (far(k) || k === 'start') p.upper = p.lean + 18; return p; }).has('backBend at 0 to 1'), 'round back');
  assert.ok(spoiled('curl', (p, k) => { if (far(k)) p.lean = -12; return p; }).has('torsoSway at 0 to 1'));
  assert.ok(spoiled('curl', (p, k) => { if (k === 'start') arms(p, (a) => by(a.wrist, [14, -6])); return p; }).has('elbowBend at 0'));
  assert.ok(spoiled('incline-press', (p, k) => (k === 'bottom' ? arms(p, (a) => { by(a.wrist, [-13, 1]); by(a.elbow, [-13, 1]); }) : p)).has('handDownTorso at 1'));
});

test('planted on the hinge and the split squat: a rounded back, a hinge that turns into a squat, weight left on the back leg', () => {
  assert.ok(spoiled('rdl', (p, k) => { if (k === 'bottom') p.upper = p.lean + 25; return p; }).has('backBend at 0 to 1'));
  assert.ok([...spoiled('rdl', (p, k) => { if (k === 'bottom') by(p.hip, [4, 22]); return p; })].some((c) => c.startsWith('kneeBend')));
  assert.ok([...spoiled('split-squat', (p, k) => { if (k === 'bottom') { by(p.hip, [-14, 2]); p.lean = 2; } return p; })].some((c) => c.startsWith('balance')));
  assert.ok([...spoiled('goblet-squat', (p, k) => { if (k === 'bottom') by(p.hip, [-7, 0]); return p; })].some((c) => c.startsWith('balance')));
});

test('every press, row, hinge and split lift says how far the weight may travel', () => {
  // the bench drifted 20 cm toward the feet and passed: each angle was in its range, and nobody had asked about the path (Eric, Dec 24)
  const paths = ['db-bench', 'incline-press', 'close-press', 'row', 'cs-row', 'ez-row', 'rdl', 'ez-rdl', 'sl-rdl', 'split-squat', 'rfe-split-squat', 'rfe-1half', 'reverse-lunge', 'goblet-squat'];
  for (const id of paths) assert.ok(SHEETS[id].checks.some((c) => c.measure === 'travel'), id);
  const at = (deg) => { const down = 28 * Math.cos((deg * Math.PI) / 180); return missed(bench({ start: [126, 73.3], wrist: [126 - down, 106.8], elbow: [126 - down, 133.8] })); };
  assert.ok(at(50).has('travel at 1'), 'elbows at 50 degrees push the weights 20 cm down the body');
  assert.ok(!at(60).has('travel at 1'));
});
