/**
 * The words and the 3D lifter name the same foot and the same hand on the first side of a one-sided lift, and the other ones after "switch". The 3D
 * lifter decides (he is what they look at): on side 1 he is drawn as he is, on side 2 mirrored. Checked over everything the rests, the how-to and the way in say.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { facingOf } from '../../src/lifter3d/spots.js';
import { MOVES } from '../../src/strength/technique.js';
import { fromStart, leadWords } from '../../src/strength/leadin.js';

const OTHER = { left: 'right', right: 'left' }, NAME = { L: 'left', R: 'right' };
/** One foot behind the other, or one standing leg. row, kickback: a knee is up on the bench instead. */
const STEPPED = ['split-squat', 'rfe-split-squat', 'rfe-1half', 'reverse-lunge', 'sl-rdl', 'calf-raise'];
const ONE_HAND = ['sl-rdl', 'calf-raise', 'row', 'kickback'];

/** Every way these lifts name a side, and what it names. */
const CLAIMS = [
  ['back', /\b(left|right) foot (?:back|stays back|steps back|tucked behind)/gi],
  ['back', /\byour (left|right) foot back/gi],
  ['front', /\b(left|right) foot a long step forward|forward with your (left|right) foot|ball of your (left|right) foot/gi],
  ['front', /\b(?:standing|stand|start) on your (left|right) foot/gi],
  ['hand', /\bdumbbell in (?:the|your) (left|right) hand|\btake it in your (left|right) hand|\btake the dumbbell in your (left|right) hand|\bwith the (left|right) arm/gi],
];
/** What a line claims, with whether it speaks of the second side. @param {string} text */
export function claims(text) {
  const turn = text.search(/\bswitch\b|\bpass it to\b/i);
  return CLAIMS.flatMap(([what, re]) => [...text.matchAll(re)].map((m) => ({ what, side: m.slice(1).find(Boolean).toLowerCase(), second: turn >= 0 && m.index > turn, words: m[0] })));
}
/** Every string a lift says, wherever it is written down. */
const strings = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
const wordsOf = (id) => [...strings(MOVES[id]), ...(fromStart(MOVES[id]) ? leadWords(fromStart(MOVES[id])).map((l) => l.say) : [])];

const body = await readBody(), lifts = await loadLifts([...new Set([...STEPPED, ...ONE_HAND])]);
/** Which foot is behind and which hand has the weight, read off the lifter himself. */
function drawn(id) {
  const lift = lifts[id], s = perform(lift, body, { brace: false }).by(1), { ahead } = facingOf(s), far = (p) => p.reduce((t, v, i) => t + v * ahead[i], 0);
  const back = far(s.joints.L.ankle) < far(s.joints.R.ankle) ? 'L' : 'R';
  return { back: NAME[back], front: OTHER[NAME[back]], hand: NAME[(lift.gear ?? []).find((g) => g.kind === 'bell')?.hand] };
}

test('on the first side the words name the foot and the hand he uses, and after "switch" the other', () => {
  const wrong = [];
  for (const id of Object.keys(lifts)) {
    const him = drawn(id), said = wordsOf(id).flatMap(claims).filter((c) => STEPPED.includes(id) || c.what === 'hand');
    assert.ok(said.length, `${id} says which side, so there is something to check`);
    for (const c of said) if (c.side !== (c.second ? OTHER[him[c.what]] : him[c.what])) wrong.push(`${id}: "${c.words}", he has the ${him[c.what]} ${c.what}`);
  }
  assert.deepEqual(wrong, []);
});
test('where the words send them to the second side, they name the other foot', () => {
  for (const id of ['split-squat', 'rfe-split-squat', 'reverse-lunge', 'sl-rdl']) assert.ok(claims(MOVES[id].perSide).some((c) => c.second && (c.what !== 'back' || c.side === OTHER[drawn(id).back])), id);
});
test('control: a foot named the wrong way round is caught, before and after the switch', () => {
  assert.deepEqual(claims('Take a long step forward with your right foot').map(({ what, side, second }) => [what, side, second]), [['front', 'right', false]]);
  assert.deepEqual(claims('Right foot back for all reps, then switch: left foot back.').map(({ side, second }) => [side, second]), [['right', false], ['left', true]]);
});
