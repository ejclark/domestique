/**
 * The watch's sets against the workout's (ADR 0042). The gym buddy knows which lift and when each set ended; the watch
 * knows how many times the wrist moved. A watch set belongs to the set whose time holds its middle: from the Done
 * before to this Done. Nothing here is saved: it says what the watch saw and which sets need a look, and the lifter
 * taps.
 *
 * A count is only taken over the plan's number, never over one the lifter gave. It is put up for a look when it is
 * missing, when two watch sets fall in one, or when it is further off than a set usually ends from its plan.
 */
import { EXERCISES } from './library.ts';

/** Further than this from the logged reps and somebody should look: our guess, to be set from real workouts. */
export const NEAR = 2;

/**
 * @typedef {{i: number, ex: string, name: string, set: number, of: number, logged: number, told: boolean,
 *   watch: number|null, reps: number, look: null|'missed'|'split'|'far'|'told'}} Row
 *   i: place in the log; watch: its count, per side for a one-side lift; reps: what Save would keep; look: why to check it
 */
export type Row = {i: number, ex: string, name: string, set: number, of: number, logged: number, told: boolean,   watch: number|null, reps: number, look: null|'missed'|'split'|'far'|'told'};

/** One-side lifts are logged per side, and the watch may have counted one arm or both: the nearer reading. */
function perSide(n, ex, logged) {
  const half = Math.round(n / 2);
  return EXERCISES[ex]?.side && Math.abs(half - logged) < Math.abs(n - logged) ? half : n;
}

/**
 * @param log Session.log; t: when the set ended
 * @param sets parseFit().sets
 * @param from when the workout started
 * @returns rows: working sets only; extra: watch sets with reps that fit no set
 */
export function matchSets(log: {ex: string, name?: string, kind: string, set?: number, of?: number, reps: number, told?: boolean, toldReps?: boolean, t?: number}[], sets: {start: number, sec: number, reps: number|null}[], from: number): {rows: Row[], extra: number} {
  const mine = log.map(() => []);
  let extra = 0;
  for (const s of sets) {
    const mid = s.start + (s.sec * 1000) / 2;
    const i = mid < from ? -1 : log.findIndex((r) => mid <= r.t);
    if (i >= 0) mine[i].push(s);
    else if (s.reps) extra += 1;
  }
  const rows = log.flatMap((r, i): Row[] => {
    if (r.kind !== 'work') return [];
    const counted = mine[i].filter((s) => s.reps);
    const total = counted.reduce((n, s) => n + s.reps, 0);
    const watch = counted.length ? perSide(total, r.ex, r.reps) : null;
    const told = Boolean(r.toldReps);
    const look = watch === null ? (told ? null : 'missed') : watch === r.reps ? null : told ? 'told' : counted.length > 1 ? 'split' : Math.abs(watch - r.reps) > NEAR ? 'far' : null;
    return [{ i, ex: r.ex, name: r.name, set: r.set, of: r.of, logged: r.reps, told, watch, reps: watch === null || look ? r.reps : watch, look }];
  });
  return { rows, extra };
}

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Why a set is up for a look, in the lifter's words. */
export function lookText(r: Row) {
  if (r.look === 'missed') return `The watch missed it. Planned ${r.logged}.`;
  if (r.look === 'told') return `You said ${r.logged}, the watch counted ${r.watch}.`;
  if (r.look === 'split') return `The watch split it in two, ${r.watch} in all. Planned ${r.logged}.`;
  return `The watch counted ${r.watch}. Planned ${r.logged}.`;
}

/** The card's top line and the quiet one under it. */
export function matchText({ rows, extra }: {rows: Row[], extra: number}) {
  const counted = rows.filter((r) => r.watch !== null).length;
  const look = rows.filter((r) => r.look).length;
  return {
    title: `Your watch counted ${counted} of ${plural(rows.length, 'set')}`,
    sub: `${look ? `${plural(look, 'set')} to check, then save.` : 'They all fit. Save to keep them.'}${extra ? ` It also counted ${plural(extra, 'set')} outside your workout, left out.` : ''}`,
  };
}

/** Each lift with its sets' reps in order, for the sets that need no look. */
export function liftLines(rows: Row[]) {
  const by = new Map();
  for (const r of rows) by.set(r.ex, [...(by.get(r.ex) ?? []), r]);
  return [...by.values()].map((rs) => ({ name: rs[0].name, reps: rs.map((r) => String(r.reps)).join(', ') }));
}
