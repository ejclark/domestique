/** The gentle move in a rest (src/strength/between.ts): which rests get one, and that it costs nothing: no time, no set, nothing where the rules say none. Lifters and numbers here are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../../src/strength/session.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { DAYS } from '../../src/strength/program.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { MOVE_SEC, breatheSec, getInAfter, moveFor, moveLine, moveNow, moveUnder, gentleOut, movesFor, skipMove, tickMove } from '../../src/strength/between.ts';
import { isMove } from '../../src/lifter3d/moves/index.ts';

const START = 1_000_000;
const day = (id, superset = true) => buildSteps(DAYS[id], { superset, kit: DEFAULT_KIT });
/** A made-up lifter's luck, the same every time. */
const luck = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

/** One workout, half a second at a time. moves: are they offered; acts: what the lifter does in each rest, by a dice of their own. */
function lift(steps, { moves = true, dice = () => 0.5, wild = false }: { moves?: boolean; dice?: (...a: any[]) => any; wild?: boolean } = {}) {
  const s = new Session(structuredClone(steps)), out = { starts: [], moves: [], rests: 0 };
  let now = START;
  s.start(now);
  for (let guard = 0; s.phase !== 'done' && guard < 50_000; guard += 1) {
    if (s.phase === 'set') {
      out.starts.push([s.i, now]);
      now += Math.round(30 + 20 * dice()) * 1000;
      s.done(now);
      const row = s.log.at(-1);
      if (wild && row.kind === 'work' && dice() < 0.15) s.adjust({ reps: row.reps - 2 });
      if ((s.phase as string) === 'checkin') { s.rir(2, now); break; }
      const act = wild ? dice() : 0.5, when = now + Math.round(dice() * 60) * 1000;
      out.rests += 1;
      let did = false;
      const busyTill = now + (wild && dice() < 0.1 ? 60_000 : 0);
      while ((s.phase as string) === 'rest') {
        now += 500;
        if (!did && now >= when) {
          did = true;
          if (act < 0.08) s.addRest(15, now);
          else if (act < 0.14) { s.pause(now); now += 90_000; s.carryOn(now); }
          else if (act > 0.97) { s.go(now); break; }
        }
        s.tick(now);
        if (!moves) continue;
        for (const e of tickMove(s, now, { busy: now < busyTill })) if (e.type === 'move') out.moves.push({ ...e.move, step: s.step, next: s.next, rest: s.restSec, left: (s.restEnd - now) / 1000, row: { ...s.log.at(-1) }, plan: s.planned(s.log.at(-1)) });
      }
    }
  }
  if (moves) tickMove(s, now);
  return { ...out, s, end: now };
}

test('on the bench and rows day exactly five rests of twenty get a move, in the order planned', () => {
  const { moves } = lift(day('u4a'));
  assert.deepEqual(moves.map((m) => [m.step.ex, m.step.set, m.id, m.side]), [
    ['row', 1, 'hip-hold', 'left'], ['row', 2, 'hip-hold', 'right'],
    ['hammer-curl', 1, 'ankle-rock', 'left'], ['hammer-curl', 2, 'ankle-rock', 'right'],
    ['lateral-raise', 1, 'hip-hold', 'left'],
  ]);
});

test('he breathes first, longer after a big leg lift, and has time to get in after it', () => {
  assert.deepEqual(['db-squat', 'db-bench', 'lateral-raise', 'rdl', 'row', 'leg-curl'].map(breatheSec), [45, 30, 20, 45, 30, 20]);
  for (const id of Object.keys(DAYS)) for (const superset of [true, false]) {
    for (const m of lift(day(id, superset)).moves) {
      assert.ok(m.from >= breatheSec(m.step.ex), `${id}: ${m.step.ex} breathes`);
      assert.ok(m.sec === MOVE_SEC && m.left - m.sec >= getInAfter(m.next) - 1 && m.left - m.sec >= 19, `${id}: time to get in for ${m.next.ex}`);
    }
  }
});

test('never a muscle that still has a set to come, helpers counted; never before a last set, at a change of lift or in a short rest', () => {
  for (const id of Object.keys(DAYS)) for (const superset of [true, false]) {
    const steps = day(id, superset);
    for (const m of lift(steps).moves) {
      const rest = steps.slice(m.i + 1), muscles = new Set(rest.flatMap((s) => [...EXERCISES[s.ex].muscles, ...EXERCISES[s.ex].also]));
      const mine = m.id === 'bench-reach' ? ['back', 'shoulders', 'triceps', 'chest', 'biceps'] : m.id === 'hip-hold' ? ['quads', 'glutes', 'hamstrings', 'core'] : ['calves', 'quads'];
      assert.deepEqual(mine.filter((x) => muscles.has(x)), [], `${id}, after ${m.step.ex} ${m.step.set}: ${m.id}`);
      assert.ok(m.step.restSec >= 60 && m.next.set < m.next.of, `${id}: ${m.step.ex} ${m.step.set}`);
      assert.ok(steps.slice(0, m.i + 1).some((s) => s.ex === m.next.ex && s.kind === 'work'), `${id}: ${m.next.ex} is a new lift`);
    }
  }
});

test('a set that fell short, or went to the last rep, gets nothing but rest, and so does the one paired with it', () => {
  const upTo = (n, fix?) => { // the rest after step n, with what was said about the sets of its round
    const s = new Session(day('u4a'));
    let now = START;
    s.start(now);
    for (;;) { now += 40_000; s.done(now); fix?.(s); if (s.i === n) return s; s.go(now += 60_000); }
  };
  const n = day('u4a').findIndex((s) => s.ex === 'row' && s.set === 1);
  assert.ok(moveFor(upTo(n)));
  assert.equal(moveFor(upTo(n, (s) => s.log.at(-1).ex === 'row' && s.adjust({ reps: 5 }))), null);
  assert.equal(moveFor(upTo(n, (s) => s.log.at(-1).ex === 'row' && s.rir(0, START))), null);
  assert.equal(moveFor(upTo(n, (s) => s.log.at(-1).ex === 'db-bench' && s.adjust({ reps: 5 }))), null, 'the bench set before the rows');
});

test('something else has the rest: no move, and none too late to get in', () => {
  const steps = day('u4a'), s = new Session(steps);
  let now = START;
  s.start(now);
  while (!(s.phase === 'rest' && moveFor(s))) { now += 40_000; if (s.phase === 'set') s.done(now); else s.go(now); }
  for (let t = 0; t < 60; t += 1) assert.deepEqual(tickMove(s, now + t * 1000, { busy: t < 45 }), [], `${t} s in`);
});

test('skip ends it at once and leaves the clock alone; the second time is the last of the day', () => {
  const s = new Session(day('u4a'));
  let now = START, seen = 0;
  s.start(now);
  while (s.next) {
    now += 40_000;
    s.done(now);
    const ends = s.restEnd;
    while (s.phase === 'rest') {
      now += 1000;
      s.tick(now);
      if (tickMove(s, now).some((e) => e.type === 'move')) {
        seen += 1;
        assert.ok(moveNow(s, now + 2000).t >= 2);
        const [e] = skipMove(s);
        assert.equal(e.last, seen === 2);
        assert.equal(moveNow(s, now), null);
        assert.equal(s.restEnd, ends);
      }
    }
  }
  assert.equal(seen, 2);
  s.warmUp = 'done';
  const told = gentleOut(s);
  assert.equal(told.warmUp, 'done');
  assert.deepEqual(told.moves.map((m) => m.did), ['skipped', 'skipped']);
  assert.ok(told.moves.every((m) => m.move && m.after && m.next && m.nextShort === false), 'which move, between which sets, and the next one was whole');
  assert.equal(gentleOut(null), null);
});

test('a page that loads again in the middle of a move goes on with it; one that was away for long does not', () => {
  const at = () => { const s = new Session(day('u4a')); let now = START; s.start(now); for (;;) { now += 1000; if (s.phase === 'set') s.done(now += 40_000); s.tick(now); if (tickMove(s, now).length) return { s, now }; } };
  const { s, now } = at(), data = JSON.parse(JSON.stringify(s.snapshot()));
  const back = Session.restore(data, { now: now + 6000, savedAt: now + 4000 });
  assert.equal(back.restEnd, s.restEnd);
  assert.equal(Math.round(moveNow(back, now + 7000).t), 7);
  assert.equal(moveNow(Session.restore(data, { now: now + 600_000, savedAt: now + 4000 }), now + 601_000), null);
  const old = { ...data }; delete old.moves; delete old.restAt; // a workout begun on the version before
  assert.deepEqual(Session.restore(old, { now, savedAt: now }).moves, []);
});

test('300 made-up workouts, with moves and without: not a second longer, not a set lost, and nothing where the rules say none', () => {
  const ids = Object.keys(DAYS);
  let given = 0;
  for (let k = 0; k < 300; k += 1) {
    const steps = day(ids[k % ids.length], k % 3 !== 0), a = lift(steps, { dice: luck(k + 1), wild: true }), b = lift(steps, { dice: luck(k + 1), wild: true, moves: false });
    assert.deepEqual(a.starts, b.starts, `workout ${k}: every set begins when it would have`);
    assert.equal(a.end, b.end);
    assert.equal(a.s.log.length, steps.length, `workout ${k}: every set is there`);
    for (const m of a.moves) {
      given += 1;
      assert.ok(m.row.reps >= m.plan && m.next.set < m.next.of && m.step.restSec >= 60, `workout ${k}: after ${m.step.ex} ${m.step.set}`);
      assert.ok(m.sec >= 15 && m.sec <= MOVE_SEC && m.left >= m.sec + 19.5, `workout ${k}: room for it`);
    }
    assert.ok(a.s.moves.every((m) => m.did), 'none is left open');
  }
  assert.ok(given > 300, `${given} moves in 300 workouts`);
});

test('every move has a film and one short line that says which side', () => {
  for (const id of ['hip-hold', 'ankle-rock', 'bench-reach']) assert.ok(isMove(id));
  assert.equal(moveLine({ id: 'hip-hold', side: 'right' }), 'Right knee down. Tuck your hips under, then ease them forward.');
  for (const id of ['hip-hold', 'ankle-rock', 'bench-reach']) assert.ok(moveLine({ id, side: 'left' }).length <= 64);
});

test('every move that a workout comes to was fetched before it', () => {
  for (const id of Object.keys(DAYS)) for (const pairs of [true, false]) {
    const steps = day(id, pairs), had = movesFor(new Session(steps));
    for (const m of lift(steps, { dice: luck(3) }).moves) assert.ok(had.includes(m.id), `${id}: ${m.id}`);
  }
});

test('while he shows the mistake the line names it, once a workout', () => {
  const m = { id: 'ankle-rock', side: 'left', sec: 20, taught: false };
  assert.deepEqual([2, 5.5, 12].map((t) => moveUnder({ ...m, t }).tone ?? ''), ['', 'wrong', '']);
  assert.equal(moveUnder({ ...m, t: 5.5 }).say, 'heel coming up');
  assert.equal(moveUnder({ ...m, t: 5.5, taught: true }).say, moveLine(m));
});
