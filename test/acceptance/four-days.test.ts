/**
 * Four short days a week, and what happens when one is missed. The lifter's questions: how long is it, what is today, what
 * did I lose by missing Monday, and what do I do on a spare day? Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, SPLITS, BONUS, EASY, resolveDay, weeklySets, dayFromQuery, nameNow } from '../../src/strength/program.ts';
import { DEFAULT_KIT as kit, EXERCISES, LIGHT_DB } from '../../src/strength/library.ts';
import { buildSteps, groups } from '../../src/strength/planner.ts';
import { planMin } from '../../src/strength/pace.ts';
import { planWeek, nextUp, missedDay, missAnswer, missWords, REASONS, WEEKDAYS, plannedOnDay } from '../../src/strength/week-plan.ts';
import { localDay, dayAt } from '../../src/day.ts';
import { moveFor } from '../../src/strength/technique.ts';
import { programView, toText } from '../../src/strength/render.ts';

const MON = new Date(2027, 1, 1).getTime(); // a Monday
const at = (n, h = 7) => new Date(2027, 1, 1 + n, h).getTime();
const did = (id, n, more = {}) => ({ dayId: id, at: at(n, 8), setsDone: 19, setsPlanned: 19, ...more });
const see = (n, sessions = [], more = {}) => ({ days: 4, sessions, planAt: MON, now: at(n), ...more });
/** The week as one line: "Mon -u4a Tue u4a ..." (- missed, + done). */
const line = (s) => planWeek(s).cells.filter((c) => c.state !== 'open').map((c) => `${WEEKDAYS[(new Date(c.at).getDay() + 6) % 7]} ${{ missed: '-', done: '+', plan: '' }[c.state]}${c.id}`).join(', ');
const week = SPLITS[4].days.map((id) => resolveDay(id, { kit }));

test('Q: "Is it really about 40 minutes?" Every day runs 33 to 44 with supersets by the workout’s own clock, both blocks, and the bonus under 20', () => {
  for (const block of [1, 2]) for (const id of SPLITS[4].days) {
    const m = planMin(buildSteps(resolveDay(id, { kit, block }), { superset: true, kit }));
    assert.ok(m >= 33 && m <= 44, `${id} block ${block}: ${m} min`);
  }
  const b = planMin(buildSteps(resolveDay(BONUS, { kit }), { superset: true, kit }));
  assert.ok(b >= 10 && b <= 19, `bonus ${b} min`);
});

test('Q: "Do chest and arms lead?" 10 or more hard sets a week each; nothing big under 6', () => {
  const s = weeklySets(week);
  for (const m of ['chest', 'biceps', 'triceps']) assert.ok(s[m] >= 10, `${m} ${s[m]}`);
  assert.deepEqual(s, { chest: 10, triceps: 11, back: 8, biceps: 12, 'rear-delts': 6, shoulders: 6, quads: 9, glutes: 16, hamstrings: 11, calves: 5, core: 3 });
});

test('Q: "Can I grip it?" Curls and rows are palms up or facing, on dumbbells, in both blocks', () => {
  for (const block of [1, 2]) for (const id of SPLITS[4].days) for (const it of resolveDay(id, { kit, block }).items) {
    assert.notEqual(EXERCISES[it.ex].load, 'ez', `${id} ${it.ex}`);
  }
});

test('Q: "How often do I move the bench or turn the dials?" Never inside a pair for the bench; the dials in three pairs at most', () => {
  /** The bench each lift needs, from its picture: a back-pad angle, 'attachment', or null for none. */
  const BENCH = { 'db-bench': 0, row: 0, 'close-press': 0, 'incline-press': 30, 'cs-row': 45, triceps: 75, 'db-hip-thrust': 0, 'leg-curl': 'attachment', 'leg-extension': 'attachment' };
  let turned = 0;
  for (const w of week) {
    const angles = [];
    for (const g of groups(w.items, true)) {
      const used = [...new Set(g.map((it) => BENCH[it.ex]).filter((a) => a !== undefined))];
      for (const it of g) assert.ok(it.ex in BENCH || !EXERCISES[it.ex].kit.some((k) => ['bench', 'legext', 'legcurl'].includes(k)), `${it.ex} has its bench listed here`);
      assert.ok(used.length <= 1, `${w.id}: ${g.map((it) => it.ex)} share one bench setting`);
      if (used.length && used[0] !== angles.at(-1)) angles.push(used[0]);
      const dials = g.filter((it) => ['each', 'one'].includes(EXERCISES[it.ex].load) && !LIGHT_DB.includes(it.weight));
      if (dials.length === 2 && dials[0].weight !== dials[1].weight && !dials.every((it) => EXERCISES[it.ex].load === 'one')) turned += 1;
    }
    assert.ok(angles.length <= (w.id === 'u4b' ? 3 : 1), `${w.id}: ${angles}`);
  }
  assert.ok(turned <= 3, `${turned} pairs turn the dials`);
});

test('Q: "What do I do on a spare day?" Core, shoulders and calves: no bench, the dials set once, each lift drawn; a link opens it', () => {
  const b = resolveDay(BONUS, { kit, block: 2 });
  assert.deepEqual([...new Set(b.items.flatMap((it) => EXERCISES[it.ex].muscles))].sort(), ['calves', 'core', 'shoulders']);
  for (const it of b.items) {
    assert.ok(!EXERCISES[it.ex].kit.includes('bench') && ['body', 'each', 'one'].includes(EXERCISES[it.ex].load), it.ex);
    assert.ok(moveFor(it.ex), `${it.ex} has pictures`);
  }
  assert.ok(new Set(b.items.filter((it) => EXERCISES[it.ex].load !== 'body' && !LIGHT_DB.includes(it.weight)).map((it) => it.weight)).size <= 1, 'one setting of the dials');
  assert.equal(dayFromQuery('?look=bonus', 4), BONUS);
  assert.ok(!SPLITS[4].days.includes(BONUS));
  assert.equal(resolveDay(EASY, { kit, block: 2 }).items.at(-1).ex, 'curl', 'days outside the week keep their gear in every block');
});

test('Q: "What is my week?" Upper Monday and Thursday, legs Tuesday and Friday; picked on a weekend it begins on the Monday', () => {
  assert.equal(line(see(0)), 'Mon u4a, Tue l4a, Thu u4b, Fri l4b');
  const early = see(-2); // the Saturday before
  assert.equal(line(early), '', 'nothing of it is left this week, and nothing was missed');
  assert.deepEqual(nextUp(early), { id: 'u4a', at: MON });
  assert.equal(missedDay(early), null);
  assert.equal(line(see(2, [did('f3a', -1)], { planAt: dayAt(MON, 2) })), 'Thu u4b, Fri l4b', 'picked on a Wednesday: the days that are left, no catching up (lift-today.test.ts)');
});

test('Q: "I missed Monday. Now what?" It moves to today, Wednesday takes the slack, the rest stays', () => {
  assert.equal(line(see(1)), 'Mon -u4a, Tue u4a, Wed l4a, Thu u4b, Fri l4b');
  assert.equal(line(see(3, [did('u4a', 0), did('l4a', 1)])), 'Mon +u4a, Tue +l4a, Thu u4b, Fri l4b', 'nothing missed');
  assert.equal(line(see(4, [did('u4a', 0), did('l4a', 1)])), 'Mon +u4a, Tue +l4a, Thu -u4b, Fri u4b, Sat l4b');
  assert.equal(line(see(5, [did('u4a', 0), did('l4a', 1), did('u4b', 3)])), 'Mon +u4a, Tue +l4a, Thu +u4b, Fri -l4b, Sat l4b');
  assert.equal(line(see(3)), 'Mon -u4a, Tue -u4a, Wed -u4a, Thu u4a, Fri l4a, Sat u4b, Sun l4b');
});

test('Q: "Do I have to make it all up?" No: what does not fit is let go, never two in a day, and Monday starts over', () => {
  const s = see(4);
  assert.equal(line(s).split('Fri ')[1], 'u4a, Sat l4a');
  assert.deepEqual(planWeek(s).dropped, ['u4b', 'l4b'], 'an upper day on Sunday would sit right before Monday\'s');
  assert.deepEqual(nextUp(see(6, [did('u4a', 0), did('l4a', 1), did('u4b', 3)])), { id: 'l4b', at: dayAt(MON, 6) });
  assert.deepEqual(nextUp(see(7, [did('u4b', 3), did('l4a', 1), did('u4a', 0)])), { id: 'u4a', at: dayAt(MON, 7) });
  // every way a week can go: one a day at most, in order, and no two upper or two lower days running
  for (let mask = 0; mask < 128; mask++) {
    const sessions = [];
    for (let n = 0; n < 7; n++) {
      const cell = planWeek(see(n, sessions)).cells[n];
      if (cell.state === 'plan' && mask & (1 << n)) sessions.unshift(did(cell.id, n));
    }
    const done = sessions.map((x) => [x.dayId, (x.at - MON) / 86400000 | 0]).reverse();
    for (let k = 1; k < done.length; k++) {
      assert.ok(done[k][1] > done[k - 1][1]);
      assert.ok(SPLITS[4].days.indexOf(done[k][0]) > SPLITS[4].days.indexOf(done[k - 1][0]), `${done}`);
    }
    for (let k = 1; k < done.length; k++) assert.ok(done[k][1] - done[k - 1][1] > 1 || done[k][0][0] !== done[k - 1][0][0], `${done}: the same half two days running`);
    const lastUpper = done.findLast(([id]) => id.startsWith('u'));
    assert.ok(!lastUpper || lastUpper[1] < 6, 'no upper day on Sunday');
  }
});

test('Q: "I did one already today." The next is tomorrow at the soonest; a day stopped early is still open', () => {
  assert.deepEqual(nextUp(see(0, [did('u4a', 0)])), { id: 'l4a', at: dayAt(MON, 1) });
  assert.deepEqual(nextUp(see(1, [did('u4a', 1)])), { id: 'l4a', at: dayAt(MON, 2) });
  assert.deepEqual(nextUp(see(0, [did('u4a', 0, { setsDone: 3 })])), { id: 'u4a', at: MON });
  assert.equal(line(see(1, [did('l4a', 0)])), 'Mon +l4a, Tue u4a, Thu u4b, Fri l4b', 'swapped by hand: the other one is next');
  assert.equal(line(see(0, [did('bonus', 0), did(null, 0)])), 'Mon u4a, Tue l4a, Thu u4b, Fri l4b', 'extras are not the plan');
});

test('Q: "I did Monday early, on the weekend." It counts for the week it was for: before the plan begins, and after a full week', () => {
  assert.equal(line(see(0, [did(EASY, -4), did('u4a', -1)])), 'Tue l4a, Thu u4b, Fri l4b');
  assert.equal(line(see(1, [did('u4a', -2)])), 'Tue l4a, Thu u4b, Fri l4b', 'on Saturday too, and nothing was missed on Monday');
  const full = [did('u4a', 0), did('l4a', 1), did('u4b', 3), did('l4b', 4)];
  assert.equal(line(see(7, [...full, did('u4a', 6)])), 'Tue l4a, Thu u4b, Fri l4b');
  assert.equal(line(see(7, [did('u4a', 1), did('l4a', 2), did('u4b', 3), did('l4b', 6)])), 'Mon u4a, Tue l4a, Thu u4b, Fri l4b', 'the last one of its own week is not early');
  assert.equal(line(see(7, [did('l4a', 1), did('u4a', 6)])), 'Tue l4a, Thu u4b, Fri l4b', 'let go this week, then done on Sunday: it was offered as next week’s');
});

test('Q: "I changed the days after lifting." One workout a day, whichever plan it was from', () => {
  assert.equal(line(see(1, [did('f3a', 1)], { planAt: at(1, 0) })), 'Tue +f3a, Wed u4a, Thu l4a, Fri u4b, Sat l4b');
});

test('Q: "It asks what got in the way." Once, about the latest missed day, one tap, and it goes away', () => {
  const miss = missedDay(see(1));
  assert.deepEqual(miss, { day: MON, id: 'u4a', to: dayAt(MON, 1) });
  const w = missWords(miss, at(1));
  assert.equal(w.title, "Monday's Bench and rows didn't happen.");
  assert.equal(w.sub, 'It moves to today, and the week follows. What got in the way?');
  assert.equal(missedDay(see(0)), null, 'not on the day itself');
  assert.equal(missedDay(see(1, [], { misses: [{ day: localDay(MON), why: 'time', at: at(1) }] })), null);
  assert.equal(missedDay(see(2, [did('u4a', 1)])), null, 'back at it: not brought up again');
  assert.deepEqual(missedDay(see(3)).day, dayAt(MON, 2), 'three in a row: only the latest');
  assert.deepEqual(missedDay(see(1, [], { planAt: dayAt(MON, 1) })), null, 'nothing before the plan began');
  const full = [did('u4b', 3), did('l4a', 1), did('u4a', 0)];
  const late = missedDay(see(7, full)); // Friday's slid to Saturday, then Sunday, and never happened
  assert.deepEqual(late, { day: dayAt(MON, 6), id: 'l4b', to: null });
  assert.equal(missWords(late, at(7)).sub, 'No open day left this week, so on to the next workout. What got in the way?');
});

test('Q: "Again?" The same reason twice in four weeks works on the cause; a different one does not', () => {
  const m = (n, why, on = n + 1) => ({ day: localDay(dayAt(MON, n)), why, at: at(on) });
  for (const [why] of REASONS) {
    const once = missAnswer([m(0, why)], at(1));
    const twice = missAnswer([m(0, why), m(7, why)], at(8));
    assert.ok(once.length > 20 && /^Twice now/.test(twice), why);
  }
  assert.ok(!/^Twice/.test(missAnswer([m(0, 'time'), m(7, 'tired')], at(8))));
  assert.ok(!/^Twice/.test(missAnswer([m(0, 'time'), m(28, 'time')], at(29))), 'four weeks apart');
  assert.equal(missAnswer([m(0, 'time')], at(2)), '', 'gone the next day');
  assert.equal(missAnswer([], at(1)), '');
});

test('Q: "What do I start with on Monday?" The weight I last used; for a lift not done yet, a start worked out from its nearest one', () => {
  const start = (id, lifts, o = {}) => Object.fromEntries(resolveDay(id, { kit, lifts, ...o }).items.map((it) => [it.ex, it]));
  const used = (weight, reps = 10) => ({ weight, reps, guess: false, last: 'hold' });
  const mine = { 'db-bench': used(30), row: used(25), curl: used(8), 'incline-press': used(20) };
  const mon = start('u4a', mine);
  assert.deepEqual([mon['db-bench'].weight, mon.row.weight, mon['db-bench'].guess], [30, 25, false], 'done before: that weight, no guess');
  assert.deepEqual([mon['close-press'].weight, mon['close-press'].guess, mon['close-press'].like], [17.5, true, 'db-bench'], '12.5 to a 20 bench is 18.75 to a 30, down to what the dumbbells set; still a guess');
  assert.deepEqual([mon['hammer-curl'].weight, mon['hammer-curl'].like], [8, 'curl']);
  assert.deepEqual([mon['lateral-raise'].weight, mon['lateral-raise'].like], [5, undefined], 'nothing near it: the program’s own start');
  const thu = start('u4b', mine);
  assert.deepEqual([thu['incline-press'].weight, thu.curl.weight, thu['cs-row'].weight], [20, 8, 25]);
  assert.equal(start('u4a', { 'db-bench': used(50) })['close-press'].weight, 17.5, 'never more than half as much again as the program’s start');
  assert.equal(start('u4a', { 'db-bench': { ...used(30), guess: true } })['close-press'].weight, 12.5, 'a guess says nothing about another guess');
  assert.equal(start('u4a', { ...mine, 'close-press': used(12.5) })['close-press'].weight, 12.5, 'once it is done, its own weight');
  assert.deepEqual(start('u4a', {}), start('u4a', { calf: used(5) }), 'nothing done: the program as it is');
  assert.equal(start(EASY, mine)['incline-press'].like, undefined, 'the easy day keeps its own light weights');
  const v = programView({ kit, days: 4, lifts: mine, sessions: [], phase: 'build', superset: true, startAt: MON, planAt: MON, now: at(0) });
  assert.match(toText(v), /guess, from your dumbbell bench press/i);
});

test('every lift on the four days and the bonus has its pictures, and DAYS names each', () => {
  for (const id of [...SPLITS[4].days, BONUS]) for (const it of DAYS[id].items) assert.ok(moveFor(it.ex), `${id} ${it.ex}`);
});

const pick = (n, sessions = [], more = {}) => programView({ days: 4, phase: 'build', short: false, superset: true, kit, lifts: {}, sessions, startAt: MON - 9 * 86400000, planAt: MON, now: at(n), ...more });

test('Q: "What is today?" The top line names the day it is for, the week names every day, and another workout says whose it is', () => {
  assert.match(pick(0).today.header, /^Today, Monday · Bench and rows · about 27 min$/, 'the first week is lighter (first-weeks.test.ts)');
  assert.match(pick(0, [did('u4a', 0)]).today.header, /^Next: Tuesday · Thighs and calves ·/);
  assert.match(pick(-2).today.header, /^Today, Saturday · Easy day ·/, 'never lifted, and nothing planned today: start easy (lift-start-today.test.ts)');
  assert.match(pick(5, [did('l4b', 4), did('u4b', 3), did('l4a', 1), did('u4a', 0)]).today.header, /^Next: Monday · Bench and rows ·/, 'all four done');
  assert.match(toText(pick(1)), /^\[Week, a press shows that day\] Mon Bench \(missed\) · Tue \(today\) Bench · Wed Thighs · Thu Incline · Fri Hips · Sat Rest · Sun Rest$/m);
  assert.match(pick(1, [], { pick: 'l4b' }).today.header, /^Friday's workout · Hips and core/);
  assert.deepEqual(pick(4).week.map((d) => d.when), ['Fri', 'Sat', 'Next week', 'Next week']);
});

test('Q: "It is Saturday, why does it show me Monday?" The week is Monday to Sunday while it has work left, and starts at today once it has none', () => {
  const week = (...o: Parameters<typeof pick>) => toText(pick(...o)).match(/^\[Week[^\]]*\] (.*)$/m)[1];
  assert.equal(week(-2), 'Sat (today) Easy · Sun Rest · Mon Bench · Tue Thighs · Wed Rest · Thu Incline · Fri Hips', 'two days before the plan, with the easy day on Rester');
  assert.equal(week(-2, [did('easy', -2)]), 'Sat (today) Easy ✓ · Sun Rest · Mon Bench · Tue Thighs · Wed Rest · Thu Incline · Fri Hips');
  assert.equal(week(-1, [did('easy', -2)]), 'Sun (today) Rest · Mon Bench · Tue Thighs · Wed Rest · Thu Incline · Fri Hips · Sat Rest');
  const half = [did('l4a', 1), did('u4a', 0)];
  assert.equal(week(2, half), 'Mon Bench ✓ · Tue Thighs ✓ · Wed (today) Rest · Thu Incline · Fri Hips · Sat Rest · Sun Rest');
  const all = [did('l4b', 4), did('u4b', 3), ...half];
  assert.equal(week(4, all), 'Fri (today) Hips ✓ · Sat Rest · Sun Rest · Mon Bench · Tue Thighs · Wed Rest · Thu Incline');
  for (let n = -5; n < 20; n += 1) { const { rows } = pick(n); assert.deepEqual([rows.length, new Set(rows.map((c) => c.wd)).size, rows.filter((c) => c.today).length], [7, 7, 1], 'seven days, each by its own name, one of them today'); }
});

test('Q: "Where did my three days go?" One note says what changed, from when, and the way back; then it never returns', () => {
  const vm = pick(-2, [], { was: 3 });
  assert.equal(vm.note.kind, 'plan');
  assert.match(`${vm.note.title}. ${vm.note.sub}`, /^Your week is now four short days\. It starts Monday\. Upper body one day, legs the next\. The first two weeks are lighter\. Your weights came with you\.$/);
  assert.deepEqual(vm.note.options.map(([, l]) => l), ['Sounds good', 'Back to 3 days']);
  assert.equal(pick(-2).note, null);
});

test('Q: "I missed a day" on the start screen: Start stays first, one question under it, then the answer', () => {
  const vm = pick(1);
  assert.equal(vm.note.kind, 'miss');
  const text = toText(vm);
  assert.ok(text.indexOf('[Big button] Start Bench and rows') < text.indexOf('[Slept badly]'));
  assert.match(text, /\[Slept badly\] \[No time\] \[Sore or hurt\] \[Couldn't get going\] \[I did it, mark it done\] \[Skip the question\]/);
  const after = pick(1, [], { misses: [{ day: localDay(MON), why: 'time', at: at(1) }] }).note;
  assert.deepEqual([after.kind, after.options.length], ['answer', 0]);
  assert.equal(pick(1, [], { misses: [{ day: localDay(MON), why: 'skip', at: at(1) }] }).note, null, 'skipped: gone, and nothing said back');
  assert.equal(pick(1, [], { days: 3 }).note, null, 'three days keep no calendar');
});

test('Q: "Nothing today?" A day with nothing to do says why, and offers the next workout, the easy day and the bonus; a lift day does not', () => {
  const full = [did('l4a', 1), did('u4a', 0)], offers = (vm) => vm.extras.map((x) => x.name);
  assert.deepEqual(offers(pick(2, full)), ['Incline and curls', 'Easy day', 'Bonus']);
  assert.match(toText(pick(2, full)), /^Add a workout \[Picture: Incline, 30 min\] \[Picture: Easy day, 34 min\] \[Picture: Bonus, 18 min\]$/m);
  assert.doesNotMatch(toText(pick(1, [did('u4a', 0)])), /^(Add a workout|Want more\?)/m);
  assert.match(toText(pick(1, full)), /^Want more\? \[Picture: Incline/m, 'done for the day: offered, in other words');
  assert.deepEqual(offers(pick(2, [did('bonus', 2), ...full])), ['Incline and curls', 'Easy day']);
  assert.match(pick(2, full, { pick: 'bonus' }).today.header, /^Extra, not in the plan · Bonus · about 18 min$/);
});

test('what an outside read of the code found: each stays fixed', () => {
  assert.equal(plannedOnDay(see(-3), at(-3)), false, 'the Friday before the plan starts has no lift on the Today page');
  assert.equal(plannedOnDay(see(-1), at(0)), true, 'its first Monday does, seen from Sunday');
  assert.equal(plannedOnDay(see(6, [did('l4b', 4), did('u4b', 3), did('l4a', 1), did('u4a', 0)]), at(7)), true, 'and so does the next');
  assert.equal(line(see(1, [did('l4a', 0, { at: at(0, 9) }), did('u4a', 0)])), 'Mon +l4a, Thu u4b, Fri l4b', 'two in one day both count');
  const swapped = [did('u4a', 2), did('l4a', 0)];
  assert.equal(line(see(4, swapped)), 'Mon +l4a, Tue -u4a, Wed +u4a, Fri u4b, Sat l4b');
  assert.equal(missedDay(see(4, swapped)), null, 'a rest the plan itself chose is not a missed day');
  assert.equal(line(see(0, [did('u4b', -1)])), 'Tue u4a, Wed l4a, Thu u4b, Fri l4b', 'an upper day on Sunday: Monday rests');
  const easy = [did('easy', 0)];
  assert.equal(line(see(1, easy)), 'Mon +easy, Wed u4a, Thu l4a, Fri u4b, Sat l4b', 'the easy day takes the day it was done on, and its chest and arms rest a day');
  assert.equal(missedDay(see(1, easy)), null);
});

test('Q: "Do I have to lift today?" With nothing due it says so, and Start steps back to "early"', () => {
  const full = [did('l4a', 1), did('u4a', 0)];
  const said = (vm) => [vm.today.rest?.word, vm.today.rest?.next, vm.start];
  assert.deepEqual(said(pick(2, full)), ['Rest day', 'Next: Incline and curls tomorrow, about 30 min.', 'Start Incline and curls early']);
  assert.deepEqual(said(pick(1, full)), ['Done', 'Next: Incline and curls on Thursday, about 30 min.', 'Start Incline and curls early']);
  assert.deepEqual(said(pick(3, full)), [undefined, undefined, 'Start Incline and curls']);
  assert.equal(pick(2, full, { pick: 'bonus' }).today.rest, null);
});

test('the edges the bug planter found loose', () => {
  assert.equal(localDay(new Date(2027, 0, 5, 23, 59).getTime()), '2027-01-05');
  assert.equal(localDay(new Date(2027, 10, 12).getTime()), '2027-11-12');
  const full = [did('l4b', 4), did('u4b', 3), did('l4a', 1), did('u4a', 0)];
  assert.deepEqual(missedDay(see(8, full)), { day: dayAt(MON, 7), id: 'u4a', to: dayAt(MON, 8) }, 'the second week: it still moves to today');
  assert.deepEqual([MON, at(0, 3) - 1, at(0, 3)].map((now) => planWeek(see(0, [], { now })).today), [6, 6, 0], 'Sunday goes on until 3 at night');
  const moved = planWeek(see(1)).cells.map((c) => c.from);
  assert.deepEqual(moved, [null, 0, 1, null, null, null, null], 'only what moved says from where');
});

test('Q: "Bench and rows, Hips and core: which one is that?" Each day is named for its own lifts, and its first word alone tells it from the others', () => {
  const days = SPLITS[4].days.map((id) => DAYS[id]);
  assert.deepEqual(days.map((d) => d.name), ['Bench and rows', 'Thighs and calves', 'Incline and curls', 'Hips and core']);
  assert.ok(days.every((d) => !/\d/.test(d.name)), 'no number to learn');
  assert.equal(new Set(days.map((d) => d.name.split(' ')[0])).size, 4, 'the strip has room for one word');
  const first = (id) => EXERCISES[DAYS[id].items[0].ex].name;
  assert.match(first('u4a'), /bench press/i);
  assert.match(first('u4b'), /incline/i);
  assert.match(first('l4b'), /hip/i);
});

test('Q: I lifted "Upper 1" before the names changed. What does the page call it now? By today\'s name; any other name stays as it was saved', () => {
  assert.equal(nameNow({ dayId: 'u4a', name: 'Upper 1' }), 'Bench and rows');
  assert.equal(nameNow({ dayId: 'l4b', name: 'Lower 2' }), 'Hips and core');
  for (const name of ['Pretend day 2', 'Easy day']) assert.equal(nameNow({ dayId: 'a', name }), name);
  assert.equal(nameNow({ dayId: null, name: 'Upper 1' }), 'Upper 1');
});
