/**
 * A made-up lifter for the progress screen's tests and pictures: four days a week from the first day of the line, weights
 * that creep up, tape readings and energy. Every number is invented; none is anyone's.
 */
import { DAYS, SPLITS } from '../../src/strength/program.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { LINE, dayStart } from '../../src/strength/finish-line.ts';

const DAY_MS = 86400000;
const WEEKDAY = [0, 1, 3, 4]; // Mon, Tue, Thu, Fri
const STEP = { each: 2.5, one: 5, ez: 5, plates: 2.5, band: 0, body: 0 };

/** One saved workout, as its row is kept (lift-rows.ts). @param did what each lift was done at */
export function madeUpRow(dayId, at, did: (item: Loose) => {weight: number, reps: number}) {
  const items = DAYS[dayId].items.map((it) => ({ ...it, slot: it.ex }));
  const log = items.flatMap((it): {kind: string, ex: string, weight: number, reps: number, set?: number, rir?: number}[] => Array.from({ length: it.sets }, (_, k) => ({ kind: 'work', ex: it.ex, set: k + 1, rir: 2, ...did(it) })));
  return { id: at, at, dayId, name: DAYS[dayId].name, coached: true, minutes: 36, setsDone: log.length, setsPlanned: log.length, reps: 0, lifts: [], items, log, end: at + 36 * 60000 };
}

/**
 * All of it up to a moment.
 * @param o miss: which workouts of the plan were skipped, 0 for the first; stall: lifts that never go up
 */
export function madeUpLifter(now: number, { miss = [], stall = [], tape = true, before = true }: {miss?: number[], stall?: string[]; tape?: boolean; before?: boolean } = {}) {
  const t0 = dayStart(LINE.from);
  const rows = [];
  const energy = [];
  if (before) {
    const at = t0 - 4 * DAY_MS + 20 * 3600000;
    if (at < now) { rows.push(madeUpRow('easy', at, (it) => ({ weight: it.weight, reps: it.reps }))); energy.push({ at, n: 2 }); }
  }
  for (let k = 0; k < LINE.weeks * 4; k++) {
    const week = Math.floor(k / 4);
    const at = t0 + (week * 7 + WEEKDAY[k % 4]) * DAY_MS + 7 * 3600000;
    if (at > now || miss.includes(k)) continue;
    rows.push(madeUpRow(SPLITS[4].days[k % 4], at, (it) => (stall.includes(it.ex) ? { weight: it.weight, reps: it.reps }
      : { weight: it.weight + Math.floor(week / 2) * STEP[EXERCISES[it.ex].load], reps: it.low + 1 + (week % 2) * 2 })));
    energy.push({ at, n: Math.min(5, 2 + ((k * 7) % 3 ? 1 : 0) + Math.floor(week / 4)) });
  }
  const readings = [{ day: '2026-12-24', arm: 11, chest: 33 }, { day: '2027-01-15', arm: 11.15, chest: 33.25 }, { day: '2027-02-26', arm: 11.4, chest: 33.75 }];
  return { rows, body: { energy, tape: tape ? readings.filter((r) => dayStart(r.day) < now) : [] } };
}
