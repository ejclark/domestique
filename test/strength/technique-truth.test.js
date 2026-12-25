/**
 * Every lift is drawn with sound technique (ADR 0087): each drawing is measured against its sheet in
 * src/strength/technique-sheets/. On Dec 24 a bench press with its elbows on its ribs and its dumbbells lengthwise had
 * passed every test here, under words that said 45 degrees and palms to the feet: the other tests ask whether a body
 * could move that way, not whether it should.
 *
 * technique-debt.json lists the drawings known to be wrong and not yet redrawn. It only shrinks: a new miss fails, and
 * so does a line whose drawing has been put right. `node tools/strength/technique.mjs` prints the misses, worst for
 * safety first; `--prune` takes the settled lines out.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../../src/strength/look.js';
import { MOVES } from '../../src/strength/technique.js';
import { SHEETS, SOURCES, WAITING } from '../../src/strength/technique-sheets/index.js';
import { arm } from '../../src/strength/figure.js';
import { dumbbell } from '../../src/strength/figure.js';
import { misses, gaps } from './technique-truth.js';
import { MEASURES, picture, handleOf } from './technique-measure.js';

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
  assert.deepEqual(DEBT.map(key).filter((k) => !still.has(k)), [], 'drawn right now: node tools/strength/technique.mjs --prune');
});

test('a sheet names its phases, its views, what each check protects and what backs it', () => {
  for (const s of Object.values(SHEETS)) assert.deepEqual(gaps(s, SOURCES, MOVES[s.id]), []);
});

// ---- the ruler reads true ------------------------------------------------------------------

/** The bench press with other arms: points in the picture for the wrist and the elbow at the bottom. */
function bench({ wrist, elbow, start, hold } = {}) {
  const m = MOVES['db-bench'];
  const cards = structuredClone({ start: m.cards.start.pose, bottom: m.cards.bottom.pose, up: m.cards.up.pose });
  const put = (p, w, e) => { for (const s of ['near', 'far']) p.arms[s] = { ...arm(w, -1), free: Boolean(e), ...(e && { elbow: e }) }; };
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

test('a bench press drawn right passes at the bottom, and each planted fault is named', () => {
  const E = [108, 133.8];
  const W = [108, 106.8];
  const good = missed(bench({ wrist: W, elbow: E, hold: across }));
  for (const c of ['armToTorso at 1', 'handDownTorso at 1', 'elbowBehind at 1', 'handleOffAcross at 0 to 1', 'handDownTorso at 0']) assert.ok(!good.has(c), `${c} is right`);
  assert.ok(missed(bench({ wrist: [125, 101], elbow: [125, 128], hold: across })).has('armToTorso at 1'), 'a T');
  assert.ok(missed(bench({ wrist: [108, 122], elbow: [108, 145], hold: across })).has('elbowBehind at 1'), 'hanging deep');
  assert.ok(missed(bench({ wrist: [92, 112], elbow: E, hold: across })).has('foreOffUpright at 0 to 1'), 'forearm tipped');
  assert.ok(missed(bench({ start: [148, 79], hold: across })).has('handDownTorso at 0'), 'over the face');
});
