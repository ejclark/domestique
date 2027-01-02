/**
 * The body map on the lifting page: the questions a lifter asks it, written before the build. The owner's asks
 * (Dec 22): "select the muscle group ... to kind of target an area that I want to work", "nudge me towards the groups
 * that I'm not hitting", tap the text buttons and the body itself, "we can favor simplicity first".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, bodyView, bodyText, areaWorkout, setsByArea } from '../../src/strength/areas.ts';
import { plannedLifts, sessionLifts } from '../../src/strength/summary.ts';
import { areaAt, bodySvg } from '../../src/strength/body-map.ts';
import { DAYS, SPLITS, SHORT_MIN, fitMinutes, nextDay, resolveDay } from '../../src/strength/program.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { buildSteps } from '../../src/strength/planner.ts';

const H = 3600e3;
const NOW = new Date(2026, 11, 25, 9).getTime(); // a Friday, 9 AM on this phone
const base = { days: 3, kit: DEFAULT_KIT, lifts: {}, superset: true, startAt: NOW - 14 * 24 * H, now: NOW };
/** A program day done in full, hoursAgo, less the lifts skipped; as main.ts saves it. */
const day = (id, hoursAgo, skip = []) => ({ dayId: id, at: NOW - hoursAgo * H, coached: true, lifts: DAYS[id].items.map((it) => ({ ex: it.ex, name: EXERCISES[it.ex].name, done: skip.includes(it.ex) ? 0 : it.sets, sets: '' })) });
const extra = (ex, sets, hoursAgo) => ({ dayId: null, at: NOW - hoursAgo * H, coached: true, lifts: [{ ex, name: EXERCISES[ex].name, done: sets, sets: '' }] });
const see = (sessions, more = {}) => bodyView({ ...base, sessions, ...more });

test('"Which part have I been skipping?" The area furthest behind its share of the plan, not the one with the fewest sets', () => {
  assert.equal(see([day('f3a', 100), day('f3b', 52), day('f3c', 4)]).nudge, null, 'a whole week as planned: nothing is behind, so it says nothing');
  for (const id of SPLITS[3].days) assert.equal(see([day(id, 60)]).nudge, null, `${id} done as planned is no reason to nudge, though back always has fewer sets than arms`);
  assert.equal(see([day('f3a', 100, ['row']), day('f3b', 52, ['cs-row'])]).nudge, 'back', 'the rows left out twice');
  assert.equal(see([day('f3a', 100, ['row']), day('f3b', 52, ['cs-row']), extra('ez-curl', 6, 30)]).nudge, 'back', 'extra curls do not hide it');
  assert.equal(see([day('f3a', 100), day('f3b', 52), day('f3c', 30), extra('ez-curl', 9, 28)]).nudge, null, 'and extra curls on a full week make nothing else look behind');
});

test('nothing logged yet: no nudge and no scolding, just what the map is for', () => {
  const v = see([]);
  assert.equal(v.nudge, null);
  assert.match(bodyText(v), /Tap a part of the body to pick what to work/);
  assert.doesNotMatch(JSON.stringify(v), /missed|behind|neglect|should have|skipp/i);
  assert.doesNotMatch(bodyText(see([day('f3a', 100, ['row'])])), /missed|neglect|should have|skipp/i);
});

test('an area worked today or yesterday is never the nudge, and says when it was worked', () => {
  const v = see([extra('ez-curl', 9, 60), extra('row', 1, 20)]);
  assert.equal(v.areas.back.worked, 'yesterday');
  assert.notEqual(v.nudge, 'back');
  assert.match(bodyText(v, 'back'), /You worked this yesterday/);
  assert.doesNotMatch(bodyText(v, 'back'), /tired|recover/i, 'a fact, not a verdict: nothing here measures tiredness');
  assert.equal(see([extra('row', 3, 2)]).areas.back.worked, 'today');
});

test('today and yesterday go by the days of lifting, which end at 3 at night, not by 24 hours', () => {
  const at = (h, m, back) => new Date(2026, 11, 25 - back, h, m).getTime();
  const when = (t) => see([{ ...extra('row', 3, 0), at: t }]).areas.back.worked;
  assert.deepEqual([at(3, 0, 0), at(8, 59, 0), at(2, 59, 0), at(23, 59, 1), at(3, 0, 1), at(2, 59, 1), at(23, 59, 2)].map(when), ['today', 'today', 'yesterday', 'yesterday', 'yesterday', null, null]);
  assert.equal(see([extra('ez-curl', 3, 20)]).areas.back.worked, null, 'curls are not a day of back work');
  assert.equal(see([extra('row', 3, 20)]).areas.arms.worked, null, 'helping with a row is not a day of arm work');
});

test('how far behind is behind: a third of a week late says nothing, two thirds does; and seven days means seven', () => {
  const week = (skip) => see([day('f3a', 130, skip), day('f3b', 100, skip), day('f3c', 60)]);
  assert.equal(week(['row']).nudge, null, 'back at 6 of 9');
  assert.equal(week(['row', 'cs-row']).nudge, 'back', 'back at 3 of 9');
  assert.equal(setsByArea([extra('row', 3, 7 * 24 + 1)], NOW).back, 0);
  assert.equal(setsByArea([extra('row', 3, 7 * 24 - 1)], NOW).back, 3);
});

test('short days done as planned are not behind either', () => {
  for (const days of [2, 3, 4]) {
    const done = SPLITS[days].days.map((id, i) => ({ dayId: id, at: NOW - (60 + i * 25) * H, coached: false, lifts: plannedLifts(fitMinutes(resolveDay(id, { kit: DEFAULT_KIT }), SHORT_MIN, DEFAULT_KIT)) }));
    assert.equal(see(done, { days, short: true }).nudge, null, `${days} short days`);
  }
});

test('the words and shares at their edges', () => {
  const v = see([extra('split-squat', 9, 60), extra('row', 3, 60), extra('db-bench', 9, 60)]);
  assert.equal(v.areas.chest.share, 1);
  assert.equal(see([extra('db-bench', 20, 60)]).areas.chest.share, 1, 'extra sets never count past the plan');
  assert.match(bodyText(v, 'back'), /^Back\. 3 of 9 planned sets in the last 7 days\.$/m);
  const n = see([day('f3a', 100, ['row']), day('f3b', 52, ['cs-row'])]);
  assert.match(bodyText(n), /^Pick what to work\. Next to fill in: back$/m);
  assert.match(bodyText(n), /^Back: 0 of 9 planned sets \(lit\)$/m);
  assert.doesNotMatch(bodyText(n), /Chest: .*\(lit\)/);
  assert.match(bodyText(n, 'back'), /^Back is next to fill in\. /m);
  assert.match(bodyText(n, 'back'), /^\[Button\] Start, 12 min: One-arm dumbbell row$/m);
  assert.match(bodyText(n, 'back'), /^\[Button\] Start both, 19 min: One-arm dumbbell row \+ Chest-supported row/m);
  assert.match(bodyText(see([extra('row', 3, 60)]), 'arms'), /^Arms\. 2 of 21 planned sets/m, '1.5 sets of help reads as 2');
  assert.match(bodyText(see([day('f3a', 100), day('f3b', 52), day('f3c', 30)])), /Even over the last 7 days/);
});

test('a compound lift comes first where the area has one, and straight sets take the longer time', () => {
  const o = see([]).options;
  for (const a of ['back', 'shoulders', 'chest', 'legs']) assert.equal(EXERCISES[o[a][0].items[0].ex].kind, 'compound', a);
  assert.equal(o.arms[1].minutes, 13);
  assert.equal(o.back[1].minutes, 19, 'two back lifts are never alternated: one is no rest for the other');
  assert.ok(!buildSteps(areaWorkout(see([]), 'back', 2), { superset: true, kit: DEFAULT_KIT }).some((s) => s.pair));
  assert.ok(buildSteps(areaWorkout(see([]), 'arms', 2), { superset: true, kit: DEFAULT_KIT }).some((s) => s.pair === 'B'));
  assert.equal(see([], { superset: false }).options.arms[1].minutes, 16);
});

test('"What counts?" Sets saved in the last seven days; a helper counts half; skipped lifts count nothing', () => {
  const s = setsByArea([extra('row', 3, 24), extra('row', 3, 24 * 8), day('f3a', 48, DAYS.f3a.items.map((i) => i.ex))], NOW);
  assert.equal(s.back, 3);
  assert.equal(s.arms, 1.5, 'the row works the biceps at half');
  assert.equal(s.legs, 0);
});

test('sessions saved before the map still count: lifts by name, sets from "3 × 10, 10, 9 at ..."', () => {
  const old = { dayId: 'f3a', at: NOW - 30 * H, coached: true, lifts: [{ name: 'One-arm dumbbell row', sets: '3 × 10, 10, 9 at 20 lb dumbbell', nextText: '' }, { name: 'Dumbbell bench press', sets: 'not done' }, { name: 'A lift we renamed', sets: '3 × 8, 8, 8 at 5 lb' }] };
  const s = setsByArea([old, { dayId: 'f3b', at: NOW - 5 * H, coached: false, setsDone: 0, minutes: 0 }], NOW);
  assert.equal(s.back, 6, 'the row, and the marked day\'s own chest-supported row');
  assert.equal(setsByArea([old], NOW).chest, 0);
});

test('"I did it without the coach" counts the day\'s lifts as planned, and says so', () => {
  const lifts = plannedLifts(resolveDay('f3a', { kit: DEFAULT_KIT }));
  assert.equal(setsByArea([{ dayId: 'f3a', at: NOW, coached: false, lifts }], NOW).back, 3);
  assert.equal(lifts[0].sets, '3 planned');
  assert.deepEqual(sessionLifts({ lifts: [{ ex: 'row', name: 'Row', done: 2, planned: 3, sets: '2 × 10, 9 at 20 lb', nextText: 'n', rir: null }] }), [{ ex: 'row', name: 'Row', done: 2, sets: '2 × 10, 9 at 20 lb', nextText: 'n' }]);
});

test('"I want to work my ..." every area gives one lift or two his gear can do, two different muscles where the area has them, with minutes', () => {
  for (const days of [2, 3, 4]) for (const area of Object.keys(AREAS)) {
    const o = see([], { days }).options[area];
    assert.equal(o.length, 2, `${area}, ${days} days`);
    const [one, two] = o;
    assert.deepEqual([one.items.length, two.items.length], [1, 2]);
    assert.equal(new Set(two.items.map((i) => i.ex)).size, 2);
    for (const it of two.items) {
      assert.ok(EXERCISES[it.ex].muscles.some((m) => AREAS[area].muscles.includes(m)), `${it.ex} works ${area}`);
      assert.ok(EXERCISES[it.ex].kit.every((k) => DEFAULT_KIT[k]), `${it.ex} fits the kit`);
    }
    assert.ok(one.minutes >= (area === 'core' ? 3 : 4) && one.minutes <= 15 && two.minutes > one.minutes && two.minutes <= 26, `${area}: ${one.minutes}, ${two.minutes} min`);
  }
  const arms = see([]).options.arms[1].items.map((i) => EXERCISES[i.ex].muscles[0]);
  assert.deepEqual([...arms].sort(), ['biceps', 'triceps']);
});

test('a picked area runs through the coach like any workout, with his own numbers, and leaves the program\'s next day alone', () => {
  const v = see([], { lifts: { row: { weight: 35, reps: 11 }, 'cs-row': { weight: 30, reps: 9 } } });
  const w = areaWorkout(v, 'back', 2);
  assert.equal(w.name, 'Back');
  assert.ok(buildSteps(w, { superset: true, kit: DEFAULT_KIT }).filter((s) => s.kind === 'work').length >= 6);
  assert.deepEqual(w.items.map((i) => i.weight).sort(), [30, 35]);
  assert.equal(nextDay(3, [extra('row', 3, 1), day('f3a', 40)]), 'f3b', 'the back on its own is not a program day');
});

test('"What about my core?" It has two lifts of its own; where the week gives it none it says extra, and never nags', () => {
  assert.deepEqual(Object.keys(AREAS), ['back', 'shoulders', 'chest', 'arms', 'core', 'legs']);
  const v = see([day('f3a', 100), day('f3b', 52), day('f3c', 30)]);
  assert.match(bodyText(v, 'core'), /^Core\. Not part of your week: extra, whenever you like\.$/m);
  assert.match(bodyText(v, 'core'), /^Core: extra$/m);
  assert.match(bodyText(v, 'core'), /\[Button\] Start both, \d+ min: Dead bug \+ Reverse crunch/);
  assert.equal(v.nudge, null);
  assert.match(bodyText(see([], { days: 4 }), 'core'), /^Core\. 0 of 2 planned sets in the last 7 days\.$/m);
});

// Thumb points on the figure (its own 200-wide units): what each must pick. From the tappable sketch he said "feels right" to.
const PTS = { shoulders: [[55, 86], [145, 86], [40, 92]], arms: [[49, 120], [151, 120], [32, 196], [60, 125], [43, 160]], legs: [[80, 215], [100, 230], [120, 300], [100, 350], [81, 265]] };
const MID = { behind: { back: [[100, 80], [85, 120], [100, 155]] }, front: { chest: [[82, 92], [100, 90], [118, 100]], core: [[100, 135], [88, 150]] } };
test('a thumb anywhere on the body picks the nearest area, front and back: gaps, hands and edges too', () => {
  for (const side of ['front', 'behind']) for (const [area, pts] of Object.entries<number[][]>({ ...PTS, ...MID[side] })) for (const [x, y] of pts) assert.equal(areaAt(x, y, side), area, `${side} ${x},${y}`);
  for (let x = 0; x <= 200; x += 5) for (let y = 0; y <= 364; y += 5) for (const side of ['front', 'behind']) assert.ok(areaAt(x, y, side), 'never nowhere');
});

test('the picture: cyan is the picked area or the nudge, brighter means more of its share is done, and it says so in words', () => {
  const v = see([day('f3a', 100, ['row']), day('f3b', 52, ['cs-row'])]);
  const svg = bodySvg(v, { side: 'behind', picked: 'back' });
  assert.match(svg, /data-m="back" data-tone="aim"/);
  assert.match(svg, /data-m="legs" data-tone="(some|full)"/);
  assert.match(svg, /class="st-bm-ring"/);
  assert.equal(svg.match(/data-tone="aim"/g).length, 1, 'one area is lit, once');
  assert.match(bodySvg(v, { side: 'front' }), /data-m="chest" data-tone="(some|full)"/);
  assert.doesNotMatch(bodySvg(v, { side: 'front' }), /st-bm-ring/, 'a nudge is lit, only a pick is ringed');
  assert.match(svg, /Back 0% of its week, .*Chest (\d+)% of its week/);
  const full = see([day('f3a', 130), day('f3b', 100), day('f3c', 60)]);
  assert.match(bodySvg(full), /data-m="chest" data-tone="full"/);
  assert.match(bodySvg(see([extra('db-bench', 1, 60)]), { picked: 'back' }), /data-m="chest" data-tone="some"/);
  assert.match(svg, /role="img" aria-label="Your body from behind\. Lit: back\./);
  assert.match(bodySvg(see([]), { side: 'front' }), /data-m="chest" data-tone="none"/);
  assert.doesNotMatch(svg, /#[0-9a-f]{3,6}\b/i, 'colours come from the theme, so day and night both work');
});
