/**
 * Walks a case of limits-cases.ts through the real parts: the day as the page plans it, the sets, the gym buddy with a
 * microphone, the numbers kept for next time. Only the page itself is left out (limits-page.test.ts holds its taps).
 */
import { gym } from './buddy-gym.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { historyOf, typedLimit } from '../../src/strength/limits.ts';
import { nextLoads } from '../../src/strength/next-load.ts';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { summarize, sessionLifts } from '../../src/strength/summary.ts';

const MON = new Date(2030, 0, 7, 7).getTime();
const CALLED = { row: 'row', 'hammer-curl': 'curl', curl: 'curl', 'db-bench': 'bench' };
const at = (n) => new Date(2030, 0, 7 + n, 7).getTime();

/** What the lifter does with the question once it is up: nothing, or an answer said out loud. */
export async function walkDay(day, { sessions, lifts, answer = 'no thanks' }) {
  const now = at(day.on);
  const mine = { ...lifts, ...Object.fromEntries(Object.entries(day.lifts ?? {}).map(([ex, weight]) => [ex, { weight, guess: false }])), ...Object.fromEntries(Object.entries(day.guess ?? {}).map(([ex, weight]) => [ex, { weight, guess: true }])) };
  const s = { days: 4, kit, lifts: mine, sessions, startAt: MON - 21 * 86400000, now, ease: day.full ? false : null, usual: day.said ? { at: now, weights: day.said } : null }; // said: what they usually lift, asked before a first workout
  const history = historyOf(sessions, now);
  const typed = Object.entries<number>(day.edit ?? {}).map(([ex, lb]) => {
    const was = dayPlan(day.day, s).items.find((it) => it.ex === ex);
    const over = typedLimit(ex, lb, { was, history, kit });
    if (!over) mine[ex] = { ...mine[ex], weight: lb, guess: false };
    return over;
  }).filter(Boolean);
  const workout = dayPlan(day.day, s);
  const g = gym({ key: null, workout, superset: !workout.straight, warmup: true, at: now, history, hurt: day.hurt ?? null });
  const { session, limits } = g;
  const opens = Object.fromEntries(workout.items.map((it) => [it.ex, it.weight]));
  const nth: Loose = {};
  const settle = async () => { if (limits.open) await g.say(answer); };
  const ask = async (what, row) => {
    const other = row && session.next?.ex !== row.ex; // in a pair the other lift is on the screen: a weight for this one is said with its name
    if (what === 'heavier') await g.say(other ? 'too light' : 'heavier');
    else if (what === 'tap') {
      const up = nextLoads(session, row, kit).find((l) => l.way === 'up');
      if (!up) throw new Error(`no heavier button after ${row.name}`);
      g.tap(() => limits.pick(row, up.weight));
    } else if (what?.make) await g.say(`make it ${what.make}${other ? ` on the ${CALLED[row.ex]}` : ''}`);
    else if (what?.used) await g.say(`I used ${what.used} pounds`);
    await g.wait(1);
    await settle();
  };
  const before = async (step) => {
    if (step?.kind === 'work' && step.set === 1 && day.first?.[step.ex]) await ask(day.first[step.ex], null);
  };
  await g.say('ready');
  for (let guard = 0; guard < 80 && session.phase !== 'done'; guard++) {
    if (session.phase === 'set') {
      await g.wait(30);
      const { step } = session;
      g.play(session.done(g.now()));
      const row = session.log.at(-1);
      if (step.kind === 'work') {
        const did = day.sets?.[step.ex]?.[(nth[step.ex] = (nth[step.ex] ?? -1) + 1)] ?? {};
        if (did.reps != null) session.adjust({ reps: did.reps });
        if (did.ask?.fix) session.adjust({ weight: did.ask.fix });
        g.left(did.left ?? 3);
        await settle();
        if (did.ask && !did.ask.fix && (session.phase as string) === 'rest') await ask(did.ask, row);
      }
      await before(session.next);
    }
    if (session.phase === 'rest') {
      await g.wait(2);
      if (session.phase === 'rest') g.play(session.skipRest(g.now()));
    }
  }
  const sum = summarize(workout, session.log, kit, { startedAt: now, endedAt: g.now(), setsPlanned: session.view(0).setsTotal });
  const next = nextForWorkout(workout, session.log, kit);
  const kept = { dayId: day.day, name: workout.name, at: now, setsDone: sum.setsDone, setsPlanned: sum.setsPlanned, lifts: sessionLifts(sum) };
  const updates = liftUpdates(workout, next, {});
  const after = { ...mine };
  for (const [ex, v] of Object.entries(updates)) after[ex] = { ...after[ex], ...v };
  const ended = Object.fromEntries(workout.items.map((it) => [it.ex, session.log.findLast((r) => r.ex === it.ex && r.kind === 'work')?.weight]));
  return { g, workout, opens, ended, said: [...typed, ...limits.said], next, sessions: [kept, ...sessions], lifts: after };
}

/** @returns one a day */
export async function walk(c, o = {}): Promise<Awaited<ReturnType<typeof walkDay>>[]> {
  const out = [];
  let state = { sessions: [], lifts: {} };
  for (const day of c.days) {
    const r = await walkDay(day, { ...state, ...o });
    out.push(r);
    state = { sessions: r.sessions, lifts: r.lifts };
  }
  return out;
}
