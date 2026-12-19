/**
 * The technique engine's options (card.js, figure.js), checked on small
 * made-up moves so they hold whatever a lift's file does. Each option is
 * opt-in: a move file that doesn't use it draws exactly as before.
 *  - starts: 'bottom' (rows, curls, raises): 0 Set up, 1 Start (the low
 *    pose), 2 Top (up tempo), 3 Down (down tempo), then Don't; per-card
 *    verb and title words so a face pull doesn't read "Down/Up".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { CARDS, cardsOf, farCard, badge, title, caption, steps, poseOf, scene, repPhase, sheetCards, thumbLabel, tempoLine, cardSvg } from '../../src/strength/card.js';

const row = MOVES.row;
// the one-arm row redrawn to start at the bottom: arm long, row up in 1 s, lower in 2 s
const flip = {
  ...row,
  id: 'flip-row',
  name: 'Flip row',
  starts: 'bottom',
  up: 'pull your elbow back past your back.',
  down: 'lower until your arm is long again.',
  cards: {
    setup: row.cards.setup,
    start: { ...row.cards.bottom, depthAt: undefined, say: 'Arm long, back flat.', arrows: [] },
    top: { pose: row.cards.start.pose, depthAt: { x0: 96, x1: 130, y: 100 }, cues: row.cards.start.cues,
      arrows: [{ a: [186, 146], b: [186, 98], label: 'up\n1 s', at: [178, 112], anchor: 'end' }] },
    down: { ...row.cards.up, ghost: 'top', arrows: [{ a: [186, 96], b: [186, 144], label: 'down\n2 s', at: [178, 126], anchor: 'end' }] },
    mistake: row.cards.mistake,
  },
};
const pull = { ...flip, id: 'flip-pull', cards: { ...flip.cards, top: { ...flip.cards.top, title: 'Pulled in', verb: 'pull' }, down: { ...flip.cards.down, verb: 'arms out' } } };

test('starts bottom: cards read 0 Set up, 1 Start, 2 Top, 3 Down, Don\'t; default lifts keep 0-3 Set up, Start, Bottom, Up', () => {
  assert.deepEqual(cardsOf(row), CARDS);
  assert.deepEqual(cardsOf(flip), ['setup', 'start', 'top', 'down', 'mistake']);
  assert.equal(farCard(row), 'bottom');
  assert.equal(farCard(flip), 'top');
  assert.deepEqual(sheetCards(flip), ['0 Set up', '1 Start', '2 Top', '3 Down', '✕ Torso twists to heave it']);
  assert.deepEqual(sheetCards(row), ['0 Set up', '1 Start', '2 Bottom', '3 Up', '✕ Torso twists to heave it']);
  assert.equal(badge(flip, 'down'), '3');
});

test('starts bottom: Top carries the up tempo, Down the down tempo, in captions and the sheet\'s words', () => {
  assert.equal(caption(flip, 'top'), 'Up in 1 s: pull your elbow back past your back.');
  assert.equal(caption(flip, 'down'), 'Down in 2 s: lower until your arm is long again.');
  assert.equal(caption(flip, 'start'), 'Arm long, back flat.');
  assert.deepEqual(steps(flip).map((s) => s.label), ['Set up', 'Start', 'Up in 1 s', 'How far', 'Down in 2 s', 'Each side', "Don't: torso twists to heave it"]);
  assert.equal(tempoLine(flip), 'Up 1 s, down 2 s');
  assert.equal(tempoLine(row), 'Down 2 s, up 1 s');
  assert.match(cardSvg(flip, 'top'), /aria-label="2, Top\./);
});

test('verbs: a card\'s verb and title replace Up/Down in its title, caption, tempo line and sheet label', () => {
  assert.equal(title(pull, 'top'), 'Pulled in');
  assert.equal(title(pull, 'down'), 'Arms out');
  assert.equal(caption(pull, 'top'), 'Pull in 1 s: pull your elbow back past your back.');
  assert.equal(caption(pull, 'down'), 'Arms out in 2 s: lower until your arm is long again.');
  assert.equal(tempoLine(pull), 'Pull 1 s, arms out 2 s');
  assert.ok(steps(pull).some((s) => s.label === 'Arms out in 2 s'));
  const lower = { ...row, cards: { ...row.cards, start: { ...row.cards.start, verb: 'lower' }, up: { ...row.cards.up, verb: 'row' } } };
  assert.equal(title(lower, 'up'), 'Row');
  assert.equal(caption(lower, 'up'), `Row in 1 s: ${row.up}`);
  assert.equal(steps(lower)[1].label, 'Lower in 2 s');
});

test('starts bottom: the looping rep goes start -> top over the up tempo, holds, then back over the down tempo', () => {
  const t = { down: 2, up: 1 };
  assert.equal(repPhase(t, 0, 'bottom'), 0);
  assert.equal(repPhase(t, 1.2, 'bottom'), 1, 'at the top after 1 s');
  assert.ok(Math.abs(repPhase(t, 0.5, 'bottom') - 0.5) < 1e-9);
  assert.ok(Math.abs(repPhase(t, 2.5, 'bottom') - 0.5) < 1e-9, 'halfway down 1 s into the 2 s lower');
  assert.equal(repPhase(t, 3.6, 'bottom'), 0);
  assert.equal(repPhase(t, 1), repPhase(t, 1, 'top'), 'default unchanged');
  assert.deepEqual(poseOf(flip, 1).arms.near.wrist, flip.cards.top.pose.arms.near.wrist, 'the rep frame 1 is the Top pose');
  assert.deepEqual(poseOf(flip, 0).arms.near.wrist, flip.cards.start.pose.arms.near.wrist);
  const dash = (p) => p.k === 'line' && p.dash && p.c === 'cyan' && p.pts[0][1] === 100;
  assert.ok(scene(flip, 0.9, { mode: 'demo' }).some(dash), 'the peak line shows near the top of the rep');
  assert.ok(scene(flip, 'top').some(dash) && !scene(flip, 'start').some(dash));
});

test('the picture label on today\'s list names the two thumbnails', () => {
  assert.equal(thumbLabel(row), '1 Start, 2 Bottom');
  assert.equal(thumbLabel(flip), '1 Start, 2 Top');
});

const bench = MOVES['db-bench'];
// the bench press with a Finish card: dumbbells to the chest, then the thighs, then sit up
const fin = { ...bench, cards: { ...bench.cards, finish: { pose: bench.cards.bottom.pose, cues: bench.cards.bottom.cues } } };

test('finish: an optional card after the rep and before the Don\'t, numbered 4, captioned with the move\'s finish words', () => {
  assert.deepEqual(cardsOf(fin), ['setup', 'start', 'bottom', 'up', 'finish', 'mistake']);
  assert.deepEqual(cardsOf(bench), CARDS, 'no finish card unless the move draws one');
  assert.equal(badge(fin, 'finish'), '4');
  assert.equal(title(fin, 'finish'), 'Finish');
  assert.equal(caption(fin, 'finish'), bench.finish);
  assert.deepEqual(sheetCards(fin).slice(4), ['4 Finish', '✕ Dumbbells drift over face']);
  assert.ok(!scene(fin, 'finish').some((p) => p.c === 'lime'), 'the set is over: no working muscle');
  assert.ok(scene(fin, 'finish').some((p) => p.k === 'text' && p.s === '4'));
  assert.deepEqual(cardsOf({ ...flip, cards: { ...flip.cards, finish: fin.cards.finish } }), ['setup', 'start', 'top', 'down', 'finish', 'mistake']);
  assert.deepEqual(steps(fin), steps(bench), 'the sheet already says how to finish');
});
