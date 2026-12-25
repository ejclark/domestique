/** The count leads the figure, and the figure is played back from frames drawn once: the two have to agree. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RepCount } from '../../src/strength/count.js';
import { figureNow } from '../../src/strength/teach.js';
import { cardSvg, repBox, repPhase } from '../../src/strength/card.js';
import { moveFor } from '../../src/strength/technique.js';

const move = moveFor('bodyweight-squat');
const draw = (w) => cardSvg(move, w.at, { mode: 'demo', ring: w.ring, box: repBox(move), sec: w.sec });

test('Q: Is every rep of a set the same picture at the same moment? Counted reps are played back, rings and all', () => {
  const c = new RepCount({ ex: move.id, reps: 5 }, { now: 0, lead: 3 });
  const look = (t) => figureNow(move, c.view(t), { level: 1 });
  const rep = c.rep * 1000;
  for (const into of [0.1, 0.4, 0.5, 0.9]) {
    const [a, b] = [look(3000 + into * rep), look(3000 + (2 + into) * rep)];
    assert.ok(Math.abs(a.at - repPhase(move.tempo, a.sec, move.starts)) < 1e-9, 'the count and the loop are at one place in the rep');
    assert.equal(draw(a), draw(b), `${into} of the way through`);
  }
});

test('Q: While I watch first, slowly, is it drawn for that moment? A stop at an end is not mistaken for the loop', () => {
  const c = new RepCount({ ex: move.id, reps: 5 }, { now: 0, lead: 12 });
  const w = figureNow(move, c.view(1000), { level: 1 });
  assert.equal(w.phase(w.sec), w.at, 'the slow rep has a pace of its own');
  const plain = cardSvg(move, 0, { mode: 'demo', ring: [], box: repBox(move), sec: 0 });
  assert.notEqual(cardSvg(move, 0, { mode: 'demo', ring: ['foot'], box: repBox(move), sec: 0 }), plain, 'a ringed start is not the plain one');
});
