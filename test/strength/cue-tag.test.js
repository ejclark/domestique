/** A guideline's ring (cue-tag.js): on the thing its words name, for every lift there is. The words have the line under the floor. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { filmFor } from '../../src/strength/film.js';
import { stepsOf } from '../../src/strength/teach.js';
import { EXERCISES } from '../../src/strength/library.js';
import { ringOn, noRing } from '../../src/strength/cue-tag.js';

const rings = (svg) => [...svg.matchAll(/<circle [^>]*cx="([\d.-]+)" cy="([\d.-]+)" r="13" fill="none"/g)].map((m) => [Number(m[1]), Number(m[2])]);
/** Every guideline of every lift, where the figure has stopped for it. */
const every = Object.keys(EXERCISES).flatMap((ex) => {
  const film = filmFor(ex, { level: 1, room: 300 });
  const out = [];
  for (let t = 0; film && t < film.sec; t += 0.1) {
    const k = film.step(t);
    if (k < 0) continue;
    if (out.at(-1)?.k !== k) out.push({ ex, k, say: stepsOf(ex)[k], film, from: t });
    out.at(-1).t = t - 0.5;
  }
  return out;
});
const drawn = ({ say, film, t, from }) => ringOn(film.svg(t), say, film.joints(t), t - from);

test('Q: "What is that about?" every guideline that names a part of the body has one ring on it, and few name none', () => {
  assert.ok(every.length > 100, `${every.length} guidelines`);
  const none = new Set();
  for (const c of every) {
    const n = rings(drawn(c)).length;
    assert.ok(n <= 2, `${c.ex}, ${c.say}: ${n} rings`); // two hands, two feet
    if (!n) none.add(c.say);
  }
  assert.ok(none.size <= 5, [...none].join(' | '));
});

test('Q: "Breathe where?" the breath has its ring on the trunk, between the shoulder and the waist, from every side', () => {
  const breaths = every.filter((c) => /^Breathe out/.test(c.say));
  assert.equal(breaths.length, new Set(every.map((c) => c.ex)).size, 'one a lift');
  for (const c of breaths) {
    const [[x, y]] = rings(drawn(c));
    const { shoulder: a, mid: b } = c.film.joints(c.t);
    assert.ok(Math.abs(Math.hypot(x - a[0], y - a[1]) + Math.hypot(x - b[0], y - b[1]) - Math.hypot(a[0] - b[0], a[1] - b[1])) < 0.3, c.ex);
  }
});

test('something else is being said: no ring is left without its words', () => {
  const c = every.find((x) => rings(x.film.svg(x.t)).length);
  assert.deepEqual(rings(noRing(c.film.svg(c.t))), []);
});
