import { test } from 'node:test';
import assert from 'node:assert/strict';
import { climbView, worth } from '../../../src/strength/finish/climb.js';
import { SHAPES, climbSvg, finishScene, layout, steps, topOf } from '../../../src/strength/finish/scene.js';
import { grew, starts } from '../../../src/strength/finish/grew.js';
import { forLifter, growthOf, WEEK_SETS, MONTHS3 } from '../../../src/strength/finish/growth.js';

// a made-up lifter
const DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 12);
const row = (day, lifts, more = {}) => ({ at: T0 + day * DAY, items: lifts.map(([ex, , , o = {}]) => ({ ex, slot: ex, low: 8, ...o })), log: lifts.flatMap(([ex, weight, reps]) => [].concat(reps).map((n) => ({ kind: 'work', ex, weight, reps: n }))), ...more });
const bench = (day, w, r, o) => row(day, [['db-bench', w, r, o]]);
const pct = (rows) => climbView(rows).points.map((p) => Math.round(p.more * 100));

test('How much more am I lifting than on day one? Pounds and reps on one scale', () => {
  assert.equal(worth({ load: 'each' }, { weight: 30, reps: 15 }), 45);
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 30, 12), bench(6, 35, 10)]), [0, 5, 17]);
});

test('the very first workout is the start: no gain, and it says it is the first', () => {
  const v = climbView([bench(0, 30, 10)]);
  assert.equal(v.first, true); assert.equal(v.more, 0); assert.equal(v.points.length, 1);
  assert.deepEqual([climbView([]).points, climbView([]).first], [[], false]);
});

test('one bad day holds level; two in a row go down', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 35, 10), bench(6, 30, 10), bench(9, 30, 10)]), [0, 17, 17, 0]);
});

test('another day of the week with other lifts neither lifts nor sinks the line', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 35, 10), row(4, [['goblet-squat', 25, 10]]), row(7, [['goblet-squat', 25, 10]])]), [0, 17, 17, 17]);
});

test('a lift swapped for another goes on from where it stood, though the weights don’t compare', () => {
  const rows = [bench(0, 30, 10), bench(3, 35, 10), row(6, [['ez-floor-press', 60, 10, { slot: 'db-bench' }]]), row(9, [['ez-floor-press', 66, 10, { slot: 'db-bench' }]])];
  assert.deepEqual(pct(rows), [0, 17, 17, 28]);
});

test('light on purpose, thrown away or with no sets kept: not counted', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 15, 10, { light: true }), { ...bench(4, 90, 10), discarded: true }, { at: T0 + 5 * DAY }]), [0]);
});

test('weeks away are marked as away, and the line neither falls nor climbs across them', () => {
  const v = climbView([bench(0, 30, 10), bench(3, 35, 10), bench(24, 35, 10)]);
  assert.deepEqual(v.points.map((p) => p.away), [false, false, true]);
  assert.equal(v.points[2].more, v.points[1].more);
});

test('a lift with no weight counts its reps, and another band is another lift', () => {
  assert.deepEqual(pct([row(0, [['bodyweight-squat', null, 15]]), row(3, [['bodyweight-squat', null, 30]])]), [0, 33]);
  assert.deepEqual(pct([row(0, [['band-row', 1, 15]]), row(3, [['band-row', 2, 12]])]), [0, 0]);
});

test('nothing saved is changed by looking', () => {
  const rows = [bench(3, 35, 10), bench(0, 30, 10)], was = JSON.stringify(rows);
  climbView(rows); growthOf(rows);
  assert.equal(JSON.stringify(rows), was);
});

test('How far has he grown? Every muscle from 0 to 1, by the sets saved for it', () => {
  const week = (w) => [0, 2].map((d) => bench(w * 7 + d, 30, [10, 10, 10, 10, 10]));
  const full = Array.from({ length: MONTHS3 }, (_, w) => week(w)).flat();
  assert.equal(growthOf([]).chest, 0);
  assert.ok(Math.abs(growthOf(week(0)).chest - 1 / MONTHS3) < 1e-9);
  assert.ok(Math.abs(growthOf(full).chest - 1) < 1e-9);
  assert.equal(growthOf(full).quads, 0);
  assert.ok(Math.abs(growthOf(full).triceps - 0.5) < 1e-9, 'what helps gets half');
});

test('a huge week counts as one full week, and nothing goes past 1', () => {
  assert.ok(Math.abs(growthOf([bench(0, 30, Array(60).fill(10))]).chest - 1 / MONTHS3) < 1e-9);
  assert.equal(growthOf(Array.from({ length: 40 }, (_, w) => bench(w * 7, 30, Array(WEEK_SETS).fill(10)))).chest, 1);
});

test('time off stops him growing and never shrinks him', () => {
  const rows = [bench(0, 30, [10, 10, 10]), bench(7, 30, [10, 10, 10]), bench(60, 20, [8])];
  const at = rows.map((_, i) => growthOf(rows.slice(0, i + 1)).chest);
  assert.ok(at[0] < at[1] && at[1] < at[2]);
});

test('the 3D lifter gets every group he has, and nothing outside 0 to 1', () => {
  const g = forLifter(growthOf([bench(0, 30, [10, 10, 10])]));
  for (const m of ['chest', 'shoulders', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'back', 'lower-back', 'core', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves']) assert.ok(g[m] >= 0 && g[m] <= 1, m);
});

test('the page: one scale from January to February, ending where he stands', () => {
  assert.equal(topOf(0), 40); assert.equal(topOf(0.06), topOf(0.33)); assert.equal(topOf(0.55), 60);
  const end = T0 + 62 * DAY, v = climbView([bench(0, 30, 10), bench(20, 35, 10)]), l = layout(v, end);
  assert.ok(l.now > l.then && l.now < l.x(end)); assert.ok(l.y(0.1) < l.y(0));
  const draw = (rows) => finishScene({ view: climbView(rows), end, name: 'A <day>', grown: [], next: null, body: { then: 'x', now: 'y' } });
  assert.match(draw([bench(0, 30, 10), bench(20, 35, 10)]), /Lifting about 17% more/);
  assert.match(draw([bench(0, 30, 10)]), /Day one is in/); assert.doesNotMatch(draw([bench(0, 30, 10)]), /%/);
  assert.match(draw([bench(0, 30, 10), bench(3, 30, 10)]), /2 workouts in.*about level with day one/);
  assert.match(draw([bench(0, 30, 10), bench(30, 35, 10)]), /Good to see you back/);
  assert.match(draw([bench(0, 30, 10)]), /A &lt;day&gt;/);
});

test('What grew most? The weight when it went up, day one to today', () => {
  assert.deepEqual(grew([bench(0, 20, 10), bench(3, 25, 10), bench(6, 30, 9)]), [{ ex: 'db-bench', unit: 'lb', from: 20, to: 30 }]);
  assert.deepEqual(grew([bench(0, 20, 10), bench(3, 20, 12)]), [{ ex: 'db-bench', unit: 'reps', from: 10, to: 12 }], 'the reps when it did not');
  assert.deepEqual(grew([bench(0, 20, 10), bench(3, 20, 11)]), [], 'one rep more is a good day, not growth');
  assert.deepEqual(grew([bench(0, 20, 10)]), [], 'nothing to hold a first day against');
});

test('a try at a heavier dumbbell doesn’t count, nor a first time that was light on purpose', () => {
  assert.deepEqual(grew([bench(0, 20, 12), bench(3, 40, 2)]), []);
  assert.deepEqual(grew([bench(0, 10, 12, { light: true }), bench(3, 20, 12)]), []);
});

test('the most grown first, one for each part of the body, three at most', () => {
  const all = (d, k) => row(d, [['db-bench', 20 * k, 10], ['incline-press', 20 * k * k, 10], ['cs-row', 30, k > 1 ? 14 : 10], ['rdl', 20 + 5 * k, 10], ['curl', 10 + 5 * k, 10]]);
  assert.deepEqual(grew([all(0, 1), all(3, 2)]).map((l) => l.ex), ['incline-press', 'curl', 'rdl']);
});

test('a first day shows where he starts: a weight each, and no arrow', () => {
  assert.deepEqual(starts(bench(0, 20, 10)), [{ ex: 'db-bench', unit: 'lb', from: 20, to: null }]);
  const svg = finishScene({ view: climbView([bench(0, 20, 10)]), end: T0 + 60 * DAY, name: 'Easy day', grown: [{ name: 'Bench press', unit: 'lb', from: 20, to: null }], next: null, body: { then: '', now: '' } });
  assert.doesNotMatch(svg, /→/); assert.match(svg, /Day one is in/);
});

test('What is each step? One workout: as many steps as workouts, all one width, none in the weeks away', () => {
  const v = climbView([0, 1, 3, 4, 7, 8, 40, 41].map((d, i) => bench(d, 20 + i, 10))), all = steps(v, T0 + 60 * DAY);
  assert.equal(all.length, 8);
  assert.ok(all.every((s, i) => !i || s.from >= all[i - 1].to - 0.01), 'none covers another');
  assert.equal(new Set(all.slice(0, 6).map((s) => Math.round(s.to - s.from))).size, 1);
  assert.ok(all[6].from - all[5].to > 200, 'the weeks away stay open');
  assert.match(finishScene({ view: v, end: T0 + 60 * DAY, name: 'x', grown: [], next: null, body: { then: '', now: '' } }), /8 workouts, a step each/);
});

test('Is every word on the finish whole, and off the lifter, whatever the day and the number? Three digits too', () => {
  const end = T0 + 62 * DAY, view = (day, more) => ({ first: false, more, points: [{ at: T0, more: 0, away: false }, { at: T0 + day * DAY, more, away: false }] });
  const grown = [{ name: 'Single-leg Romanian deadlift', unit: 'lb', from: 100, to: 105 }, { name: 'Incline press', unit: 'reps', from: 10, to: 12 }, { name: 'Bulgarian split squat', unit: 'lb', from: 100, to: 125 }];
  for (const [shape, g] of Object.entries(SHAPES)) for (let day = 1; day <= 62; day += 1) for (const more of [0.02, 0.18, 0.99, 1.08, 2.5]) {
    const d = { view: view(day, more), end, name: 'x', grown, ahead: [], next: null, body: { then: '', now: '' } }, svg = climbSvg(d, shape), said = `${shape}, day ${day}, ${more}`;
    const words = [...svg.matchAll(/<text x="([-\d.]+)" y="(\d+)" font-size="([\d.]+)"[^>]*text-anchor="(\w+)" font-family="(\w+)[^>]*>(.*?)<\/text>/g)].map(([, x, y, size, anchor, face, s]) => {
      const n = s.replace(/<tspan[^>]*>|<\/tspan>/g, '').length, w = n * size * (face === 'Space' ? 0.515 : 0.46), x0 = +x - (anchor === 'end' ? w : anchor === 'middle' ? w / 2 : 0); // as wide as they really come out (Space Grotesk 700, Manrope 600)
      return { s, y: +y, size: +size, x0, x1: x0 + w };
    });
    const big = words.find((w) => w.s.startsWith('Lifting about')), { now, y } = layout(d.view, end, g), half = (g.man * 440) / 1800, head = y(more) - g.man;
    assert.ok(big.size >= (shape === 'wide' ? 56 : 50), `${said}: the number is ${big.size} high`);
    for (const w of words) assert.ok(w.x0 >= 0 && w.x1 <= g.w, `${said}: "${w.s}" runs off the picture, ${Math.round(w.x0)} to ${Math.round(w.x1)}`);
    for (const w of words.filter((v) => v.y < 300 && !v.s.startsWith('+') && v.y > head)) assert.ok(w.x1 < now - half || w.x0 > now + half, `${said}: "${w.s}" lies over him`);
  }
});
