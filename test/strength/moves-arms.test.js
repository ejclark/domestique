/**
 * Arm lifts (curls and lateral raises): checks the shared technique test
 * can't make, because these moves draw their working muscle themselves
 * (figure-arms.js) and some are drawn from the front. Every arm lift's rep
 * starts at the bottom (fix list round 1: Start is the real start), so the
 * cards are Set up, Start (low), Top, Down (card.js cardsOf / farCard).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, cardsOf, farCard, repCards, jointsOf, caption } from '../../src/strength/card.js';

const ARMS = ['lateral-raise', 'ez-curl', 'hammer-curl', 'curl', 'incline-curl', 'lean-lateral-raise', 'ez-reverse-curl', 'preacher-curl', 'band-lateral-raise', 'band-curl'];
const drawn = ARMS.filter((id) => MOVES[id]);
const CURLS = drawn.filter((id) => /curl/.test(id) && id !== 'incline-curl' && id !== 'preacher-curl');
const RAISES = drawn.filter((id) => /lateral/.test(id));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const allText = (m) => cardsOf(m).map((c) => caption(m, c)).join(' ') + ' ' + Object.values(m.cards).flatMap((c) => c.cues ?? []).map((q) => q.word.replace(/\n/g, ' ')).join(' ');

test('every arm lift starts at the bottom: Start is the low pose, Top the high one, no "curl once first"', () => {
  for (const id of drawn) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', id);
    assert.deepEqual(cardsOf(m).slice(0, 4), ['setup', 'start', 'top', 'down'], id);
    const s = jointsOf(m, 'start');
    const t = jointsOf(m, farCard(m));
    assert.ok(s.near.wrist[1] > t.near.wrist[1] + 25, `${id}: the hand starts low and rises at the top`);
    assert.doesNotMatch(m.cards.start.say, /once to begin|to begin|first/i, `${id}: Start says where the rep begins`);
  }
});

test('arm moves light the working muscle on the rep cards, never on the set-up, a finish or the Don\'t', () => {
  assert.ok(drawn.length >= 3);
  for (const id of drawn) {
    const m = MOVES[id];
    for (const c of repCards(m)) assert.ok(scene(m, c).some((p) => p.c === 'lime'), `${id} ${c}`);
    for (const c of ['setup', 'mistake', ...(m.cards.finish ? ['finish'] : [])]) assert.ok(!scene(m, c).some((p) => p.c === 'lime'), `${id} ${c}`);
  }
});

test('standing curls: the elbow stays close to the side from bottom to top, the hand travels', () => {
  for (const id of CURLS) {
    const m = MOVES[id];
    const [s, t, d] = repCards(m).map((c) => jointsOf(m, c));
    assert.ok(dist(s.near.elbow, t.near.elbow) < 8 && dist(d.near.elbow, s.near.elbow) < 8, `${id}: elbow moves ${dist(s.near.elbow, t.near.elbow).toFixed(1)}`);
    assert.ok(t.near.wrist[1] < s.near.wrist[1] - 35, `${id}: the hand curls up`);
    assert.ok(s.near.elbow[0] - s.shoulder[0] < 6, `${id}: the elbow hangs by the ribs at the start`);
    assert.doesNotMatch(allText(m), /stay put/i, `${id}: "elbows close to your sides", not "stay put" (a little drift at the top is normal)`);
  }
});

test('lateral raises: drawn from the front, arms level with the shoulders at the top, never above; light weights named', () => {
  for (const id of RAISES) {
    const m = MOVES[id];
    const t = jointsOf(m, farCard(m));
    const sh = t.near.shoulder ?? t.shoulder;
    assert.ok(Math.abs(t.near.wrist[1] - sh[1]) < 16, `${id}: hand at shoulder height (${(t.near.wrist[1] - sh[1]).toFixed(0)})`);
    const w = jointsOf(m, 'mistake');
    assert.ok(w.near.wrist[1] < (w.near.shoulder ?? w.shoulder)[1] - 4, `${id}: the Don't card goes above the shoulder`);
    if (id !== 'band-lateral-raise') assert.match(m.setup, /3, 5 or 8 lb/, `${id}: names the light fixed dumbbells`);
  }
  const lr = MOVES['lateral-raise'];
  for (const c of cardsOf(lr)) assert.equal(lr.cards[c].view, 'front', `lateral-raise ${c} is a real front view`);
  assert.ok(scene(lr, 'top').some((p) => p.k === 'text' && /30°/.test(p.s)), 'the top card shows the arms about 30° forward, from above');
});

test('EZ-bar curls show the safe pickup, light plates, and a set-down to finish', () => {
  for (const id of drawn.filter((x) => /^ez-/.test(x))) {
    const m = MOVES[id];
    assert.match(m.setup, /flat back|back flat/i, `${id}: the pickup says flat back`);
    assert.ok(m.cards.finish, `${id}: a finish card sets the bar down`);
    const rings = scene(m, 'start').filter((p) => p.k === 'circle' && p.c === 'none' && p.stroke === 'kit');
    assert.ok(rings.length && rings.every((p) => p.r <= 12), `${id}: light plates (small rings)`);
  }
});
