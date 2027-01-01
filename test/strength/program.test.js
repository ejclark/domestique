/**
 * The program for the home kit: every lift doable with it, about 10 hard
 * sets per muscle a week, sessions that fit the time, variety on a fixed
 * clock, and a short-day version that keeps the main lifts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES, hasKit } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { planMin } from '../../src/strength/pace.js';
import { DAYS, SPLITS, MUSCLES, ROTATION, BLOCK_WEEKS, resolveDay, nextDay, weeklySets, weekInfo, fitMinutes, rotate } from '../../src/strength/program.js';

const kit = DEFAULT_KIT;
const week = (n, block = 1) => SPLITS[n].days.map((id) => resolveDay(id, { kit, block }));
const W = 7 * 86400000;

test('every lift in every split is doable with the home kit; only the leg curl (if your bench has it) and the face pull (no door anchor) swap', () => {
  for (const n of [2, 3, 4]) {
    for (const block of [1, 2]) {
      for (const w of week(n, block)) {
        for (const it of w.items) {
          assert.ok(hasKit(EXERCISES[it.ex], kit), `${w.id} ${it.ex}`);
          if (it.swappedFrom) assert.ok(['leg-curl', 'face-pull'].includes(it.swappedFrom), `${w.id} ${it.ex}`);
        }
      }
    }
  }
});

test('ticking leg curl in Equipment puts the leg curl back', () => {
  const b = resolveDay('f3b', { kit: { ...kit, legcurl: true } });
  assert.equal(b.items[3].ex, 'leg-curl');
  assert.equal(b.items[3].swappedFrom, undefined);
});

test('with no kit at all, every program day still resolves to lifts that need nothing', () => {
  const none = { dumbbells: false, lightdb: false, ezbar: false, bench: false, legext: false, legcurl: false, preacher: false, bands: false };
  for (const n of [2, 3, 4]) for (const id of SPLITS[n].days) for (const it of resolveDay(id, { kit: none }).items) assert.equal(EXERCISES[it.ex].kit.length, 0, `${id} ${it.ex}`);
});

test('legs start on the easier versions (owner, Dec 19), each with its harder lift next on the ladder', () => {
  const lifts = new Set(week(3).flatMap((w) => w.items.map((it) => it.ex)));
  for (const ex of ['split-squat', 'rdl', 'db-hip-thrust', 'leg-extension', 'sl-rdl', 'reverse-lunge']) assert.ok(lifts.has(ex), ex);
  for (const [easy, hard] of [['split-squat', 'rfe-split-squat'], ['rdl', 'ez-rdl'], ['db-hip-thrust', 'ez-hip-thrust']]) assert.equal(EXERCISES[easy].harder, hard, easy);
});

test('3 days: every major muscle gets about 10 hard sets a week (8 to 22), counting indirect sets as half', () => {
  const s = weeklySets(week(3));
  for (const m of MUSCLES) assert.ok(s[m] >= 8 && s[m] <= 22, `${m} ${s[m]}`);
});

test('4 short days: every major muscle 6 or more a week (chest and arms 10 or more: test/acceptance/four-days.test.js)', () => {
  const s = weeklySets(week(4));
  for (const m of MUSCLES) assert.ok(s[m] >= 6, `${m} ${s[m]}`);
});

test('2 days: every major muscle 6 or more a week (above the ~4 minimum; fewer days, a bit less)', () => {
  const s = weeklySets(week(2));
  for (const m of MUSCLES) assert.ok(s[m] >= 6, `${m} ${s[m]}`);
});

test('a row counts half a set for biceps', () => {
  assert.deepEqual(weeklySets([{ items: [{ ex: 'row', sets: 3 }] }]), { back: 3, biceps: 1.5, 'rear-delts': 1.5 });
});

/** Minutes with supersets, by the workout's own clock. */
const lasts = (w) => planMin(buildSteps(w, { superset: true, kit }));

test('session length with supersets: 3 days about 46 to 53 min, 4 days 33 to 41, 2 days 54 to 61', () => {
  const band = { 3: [45, 54], 4: [33, 42], 2: [53, 62] };
  for (const n of [2, 3, 4]) {
    for (const w of week(n)) {
      const m = lasts(w);
      assert.ok(m >= band[n][0] && m <= band[n][1], `${w.id} ${m} min`);
    }
  }
});

test('main lifts come first in pairs of push and pull or upper and lower (antagonist supersets)', () => {
  for (const id of ['f3a', 'f3b', 'f3c', 'f2a', 'f2b', 'u4a']) {
    const [a, b] = DAYS[id].items;
    assert.equal(EXERCISES[a.ex].kind, 'compound', id);
    assert.equal(EXERCISES[b.ex].kind, 'compound', id);
    assert.notDeepEqual(EXERCISES[a.ex].muscles, EXERCISES[b.ex].muscles, id);
  }
});

test('weeks and blocks: day 0 is week 1; day 35 starts week 6, block 2, where accessories swap', () => {
  assert.deepEqual(weekInfo(0, 0), { week: 1, block: 1, inBlock: 1, swapWeek: 6 });
  assert.deepEqual(weekInfo(0, 5 * W - 1), { week: 5, block: 1, inBlock: 5, swapWeek: 6 });
  assert.deepEqual(weekInfo(0, 5 * W), { week: 6, block: 2, inBlock: 1, swapWeek: 11 });
  assert.equal(BLOCK_WEEKS, 5);
});

test('block 2 swaps one accessory per muscle and keeps every main lift', () => {
  const a1 = resolveDay('f3a', { kit, block: 1 }).items.map((it) => it.ex);
  const a2 = resolveDay('f3a', { kit, block: 2 }).items.map((it) => it.ex);
  assert.deepEqual(a2.slice(0, 4), a1.slice(0, 4), 'main lifts stay');
  assert.equal(a2[5], 'incline-curl');
  assert.equal(a2[6], 'lean-lateral-raise');
  assert.equal(resolveDay('f3a', { kit, block: 3 }).items[5].ex, 'ez-curl', 'block 3 swaps back');
  for (const [from, [to]] of Object.entries(ROTATION)) assert.deepEqual(EXERCISES[from].muscles, EXERCISES[to].muscles, `${from} → ${to}`);
});

test('with a preacher pad, block 2 hammer curls become preacher curls', () => {
  assert.equal(rotate('hammer-curl', 2, { ...kit, preacher: true }), 'preacher-curl');
  assert.equal(rotate('hammer-curl', 2, kit), 'curl');
});

test('the lifter\'s own numbers apply on every day the lift appears, clamped into that day\'s range', () => {
  const lifts = { 'leg-extension': { weight: 30, reps: 12, guess: false } };
  const a = resolveDay('f3a', { kit, lifts }).items.find((it) => it.ex === 'leg-extension');
  const c = resolveDay('f3c', { kit, lifts }).items.find((it) => it.ex === 'leg-extension');
  assert.deepEqual([a.weight, a.reps, a.guess], [30, 12, false]);
  assert.deepEqual([c.weight, c.reps, c.low, c.high, c.sets], [30, 15, 15, 20, 2]);
});

test('ceiling rungs carry through: a widened range, slow lowering, added sets, a move to the harder lift', () => {
  const lifts = { 'db-bench': { weight: 52.5, reps: 13, high: 20, tempo: true, addSets: 1 }, rdl: { weight: 52.5, to: 'ez-rdl' }, 'ez-rdl': { weight: 80, reps: 8, guess: true } };
  const a = resolveDay('f3a', { kit, lifts });
  const bench = a.items.find((it) => it.slot === 'db-bench');
  assert.deepEqual([bench.high, bench.tempo, bench.sets], [20, true, 4]);
  const rdl = a.items.find((it) => it.slot === 'rdl');
  assert.deepEqual([rdl.ex, rdl.weight, rdl.low, rdl.high], ['ez-rdl', 80, 8, 12]);
});

test('next day: the one after the last session in this split, else the first', () => {
  assert.equal(nextDay(3, []), 'f3a');
  assert.equal(nextDay(3, [{ dayId: 'f3a' }]), 'f3b');
  assert.equal(nextDay(3, [{ dayId: 'f3c' }, { dayId: 'f3b' }]), 'f3a');
  assert.equal(nextDay(4, [{ dayId: 'f3c' }]), 'u4a', 'a session from another split does not count');
});

test('short version of four sets a lift: a set less of each, before a lift goes', () => {
  const s = fitMinutes(resolveDay('u4a', { kit }), 30, kit);
  assert.deepEqual(s.items.map((it) => [it.ex, it.sets]), [['db-bench', 3], ['row', 3], ['close-press', 3], ['hammer-curl', 3]]);
  assert.deepEqual(s.dropped, ['lateral-raise']);
  assert.ok(lasts(s) <= 31);
});

test('short version: keeps the first two pairs (the main lifts), drops the rest, fits the window', () => {
  for (const id of ['f3a', 'f3b', 'f3c']) {
    const full = resolveDay(id, { kit });
    const s = fitMinutes(full, 30, kit);
    assert.deepEqual(s.items.map((it) => it.ex), full.items.slice(0, 4).map((it) => it.ex), id);
    assert.ok(lasts(s) <= 31, id);
    assert.equal(s.dropped.length, full.items.length - 4, id);
  }
});

test('a very short window takes the main lifts to 2 sets rather than dropping them', () => {
  const s = fitMinutes(resolveDay('f3a', { kit }), 8, kit);
  assert.equal(s.items.length, 2);
  assert.ok(s.items.every((it) => it.sets === 2));
});

test('rotated-in accessories start at their own guess, not the lift they replace; the lifter\'s numbers still win', () => {
  const a2 = resolveDay('f3a', { kit, block: 2 }).items;
  assert.deepEqual(a2.filter((it) => it.slot === 'ez-curl').map((it) => [it.ex, it.weight]), [['incline-curl', 20]]);
  const pre = resolveDay('f3c', { kit: { ...kit, preacher: true }, block: 2 }).items.find((it) => it.slot === 'hammer-curl');
  assert.deepEqual([pre.ex, pre.weight], ['preacher-curl', 40]);
  const noBar = resolveDay('f3c', { kit: { ...kit, preacher: true, ezbar: false }, block: 2 }).items.find((it) => it.slot === 'hammer-curl');
  assert.equal(noBar.ex, 'curl', 'a preacher pad without the bar gets the usual swap');
  const mine = resolveDay('f3a', { kit, block: 2, lifts: { 'incline-curl': { weight: 25, reps: 10 } } }).items.find((it) => it.slot === 'ez-curl');
  assert.equal(mine.weight, 25);
  assert.equal(resolveDay('f3a', { kit }).items[5].ex, 'ez-curl', 'no block given means block 1');
});

test('the short version: an odd-length day drops its single last lift first; an exact fit drops nothing', () => {
  const l = resolveDay('l4a', { kit });
  const s = fitMinutes(l, 30, kit);
  assert.deepEqual(s.dropped, ['calf-raise']);
  const exact = lasts(l);
  assert.equal(fitMinutes(l, exact, kit).dropped.length, 0);
  const tiny = fitMinutes(l, 5, kit);
  assert.equal(tiny.items.length, 2);
});

test('a 40-minute window drops only the last pair of Day A', () => {
  assert.deepEqual(fitMinutes(resolveDay('f3a', { kit }), 40, kit).dropped, ['lateral-raise', 'band-pull-apart']);
});

test('with a preacher pad, other block-2 swaps keep their own starting guess', () => {
  const it = resolveDay('f3a', { kit: { ...kit, preacher: true }, block: 2 }).items.find((x) => x.slot === 'ez-curl');
  assert.equal(it.weight, 20);
});

/** The program as the owner reads it (strength-program.md): lift sets x range @ starting guess (beginner-light since Dec 19). */
const PROGRAM = {
  easy: 'bodyweight-squat 3x10-15 @0 | db-bench 3x8-12 @20 | row 2x8-12 @15 | incline-press 3x8-12 @15 | curl 2x10-15 @8',
  f3a: 'split-squat 3x8-12 @10 | row 3x8-12 @20 | db-bench 3x8-12 @20 | rdl 3x8-12 @15 | leg-extension 3x12-15 @10 | ez-curl 3x10-12 @30 | lateral-raise 2x12-20 @5 | band-pull-apart 2x15-20 @1',
  f3b: 'db-hip-thrust 3x8-12 @25 | cs-row 3x8-12 @20 | incline-press 3x8-12 @15 | leg-curl 3x10-15 @5 | goblet-squat 3x10-15 @25 | seated-ohp 3x8-12 @15 | kickback 2x10-15 @5 | face-pull 2x15-20 @1',
  f3c: 'reverse-lunge 3x8-12 @10 | row 3x8-12 @20 | db-bench 3x8-12 @20 | sl-rdl 3x10-12 @15 | leg-extension 2x15-20 @10 | hammer-curl 3x10-12 @12.5 | lateral-raise 3x12-20 @5 | triceps 2x10-15 @8',
  f2a: 'split-squat 4x8-12 @10 | row 4x8-12 @20 | db-bench 4x8-12 @20 | rdl 4x8-12 @15 | leg-extension 3x12-15 @10 | ez-curl 3x10-12 @30 | lateral-raise 3x12-20 @5 | triceps 3x10-15 @8',
  f2b: 'db-hip-thrust 4x8-12 @25 | cs-row 4x8-12 @20 | incline-press 4x8-12 @15 | leg-curl 3x10-15 @5 | goblet-squat 3x10-15 @25 | seated-ohp 3x8-12 @15 | hammer-curl 3x10-12 @12.5 | face-pull 3x15-20 @1',
  u4a: 'db-bench 4x8-12 @20 | row 4x8-12 @20 | close-press 4x10-12 @12.5 | hammer-curl 4x10-12 @12.5 | lateral-raise 3x12-20 @5',
  l4a: 'db-squat 3x8-12 @15 | leg-curl 3x10-15 @5 | rdl 3x8-12 @15 | leg-extension 3x12-15 @10 | calf-raise 3x10-15 @20',
  u4b: 'incline-press 4x8-12 @15 | curl 4x10-12 @12.5 | cs-row 4x8-12 @20 | lateral-raise 3x12-20 @5 | triceps 3x10-15 @8 | band-pull-apart 2x15-20 @1',
  l4b: 'db-hip-thrust 4x8-12 @25 | calf-raise 2x10-15 @20 | reverse-lunge 3x8-12 @10 | reverse-crunch 3x8-15 @0 | sl-rdl 3x10-12 @15',
  bonus: 'dead-bug 2x8-12 @0 | lateral-raise 3x12-20 @5 | reverse-crunch 2x8-15 @0 | calf-raise-bw 2x12-20 @0',
};

test('the program table matches the owner\'s one-page program, and target reps start mid-range', () => {
  for (const [id, line] of Object.entries(PROGRAM)) {
    assert.equal(DAYS[id].items.map((i) => `${i.ex} ${i.sets}x${i.low}-${i.high} @${i.weight}`).join(' | '), line, id);
    for (const i of DAYS[id].items) assert.equal(i.reps, i.low + Math.round((i.high - i.low) / 2), `${id} ${i.ex}`);
  }
  assert.deepEqual(Object.keys(DAYS).sort(), Object.keys(PROGRAM).sort());
});

test('block 2 swap guesses', () => {
  assert.deepEqual(ROTATION, { 'ez-curl': ['incline-curl', 20], 'hammer-curl': ['curl', 12.5], curl: ['hammer-curl', 12.5], 'lateral-raise': ['lean-lateral-raise', 5], 'skull-crusher': ['close-press', 35], triceps: ['kickback', 5], 'face-pull': ['rear-delt-fly', 8] });
});

test('suggested weekdays per split', () => {
  assert.deepEqual([SPLITS[2].week, SPLITS[3].week, SPLITS[4].week], [['Mon', 'Thu'], ['Mon', 'Wed', 'Fri'], ['Mon', 'Tue', 'Thu', 'Fri']]);
});

test('a link can open straight to a day: ?look=a, ?look=B or ?look=f3a (owner saw Day B when he wanted Day A)', async () => {
  const { dayFromQuery } = await import('../../src/strength/program.js');
  assert.equal(dayFromQuery('?look=a', 3), 'f3a');
  assert.equal(dayFromQuery('?look=B', 3), 'f3b');
  assert.equal(dayFromQuery('?look=f3c', 3), 'f3c');
  assert.equal(dayFromQuery('?look=d', 3), null, 'no Day D in a 3-day week');
  assert.equal(dayFromQuery('', 3), null);
  assert.equal(dayFromQuery('?look=a', 4), 'u4a', 'the first day of the 4-day split');
});
