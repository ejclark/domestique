/** The count leads the figure, and the figure is played back from frames drawn once: the two have to agree. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RepCount, repDrawn, repSec } from '../../src/strength/count.js';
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

test('Q: Which part of the rep am I in? One mark draws itself as the body moves, whole as the number goes up, at any number of reps', () => {
  for (const ex of ['bodyweight-squat', 'db-bench', 'db-row', 'db-curl'].filter(moveFor)) {
    const { tempo, starts } = moveFor(ex);
    for (const reps of [6, 13, 20, 30]) {
      const c = new RepCount({ ex, reps }, { now: 0, lead: 3 });
      let last = { n: 0, drawn: 0 };
      let ups = 0;
      for (let t = 3000; t < 3000 + reps * repSec(ex) * 1000; t += 100) {
        const v = c.view(t);
        const drawn = repDrawn(v, ex);
        const phase = repPhase(tempo, v.at, starts);
        assert.ok(Math.abs((drawn <= 0.5 ? 2 * drawn : 2 - 2 * drawn) - phase) < 1e-9, `${ex}, ${reps} reps: the mark is where the body is`);
        if (v.n > last.n) assert.ok(++ups && drawn > 0.98, `${ex}: rep ${v.n} is whole as it counts`);
        last = { n: v.n, drawn };
      }
      assert.equal(ups, reps);
      assert.deepEqual([c.view(9e6).n, repDrawn(c.view(9e6), ex)], [reps, 1]);
    }
  }
  assert.equal(repDrawn(new RepCount({ ex: 'db-bench', reps: 6 }, { now: 0 }).view(0), 'db-bench'), 0, 'nothing is drawn while they get in');
});
