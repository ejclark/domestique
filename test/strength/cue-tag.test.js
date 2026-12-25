/** A guideline at its ring (cue-tag.js): readable, on the thing it names, for every lift there is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { filmFor } from '../../src/strength/film.js';
import { stepsOf, taughtIn } from '../../src/strength/teach.js';
import { EXERCISES } from '../../src/strength/library.js';
import { cueTag, noRing, partFor, twoLines, seenIn } from '../../src/strength/cue-tag.js';

const ROOM = [418, 394];
/** Every guideline of every lift: { ex, say, film, t: when it comes up, late: when it has got there, poses }. */
const every = Object.keys(EXERCISES).flatMap((ex) => {
  const film = filmFor(ex, { level: 1, room: 300 });
  const out = [];
  for (let t = 0; film && t < film.sec; t += 0.25) {
    const k = film.step(t);
    if (k < 0 || out.at(-1)?.k === k) continue;
    const poses = [];
    for (let s = t; film.step(s) === k; s += 0.5) poses.push(film.joints(s));
    out.push({ ex, k, say: stepsOf(ex)[k], own: taughtIn(ex)[k].on.length > 0, film, t, late: t + 0.5 * (poses.length - 1), poses });
  }
  return out;
});
const drawn = ({ ex, say, film, t, late, poses }) => cueTag(say, { ex, poses, box: film.box(t), room: ROOM, px: 23, since: t })(film.svg(late), late, film.joints(late));

test('Q: "What is that about?" every guideline that names a part of the body stands by a ring on it, whole on the screen', () => {
  assert.ok(every.length > 100, `${every.length} guidelines`);
  for (const c of every) {
    if (!c.own && !partFor(c.say, c.poses.at(-1))) continue; // about the whole move: main.js says it at the foot
    const svg = drawn(c);
    const rings = svg.match(/<circle [^>]*r="13" fill="none"/g) ?? [];
    assert.ok(rings.length >= 1, `${c.ex}, ${c.say}: a ring`);
    const [, words] = /<g class="st-cue".*?<text [^>]*>(.*?)<\/text><\/g><\/svg>$/.exec(svg) ?? [];
    assert.ok(words, `${c.ex}, ${c.say}: its words`);
    assert.equal(words.replace(/<\/tspan><tspan[^>]*>/g, ' ').replace(/<[^>]*>/g, ''), c.say);
    const { area } = seenIn(c.film.box(c.t), ROOM);
    for (const [, x, y] of words.matchAll(/x="([\d.-]+)" y="([\d.-]+)"/g)) assert.ok(x > area[0] && x < area[0] + area[2] && y > area[1] && y < area[1] + area[3], `${c.ex}, ${c.say}: inside the picture's room`);
  }
});

test('few guidelines are about no part of the body, and they are about the whole move', () => {
  const none = [...new Set(every.filter((c) => !c.own && !partFor(c.say, c.poses.at(-1))).map((c) => c.say))];
  assert.ok(none.length <= 5, none.join(' | '));
});

test('something else is being said: no ring is left without its words', () => {
  const c = every.find((x) => x.own);
  assert.match(c.film.svg(c.late), /r="13" fill="none"/);
  assert.doesNotMatch(noRing(c.film.svg(c.late)), /r="13" fill="none"/);
});

test('the words break in two even lines, and short ones not at all', () => {
  assert.deepEqual(twoLines('Lower beside your mid-chest'), ['Lower beside', 'your mid-chest']);
  assert.deepEqual(twoLines('Elbows high'), ['Elbows high']);
});
