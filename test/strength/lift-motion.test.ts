// The check that watches every moving figure (tools/e2e/lift-motion.mts): what it calls a jump, and how slow it holds the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FigureClock } from '../../src/strength/figure-clock.ts';
import { jumps, slowing } from '../../tools/e2e/lift-motion.mts';
import { madeUp } from '../../tools/types/made-up.mts';

/** Pictures: each [ms waited, ms the figure moved on]. */
const film = (...steps: number[][]): [number, string, number][] => { let at = 0, t = 0; return [[0, 'row', 0], ...steps.map(([gap, by]): [number, string, number] => [at += gap, 'row', (t += by) / 1000])]; };
const steady = Array.from({ length: 10 }, () => [40, 40]);
const slow = Array.from({ length: 5 }, () => [240, 40]);

test('a stall that is made up afterwards is a jump, and so is going back', () => {
  assert.deepEqual(jumps(film(...steady, [700, 40], ...steady)).bad, []);
  assert.match(jumps(film(...steady, [700, 700], ...steady)).bad[0], /jumps 700 ms/);
  assert.match(jumps(film(...steady, [40, 300])).bad[0], /jumps 300 ms/, 'racing to catch up');
  assert.match(jumps(film(...steady, [40, -20])).bad[0], /goes back 20 ms/);
});
test('a machine that draws every picture slowly keeps the pace, and only that', () => {
  assert.deepEqual(jumps(film(...slow, [246, 246], [240, 240])).bad, []);
  assert.match(jumps(film(...slow, [246, 500])).bad[0], /jumps 500 ms/, 'further than it waited');
  assert.match(jumps(film(...slow, [700, 700])).bad[0], /jumps 700 ms/, 'a stall of its own among slow pictures');
  assert.match(jumps(film(...slow.slice(2), [246, 246])).bad[0], /jumps 246 ms/, 'too soon to know');
});
test('a film that was slow before the watching began keeps the pace, and what went before is not judged', () => {
  const seen = film(...slow, [245, 245], [400, 400], [240, 240], [40, 40], [40, 300]);
  assert.match(jumps(seen.slice(3)).bad[0], /jumps 245 ms/, 'the first pictures left out: a right step looks like a jump');
  assert.deepEqual(jumps(madeUp(seen), 3).bad.map((b) => b.split(' at ')[0]), ['row jumps 300 ms'], 'and only the real one is one');
  const next = film(...slow, [245, 40]).concat([[1700, 'curl', 0], [1945, 'curl', 0.245]]);
  assert.match(jumps(next).bad[0], /curl jumps 245 ms/, 'another film starts over');
});
/** 60 pictures of about `each` ms, moved on by `clock` and seen up to `late` ms after it read the time. */
function watched(random, each, late, clock) {
  const seen = [];
  let timer = 250 * random(); // the page's own, four a second (main.ts, loop)
  for (let k = 0, at = 0, t = 0; k < 60; k += 1) {
    const gap = each + (random() - 0.5) * 50;
    for (; timer < at + gap; timer += 250) if (timer > at) clock.check(timer);
    at += gap;
    t += clock.frame(at);
    seen.push([at + random() * late, 'row', t / 1000]);
  }
  return seen;
}
test('the figure and its watcher read the time a few ms apart: no right step is called a jump, up to 190 ms a picture', () => {
  let n = 1; const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const each of [60, 100, 125, 135, 150, 170, 190]) for (let run = 0; run < 200; run += 1) {
    assert.deepEqual(jumps(watched(random, each, 15, new FigureClock())).bad, [], `pictures of about ${each} ms, run ${run}`);
  }
});
/** The same with the page kept busy 700 ms now and then: its timers run late, one of them right after, in the middle of a picture. */
function busy(random, each, late, clock) {
  const seen = [];
  let timer = 250 * random(), next = 2000;
  for (let at = 0, t = 0; at < 30000;) {
    let gap = Math.max(16, each + (random() - 0.5) * 60), stuck = 0;
    if (at > next) { next += 2000; stuck = 700; gap += stuck; if (timer <= at + stuck) { clock.check(at + stuck); timer = at + stuck + 250; } }
    for (; timer < at + gap; timer += 250) if (timer > at + stuck) clock.check(timer);
    at += gap;
    t += clock.frame(at);
    seen.push([at + random() * late, 'row', t / 1000]);
  }
  return seen;
}
test('a picture looked at twice while it is waited for is still one slow picture: the pace never comes back one early', () => {
  let n = 1; const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const each of [90, 110, 125, 135, 150, 170, 190]) for (let run = 0; run < 100; run += 1) {
    assert.deepEqual(jumps(busy(random, each, 15, new FigureClock())).bad, [], `pictures of about ${each} ms, run ${run}`);
  }
});
test('no pictures at all (another window over the page): the count goes on, and a whole set never ends up at five', () => {
  for (const every of [250, 200, 1000]) {
    let lost = 0;
    const clock = new FigureClock((ms) => { lost += ms; });
    clock.frame(0);
    for (let at = every; at <= 47000; at += every) clock.check(at);
    assert.ok(lost < 6000 && lost <= 5 * every, `a look every ${every} ms: ${lost} ms left out of 47 s`);
    clock.frame(47000);
    assert.ok(clock.last === 47000);
  }
});
test('close to the limit a real jump is still one', () => {
  const quick = Array.from({ length: 8 }, () => [115, 115]), close = [[128, 128], [135, 40], [129, 129], [140, 40], [128, 128]];
  assert.match(jumps(film(...quick, [200, 200])).bad[0], /jumps 200 ms/, 'after pictures that were never slow');
  assert.match(jumps(film(...close, [140, 300])).bad[0], /jumps 300 ms/, 'further than it waited');
  assert.match(jumps(film(...close, [700, 700])).bad[0], /jumps 700 ms/, 'a stall made up afterwards');
});
test('a page that hardly draws is slowed less, and one that draws freely is slowed again, never past four times', () => {
  assert.equal(slowing(4, 8), 2); // GitHub's slow machine, Dec 25: four a second
  assert.equal(slowing(1, 3), 1);
  assert.equal(slowing(4, 36), 4);
  assert.equal(slowing(2, 36), 3);
  assert.equal(slowing(3, 20), 3);
});
