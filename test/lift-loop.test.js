/** A lift going round for ever (src/lift-loop.js): which one plays, when its words show, and that the films are the lifts as they are. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { whoPlays, wordAt, passed, loopKey, hasLoop } from '../src/lift-loop.js';
import { LOOPS } from '../src/lifter3d/loops/index.js';
import { FILMS, STILLS, made, meanIn, roundOf, stale, wordsOf } from '../tools/lifter3d/loops.mjs';
import { anglesOf } from '../tools/lifter3d/angles.js';
import { PACE } from '../src/lifter3d/around.js';
import { makeHand } from '../src/lifter3d/drawn.js';

const one = (o = {}) => ({ seen: true, lead: false, touched: 0, rested: false, ...o });

test('eight lifts on a page: only the lead plays, until another is touched, and never one out of view', () => {
  const day = [one(), one({ lead: true }), ...Array.from({ length: 6 }, () => one())];
  assert.equal(whoPlays(day), 1);
  assert.equal(whoPlays(day.map((x, i) => (i === 5 ? one({ touched: 10 }) : x))), 5);
  assert.equal(whoPlays(day.map((x, i) => ([3, 5].includes(i) ? one({ touched: i }) : x))), 5, 'the last one touched');
  assert.equal(whoPlays(day.map((x, i) => (i === 1 ? one({ lead: true, seen: false }) : x))), -1);
  assert.equal(whoPlays(day.map(() => one())), -1, 'several and none leads: all still');
});
test('alone on its page it plays by itself; put to rest it stays still', () => {
  assert.equal(whoPlays([one()]), 0); assert.equal(whoPlays([one({ rested: true })]), -1); assert.equal(whoPlays([one({ seen: false })]), -1); assert.equal(whoPlays([]), -1);
});
test('a device that asks for less motion: still, until it is touched', () => { assert.equal(whoPlays([one({ lead: true })], true), -1); assert.equal(whoPlays([one({ lead: true }), one({ touched: 1 })], true), 1); });

test('a word comes and goes, also over the end of the round', () => {
  const w = { from: 1, to: 2 }, over = { from: 3.5, to: 0.5 };
  assert.equal(wordAt(w, 0.9, 4), 0); assert.equal(wordAt(w, 1, 4), 0); assert.equal(wordAt(w, 1.5, 4), 1); assert.ok(Math.abs(wordAt(w, 1.9, 4) - 0.4) < 1e-9); assert.equal(wordAt(w, 2.1, 4), 0);
  assert.equal(wordAt(over, 0, 4), 1); assert.equal(wordAt(over, 3.9, 4), 1); assert.equal(wordAt(over, 1, 4), 0);
});
test('when a word stands there is read off the pictures, over the end too', () => {
  const s = (show) => ({ text: 'a', show, at: [0.5, 0.9] }), said = [s(1), s(1), null, null, null, null, s(0.4), s(1)];
  assert.deepEqual(wordsOf(said, 2), [{ text: 'a', x: 0.5, y: 0.9, from: 3, to: 1 }]); assert.deepEqual(wordsOf([null, null]), []);
  assert.deepEqual(wordsOf([s(1), null, s(1), s(1), null, null, null, null], 2).map((w) => [w.from, w.to]), [[1, 2]], 'a mark on its way out is no word');
});

test('the round is one whole rep and begins while he stands still at the far end', () => {
  assert.deepEqual(roundOf('row'), { sec: 4, from: 1.2 }); assert.deepEqual(roundOf('split-squat'), { sec: 4, from: 2.2 });
});
test('the light of the third round is the light of the fourth: the line has no seam either', () => {
  for (const [ex, front] of [['row', false], ['split-squat', false], ['split-squat', true]]) {
    const hand = makeHand(ex, { at: (name, k) => [name === 'R.knee' ? 0.45 : 0.4 + k * 0.01, 0.2 + k * 0.4, name[0] === 'L' ? 0.1 : -0.1] }), seen = [];
    for (let i = 0; i < 4 * 240; i++) { const s = (i % 240) / 60, k = s < 1 ? s : s < 1.5 ? 1 : s < 3.5 ? 1 - (s - 1.5) / 2 : 0, d = hand.at({ k, back: s >= 1.25 && s < 3.75, by: 1000 / 60, always: true, front }); seen.push(JSON.stringify([d.strokes.map((x) => [x.pts, x.ink(0.3), x.ink(0.8), x.wide(0.5)]), d.say])); }
    for (let i = 480; i < 720; i++) assert.equal(seen[i], seen[i + 240], `${ex} ${front ? 'front' : 'side'}, picture ${i - 480}`);
  }
});
test('a round that closes to the pixel is not refused: the mean is read whole', () => { assert.ok(meanIn('frame:0\nlavfi.signalstats.YAVG=1.45748e-05\n') < 0.001); assert.equal(meanIn('lavfi.signalstats.YAVG=16.5987\n'), 16.5987); });
test('every film is there, light enough for a phone, and shows the lift as it is now', async () => {
  for (const top of ['tank', 'bare']) assert.deepEqual((await stale(top)).filter((k) => !/^(pull|chin)-up/.test(k)), [], `${top}: node tools/lifter3d/loops.mjs says how to film them again`);
  const shows = made(); assert.deepEqual([Object.keys(LOOPS), Object.keys(shows)], [Object.keys(FILMS), [...Object.keys(FILMS), ...Object.keys(STILLS)]].map((l) => l.filter((k) => !/^(pull|chin)-up/.test(k)))); /* their clips are being made */ for (const { lift } of Object.values(FILMS)) assert.ok(/^(pull|chin)-up/.test(lift) || shows[`${lift}-side`], `${lift}: the other side as a still`);
  for (const k of Object.keys(LOOPS)) for (const top of Object.keys(shows[k])) { const b = readFileSync(new URL(`../src/lifter3d/loops/${top === 'bare' ? 'bare/' : ''}${k}.mp4`, import.meta.url)); assert.ok(b.length < 250_000 * LOOPS[k].sec, `${k} ${top}: ${b.length}`); assert.ok(b.indexOf('moov') < b.indexOf('mdat'), `${k} ${top}: begins at once`); }
  assert.ok(hasLoop('row', { view: 'angles' }) && hasLoop('split-squat', { view: 'angles' }) && !hasLoop('row') && !hasLoop('leg-curl', { view: 'angles' })); assert.equal(loopKey({ lift: 'row', plain: true }), 'row-plain');
});

test('a round from two sides: the camera moves only while he stands still, and the round closes', () => {
  const tempo = { down: 2, up: 1, hold: 0.5 }, a = anglesOf(tempo, ['front', 'side']), moves = 3.5;
  assert.equal(a.sec, 2 * a.rep); assert.ok(a.sec <= 10 + 1e-9, 'a view that was missed comes round in seconds');
  const turns = a.turns(4 * a.rep); assert.deepEqual(turns.slice(0, 4).map((x) => x.name), ['front', 'side', 'front', 'side']);
  for (const { at } of turns.slice(1)) { const into = at % a.rep; assert.ok(into >= moves && into + PACE.go <= a.rep + 1e-9, 'the way round fits in the stand');
    for (let u = 0; u <= PACE.go - 0.02; u += 0.05) assert.equal(a.lit(at + u), false, 'no light sweeps through him on the way'); assert.ok(!a.lit(at - 0.45), 'half a second to go in'); }
  for (let t = 0; t < a.rep; t += 0.05) { assert.ok(a.repAt(t + 0.05) > a.repAt(t)); assert.ok(Math.abs(a.repAt(t + a.sec) - a.repAt(t) - 8) < 1e-6); }
  assert.ok(Math.abs(a.repAt(a.rep) - 4) < 1e-6);
});
// Eric, Dec 30, of "From the side" in the corner of the film: "thanks Captain obvious.- what value does this add for the real estate taken and complexity added?"
test('Q: "What does that word tell me?" Nothing stands on a film that he can see for himself; who can\'t see it hears which side comes first', () => {
  for (const [k, { words, says, ...rest }] of Object.entries(LOOPS)) {
    assert.deepEqual(Object.keys(rest), ['sec'], k); assert.ok(!words.some((w) => /^from the/i.test(w.text)), k);
    assert.match(says, /from the front.*from the side/, k);
  }
});
test('he stands a beat longer at the second a page asks for: once a round, also when a picture comes late or the round begins in between', () => {
  assert.equal(passed(null, 1, 2), false); assert.equal(passed(1.25, 1.2, 1.25), true); assert.equal(passed(1.25, 1.25, 1.3), false, 'not twice'); assert.equal(passed(1.25, 1.1, 1.24), false);
  assert.equal(passed(3.75, 3.7, 0.03), true, 'over the end'); assert.equal(passed(3.75, 3.8, 0.03), false); assert.equal(passed(0.02, 3.9, 0.03), true);
});
