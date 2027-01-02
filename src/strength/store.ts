/**
 * Kept on the phone (localStorage, one JSON value): the lifter's kit, the
 * program settings (days per week, phase, short-day switch, start date for
 * the 5-week blocks, the day the four-day week was picked and its missed days), each lift's own numbers (weights move on after a
 * session, read back by lift on every day it appears), and a short list of
 * past sessions. A Map-backed stand-in works for tests. Demo sessions are
 * never saved. v2: the program replaced the v1 templates, so v1 data is
 * left alone rather than read. Each session is also a row of its own, all of
 * them kept (lift-rows.ts, ADR 0065); the screens read this value.
 */
import { DEFAULT_KIT } from './library.ts';
import { DEFAULT_DAYS, SPLITS } from './program.ts';
import { liftDay } from '../day.ts';
import { partOf } from './kit.ts';
import { rootOf, whole } from './visits.ts';
import { withJoined } from './week-plan.ts';
import { K } from '../saved-keys.ts';
import type { Detail, Finished, Kit, NumbersByLift } from './shapes.ts';
import type { Pending } from './watch-save.ts';

export const KEY = K.strength;
export const KEEP = 60;

/** A Storage-shaped object backed by a Map, for tests. */
export function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) };
}

/** So long the last change of gear can be taken back. */
const BACK_MS = 14 * 864e5;

const blank = (now: number): Saved => ({ kit: { ...DEFAULT_KIT }, days: DEFAULT_DAYS, phase: 'build', short: false, superset: true, startAt: now, lifts: {}, sessions: [], buddy: true, gearSeen: false, watch: null, watched: null,
  count: true, known: {}, // the figure counts along (count.ts); when a lift's teaching was last sent away, for that day only (teach.ts)
  // the four-day week (week-plan.ts): the day it was picked, the days setting it replaced until that is agreed or undone, and what each missed day was put down to
  planAt: null, was: null, misses: [],
  top: null, // what the lifter wears: 'bare', or a tank when nobody has chosen (wears.ts)
  away: null, // { at, kit }: what is different about the gear on that one day (kit.ts partOf)
  gearWas: null, // { at, kit, away }: what the last change of gear moved, as it was before, for the way back
  letGo: null, // the workout they ended for good with lifts left (visits.ts)
  asWritten: null, // workouts cut short whose lifts stay where they are (carry.ts): taken back by hand, or something was sore
  usual: null, // { at, weights: { lift: lb } }: what they say they usually lift, asked once before the first workout (usual-ui.ts); null until then
  effort: null, // [low, high] reps left at the end of a set, once chosen (build-up.ts effortOf)
  ease: null }); // the lighter first weeks (build-up.ts): null until they choose, so the page's own default holds
/** What is saved, by field; what each is for stands beside it above. A new one is copied to the other devices or said to stay here: home/sets-fit.ts. */
export type Saved = {
  kit: typeof DEFAULT_KIT, days: number, phase: string, short: boolean, superset: boolean, startAt: number, lifts: NumbersByLift, sessions: Finished[], buddy: boolean, gearSeen: boolean,
  watch: boolean|null, watched: Pending|null, count: boolean, known: Record<string, number>, planAt: number|null, was: number|null, misses: {day: string, why: string, at: number}[],
  top: string|null, away: {at: number, kit: Kit}|null, gearWas: {at: number, kit: Kit, away: Kit}|null, letGo: number|null, asWritten: number[]|null, usual: {at: number, weights: Record<string, number>}|null,
  effort: number[]|null, ease: boolean|null, hand?: Record<string, number>, forRows?: (Detail & {at: number})[],
};
/** Missed days kept: enough to see a reason come back. */
const MISSES = 20;
/** The plan a phone that already lifts moves to from the old default, with a note and a way back (ADR 0074). */
const MOVED = { from: 3, to: 4 };

/** What the phone holds, with whatever an older version lacked filled in. */
function readFrom(storage: KeepsShelf, now: number) {
  let saved: Loose = {};
  try {
    saved = JSON.parse(storage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    saved = {};
  }
  const fresh = blank(now);
  const data: Saved & {pick?: unknown, pickAt?: unknown} = { ...fresh, ...saved, kit: { ...fresh.kit, ...(saved.kit ?? {}) } };
  if (!(data.days in SPLITS)) data.days = DEFAULT_DAYS;
  delete data.pick; delete data.pickAt; // a workout looked at is never kept (main.ts `look`): kept, it stood in for today's all day, on every device (Dec 31)
  return { data, started: Boolean(saved.startAt), said: saved.days };
}

export class StrengthStore {
  declare storage: KeepsShelf; declare kept: Set<number>; declare unsaved: ((data: Saved) => void)[]; declare data: Saved; declare counted: {of: unknown, length: number, days: number, planAt: number, list: ReturnType<typeof whole>}|undefined;
  /** @param now start date for a fresh program */
  constructor(storage: KeepsShelf, now: number = Date.now()) {
    this.storage = storage;
    this.kept = new Set(); // sessions that have a row of their own, by `at`: only these may drop off the end of the list
    this.unsaved = []; // changes a full phone turned down, made again with the next one
    const { data, started, said } = readFrom(storage, now);
    this.data = data;
    if (data.planAt == null) {
      const move = started && said === MOVED.from;
      this.edit((d) => {
        d.planAt = liftDay(now);
        if (move) Object.assign(d, { days: MOVED.to, was: MOVED.from });
      });
    }
  }

  /**
   * Every change goes through here: made to what the phone holds now, not to what this page read when it opened, so two
   * open pages don't undo each other.
   * @param o again: made once more with the next change if the phone has no room now
   * @returns whether it is on the phone
   */
  edit(change: (data: Saved) => void, { again = true }: {again?: boolean} = {}): boolean {
    const now = () => {
      const { data } = readFrom(this.storage, this.data.startAt);
      for (const c of this.unsaved) c(data);
      return data;
    };
    const data = now();
    change(data);
    try {
      const text = JSON.stringify(data);
      this.storage.setItem(KEY, text);
      if (this.storage.getItem(KEY) !== text) throw new Error('it did not read back');
      this.unsaved = [];
      this.data = data;
      return true;
    } catch { // storage full or blocked: the session still ran, and stays open until it is kept (main.ts)
      if (again) this.unsaved.push(change);
      this.data = again ? data : now();
      return false;
    }
  }

  /** The gear there is now: theirs, and what is different just today. */
  get kit() {
    return this.kitAt(Date.now());
  }

  kitAt(now: number | undefined) {
    return { ...this.data.kit, ...this.away(now)?.kit };
  }

  /** What is different just today (kit.ts partOf), or null. Yesterday's is over by itself. */
  away(now: number = Date.now()) {
    const { away } = this.data;
    return away && Object.keys(away.kit).length && liftDay(away.at) === liftDay(now) ? away : null;
  }

  setKit(kit: Kit) {
    this.edit((d) => { d.kit = { ...d.kit, ...kit }; });
  }

  /** The gear to keep when `kit`, made from today's, is for good: what is only missing today isn't gone with it. */
  lasting(kit: Loose, now = Date.now()) {
    return { ...this.data.kit, ...partOf(this.kitAt(now), kit) };
  }

  /**
   * Another set of gear, from now on or just today; what it was is kept beside it, so one tap puts it back. No weight of a lift is touched.
   * @param kit the whole of it, as it is to be today
   */
  setGear(kit: Loose, { today = false, now = Date.now() }: {today?: boolean, now?: number} = {}) {
    const away = this.away(now), had = this.data.kit, lasting = today ? had : this.lasting(kit, now);
    this.edit((d) => {
      d.gearWas = { at: now, kit: partOf(lasting, { ...DEFAULT_KIT, ...had }), away: away?.kit ?? {} };
      Object.assign(d, { kit: lasting, away: today || away ? { at: now, kit: partOf(lasting, kit) } : d.away ?? null });
    });
  }

  /** The last change of gear, while there is a way back from it: two weeks, and one for a day alone no longer than that day. */
  gearBack(now = Date.now()): Saved['gearWas'] {
    const was = this.data.gearWas;
    return was && now - was.at < BACK_MS && (Object.keys(was.kit).length || liftDay(was.at) === liftDay(now)) ? was : null;
  }

  /** What the last change of gear moved, as it was before; what has changed since, here or on another device, stays. @returns was there one */
  undoGear(now = Date.now()): boolean {
    const was = this.gearBack(now);
    if (!was) return false;
    this.edit((d) => { Object.assign(d, { kit: { ...d.kit, ...was.kit }, away: { at: now, kit: liftDay(was.at) === liftDay(now) ? was.away : this.away(now)?.kit ?? {} }, gearWas: null }); });
    return true;
  }

  get lifts() {
    return this.data.lifts;
  }

  /** Merge per-lift numbers set by hand. When is kept beside them (hand), so that a workout from before then, arriving later, leaves them (settle.ts). */
  setLifts(updates: NumbersByLift, now = Date.now()) {
    this.edit((d) => {
      mergeLifts(d, updates);
      byHand(d, Object.keys(updates), now);
      for (const [ex, v] of Object.entries(updates)) if (d.usual?.weights[ex] && v.weight) d.usual.weights[ex] = v.weight; // the newest word on it
    });
  }

  /** What they say they usually lift, lb by lift; none of them known is an answer too, and it isn't asked again. @param said the ones they said just now: only those are newer than a weight set by hand */
  setUsual(weights: Record<string, number>, now = Date.now(), said: Loose = weights) {
    this.edit((d) => {
      d.usual = { at: now, weights };
      for (const ex of Object.keys(said)) if (d.lifts[ex]) delete d.lifts[ex].own; // said later than set by hand: the newest word on it
    });
  }

  /** Back to the program's starting numbers for these lifts. */
  resetLifts(exIds: string[], now = Date.now()) {
    this.edit((d) => {
      for (const ex of exIds) delete d.lifts[ex];
      byHand(d, exIds, now);
    });
  }

  /** Days per week, phase, short day, supersets, the gym buddy on or off, gear cards seen, the watch on or off, the workout waiting for its reps. */
  setPrefs(p: Partial<Saved>, now = Date.now()) {
    this.edit((d) => {
      if (p.days !== undefined && p.days !== d.days) d.planAt = liftDay(now);
      const { days, phase, short, superset, buddy, gearSeen, watch, watched, ease, count, known, effort, letGo, top } = p, set = { days, phase, short, superset, buddy, gearSeen, watch, watched, ease, count, known, effort, letGo, top };
      Object.assign(d, Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined)));
      if (p.days !== undefined) d.was = null;
    });
  }

  /** The new plan is fine: its note goes. */
  keepPlan() {
    this.edit((d) => { d.was = null; });
  }

  /** What a missed day was put down to. @param day "2026-12-28" @param why one of week-plan.ts REASONS */
  addMiss(day: string, why: string, now: number = Date.now()) {
    this.edit((d) => { d.misses = [...(d.misses ?? []).filter((m) => m.day !== day), { day, why, at: now }].slice(-MISSES); });
  }

  /**
   * Keep a finished session's summary (newest first), the weights it leaves, and what its row needs, in one go. A session
   * finished twice (the page closed between the two) is there once, and moves the weights once. One the phone has no room
   * for isn't kept here at all: the lift is still open, and may go on.
   * @param lifts per-lift numbers for next time @param detail liftDetail() in lift-rows.ts
   *   asWritten: its lifts aren't moved into another workout
   * @returns whether it is on the phone
   */
  addSession(sum: Finished, lifts: NumbersByLift = {}, detail: Detail|null = null, { asWritten = false }: {asWritten?: boolean} = {}): boolean {
    return this.edit((d) => {
      if (sum.at !== undefined && d.sessions.some((s) => s.at === sum.at)) return;
      mergeLifts(d, lifts);
      if (detail) forRow(d, sum.at, detail);
      if (asWritten) staysAsWritten(d, rootOf(sum));
      d.sessions = [sum, ...d.sessions].filter((s, i: number) => i < KEEP || !this.kept.has(s.at));
    }, { again: false });
  }

  /** What the plan and the progress count: a workout in two goes is one (visits.ts). Worked out once for every list. By a workout's own time, look in `data.sessions`. */
  get sessions() {
    const { sessions, days } = this.data, planAt = this.data.planAt ?? this.data.startAt, was = this.counted;
    if (was?.of === sessions && was.length === sessions.length && was.days === days && was.planAt === planAt) return was.list;
    const now = { of: sessions, length: sessions.length, days, planAt, list: withJoined(whole(sessions), { days, planAt }) };
    this.counted = now;
    return now.list;
  }
}

const byHand = (data: Saved, exIds: string[], at: number) => { data.hand = { ...data.hand, ...Object.fromEntries(exIds.map((ex: string) => [ex, at])) }; };

/** @param updates per-lift numbers, laid over what each lift has; a new weight ends a lighter start and a lighter day (progression.ts liftUpdates) */
export function mergeLifts(data: {lifts: NumbersByLift}, updates: NumbersByLift) {
  for (const [ex, v] of Object.entries(updates)) {
    const had = data.lifts[ex] ?? {};
    data.lifts[ex] = { ...had, ...(v.weight && had.start && { start: 0 }), ...(v.weight && had.day && { day: 0 }), ...(v.own && v.weight !== had.weight && { last: 'set' }), ...v };
  }
}

/** A workout whose lifts stay where they are (carry.ts), or no longer. @param at its first go's time */
export function staysAsWritten(d: {asWritten?: number[]|null}, at: number, on = true) {
  d.asWritten = [...(d.asWritten ?? []).filter((x) => x !== at), ...(on ? [at] : [])].slice(-8);
}

/** What a lift's row needs beyond its summary waits here until the row has it: a page can close in between. Three at most, for a browser that keeps no rows. */
export function forRow(data: Saved, at: number, detail: Detail) {
  data.forRows = [{ at, ...detail }, ...(data.forRows ?? []).filter((x) => x.at !== at)].slice(0, 3);
}
