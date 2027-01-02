/** What the lifting page has saved of the made-up lifter, his last workout still open with every set in: for the pictures and the tests. PRETEND. */
import { pretendRows } from './pretend.mts';

const HOUR = 3600000;

/** The page's value and rows as they stand before the last workout is closed. */
export function seedOf({ days = 60, away = [], hard = [] }: { days?: number; away?: any; hard?: any } = {}) {
  const rows = pretendRows(days, away), last = rows.at(-1), before = rows.slice(0, -1);
  const sum = (r) => ({ at: r.at, dayId: r.dayId, name: r.name, coached: true, minutes: 48, setsDone: r.log.length, setsPlanned: r.log.length, reps: r.log.reduce((a, l) => a + l.reps, 0), upCount: 1, lifts: r.items.map((it) => ({ ex: it.ex, name: it.ex, done: it.sets, sets: '', nextText: '' })) });
  const steps = last.items.flatMap((it, k) => Array.from({ length: it.sets }, (_, s) => ({ kind: 'work', ex: it.ex, name: it.ex, item: k, set: s + 1, sets: it.sets, reps: it.reps, weight: it.weight, load: 'each', restSec: 90, low: it.low, high: it.high })));
  const ended = last.at + 48 * 60000;
  const nth: Record<string, number> = {}, log = last.log.map((l) => ({ ...l, set: l.set ?? (nth[l.ex] = (nth[l.ex] ?? 0) + 1) })); // as the page writes a set down
  return {
    now: ended + 20000,
    value: { days: 4, planAt: rows[0].at - 11 * HOUR, startAt: rows[0].at - 11 * HOUR, buddy: false, watch: false, gearSeen: true, usual: { at: 1, weights: {} }, lifts: {}, sessions: before.map(sum).reverse() },
    rows: before.map((r) => ({ ...sum(r), ...r, id: r.at })),
    body: { hard: before.slice(-hard.length).map((r, i) => ({ at: r.at, n: hard[i] })) },
    open: { savedAt: ended, dayId: last.dayId, watch: false, gate: false, answer: '', pace: null, workout: { id: last.dayId, name: last.name, items: last.items },
      session: { steps, phase: 'checkin', i: steps.length - 1, log, pending: null, startedAt: last.at, awayMs: 0, dropped: null, chosen: null, raised: [], limits: [], times: {}, stillFrom: null } },
  };
}
