/**
 * Kept on the phone (localStorage, one JSON value): the lifter's kit, the
 * program settings (days per week, phase, short-day switch, start date for
 * the 5-week blocks, the four-day week's first day and its missed days), each lift's own numbers (weights move on after a
 * session, read back by lift on every day it appears), and a short list of
 * past sessions. A Map-backed stand-in works for tests. Demo sessions are
 * never saved. v2: the program replaced the v1 templates, so v1 data is
 * left alone rather than read. Each session is also a row of its own, all of
 * them kept (lift-rows.js, ADR 0065); the screens read this value.
 */
import { DEFAULT_KIT } from './library.js';
import { DEFAULT_DAYS, SPLITS } from './program.js';
import { dayAt, startOf } from './week-plan.js';
import { partOf } from './kit.js';
import { whole } from './visits.js';
import { K } from '../saved-keys.js';

export const KEY = K.strength;
export const KEEP = 60;

/** A Storage-shaped object backed by a Map, for tests. */
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}

const blank = (now) => ({ kit: { ...DEFAULT_KIT }, days: DEFAULT_DAYS, phase: 'build', short: false, superset: true, startAt: now, lifts: {}, sessions: [], pick: null, buddy: true, gearSeen: false, watch: null, watched: null,
  count: true, known: {}, // the figure counts along (count.js); when a lift's teaching was last sent away, for that day only (teach.js)
  // the four-day week (week-plan.js): its first day, the days setting it replaced until that is agreed or undone, and what each missed day was put down to
  planAt: null, was: null, misses: [],
  top: null, // what the lifter wears: 'bare', or a tank when nobody has chosen (wears.js)
  away: null, // { at, kit }: what is different about the gear on that one day (kit.js partOf)
  gearWas: null, // the gear before the last change of it, for the way back
  letGo: null, // the workout they ended for good with lifts left (visits.js)
  usual: null, // { at, weights: { lift: lb } }: what they say they usually lift, asked once before the first workout (usual-ui.js); null until then
  effort: null, // [low, high] reps left at the end of a set, once chosen (build-up.js effortOf)
  ease: null }); // the lighter first weeks (build-up.js): null until they choose, so the page's own default holds
/** Missed days kept: enough to see a reason come back. */
const MISSES = 20;
/** The plan a phone that already lifts moves to from the old default, with a note and a way back (ADR 0074). */
const MOVED = { from: 3, to: 4 };

/** What the phone holds, with whatever an older version lacked filled in. @param {Storage} storage @param {number} now */
function readFrom(storage, now) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    saved = {};
  }
  const fresh = blank(now);
  const data = { ...fresh, ...saved, kit: { ...fresh.kit, ...(saved.kit ?? {}) } };
  if (!SPLITS[data.days]) data.days = DEFAULT_DAYS;
  return { data, started: Boolean(saved.startAt), said: saved.days };
}

export class StrengthStore {
  /** @param {Storage} storage @param {number} [now] start date for a fresh program */
  constructor(storage, now = Date.now()) {
    this.storage = storage;
    this.kept = new Set(); // sessions that have a row of their own, by `at`: only these may drop off the end of the list
    this.unsaved = []; // changes a full phone turned down, made again with the next one
    const { data, started, said } = readFrom(storage, now);
    this.data = data;
    if (data.planAt == null) {
      const move = started && said === MOVED.from;
      this.edit((d) => {
        d.planAt = started && !move ? dayAt(now) : startOf(now); // a week under way goes on
        if (move) Object.assign(d, { days: MOVED.to, was: MOVED.from, pick: null });
      });
    }
  }

  /**
   * Every change goes through here: made to what the phone holds now, not to what this page read when it opened, so two
   * open pages don't undo each other.
   * @param {(data: object) => void} change @param {{again?: boolean}} [o] again: made once more with the next change if the phone has no room now
   * @returns {boolean} whether it is on the phone
   */
  edit(change, { again = true } = {}) {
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
    } catch { // storage full or blocked: the session still ran, and stays open until it is kept (main.js)
      if (again) this.unsaved.push(change);
      this.data = again ? data : now();
      return false;
    }
  }

  /** The gear there is now: theirs, and what is different just today. */
  get kit() {
    return this.kitAt(Date.now());
  }

  kitAt(now) {
    return { ...this.data.kit, ...this.away(now)?.kit };
  }

  /** What is different just today (kit.js partOf), or null. Yesterday's is over by itself. @param {number} [now] */
  away(now = Date.now()) {
    const { away } = this.data;
    return away && Object.keys(away.kit).length && new Date(away.at).toDateString() === new Date(now).toDateString() ? away : null;
  }

  setKit(kit) {
    this.edit((d) => { d.kit = { ...d.kit, ...kit }; });
  }

  /**
   * Another set of gear, from now on or just today; what it was is kept beside it, so one tap puts it back. No weight of a lift is touched.
   * @param {object} kit the whole of it, as it is to be @param {{today?: boolean, now?: number}} [o]
   */
  setGear(kit, { today = false, now = Date.now() } = {}) {
    const was = { kit: this.data.kit, away: this.away(now) };
    this.edit((d) => {
      d.gearWas = { ...was, at: now };
      if (today) d.away = { at: now, kit: partOf(d.kit, kit) };
      else Object.assign(d, { kit: { ...d.kit, ...kit }, away: was.away ? { at: now, kit: {} } : d.away ?? null }); // what they save now is what there is, today too
    });
  }

  /** The gear as it was before the last change. @returns {boolean} was there one */
  undoGear(now = Date.now()) {
    const { gearWas } = this.data;
    if (!gearWas) return false;
    this.edit((d) => { Object.assign(d, { kit: gearWas.kit, away: { at: now, kit: gearWas.away?.kit ?? {} }, gearWas: null }); });
    return true;
  }

  get lifts() {
    return this.data.lifts;
  }

  /** Merge per-lift numbers set by hand. When is kept beside them (hand), so that a workout from before then, arriving later, leaves them (settle.js). */
  setLifts(updates, now = Date.now()) {
    this.edit((d) => {
      mergeLifts(d, updates);
      byHand(d, Object.keys(updates), now);
      for (const [ex, v] of Object.entries(updates)) if (d.usual?.weights[ex] && v.weight) d.usual.weights[ex] = v.weight; // the newest word on it
    });
  }

  /** What they say they usually lift, lb by lift; none of them known is an answer too, and it isn't asked again. @param {object} [said] the ones they said just now: only those are newer than a weight set by hand */
  setUsual(weights, now = Date.now(), said = weights) {
    this.edit((d) => {
      d.usual = { at: now, weights };
      for (const ex of Object.keys(said)) if (d.lifts[ex]) delete d.lifts[ex].own; // said later than set by hand: the newest word on it
    });
  }

  /** Back to the program's starting numbers for these lifts. */
  resetLifts(exIds, now = Date.now()) {
    this.edit((d) => {
      for (const ex of exIds) delete d.lifts[ex];
      byHand(d, exIds, now);
    });
  }

  /** Days per week, phase, short day, supersets, the day being looked at, the gym buddy on or off, gear cards seen, the watch on or off, the workout waiting for its reps. */
  setPrefs(p, now = Date.now()) {
    this.edit((d) => {
      if (p.days !== undefined && p.days !== d.days) d.planAt = startOf(now);
      for (const k of ['days', 'phase', 'short', 'superset', 'pick', 'buddy', 'gearSeen', 'watch', 'watched', 'ease', 'count', 'known', 'effort', 'letGo', 'top']) if (p[k] !== undefined) d[k] = p[k];
      if (p.pick !== undefined) d.pickAt = now;
      if (p.days !== undefined) Object.assign(d, { pick: null, was: null });
    });
  }

  /** The new plan is fine: its note goes. */
  keepPlan() {
    this.edit((d) => { d.was = null; });
  }

  /** What a missed day was put down to. @param {string} day "2026-12-28" @param {string} why one of week-plan.js REASONS @param {number} [now] */
  addMiss(day, why, now = Date.now()) {
    this.edit((d) => { d.misses = [...(d.misses ?? []).filter((m) => m.day !== day), { day, why, at: now }].slice(-MISSES); });
  }

  /**
   * Keep a finished session's summary (newest first), the weights it leaves, and what its row needs, in one go. A session
   * finished twice (the page closed between the two) is there once, and moves the weights once. One the phone has no room
   * for isn't kept here at all: the lift is still open, and may go on.
   * @param {object} sum @param {object} [lifts] per-lift numbers for next time @param {object} [detail] liftDetail() in lift-rows.js
   * @returns {boolean} whether it is on the phone
   */
  addSession(sum, lifts = {}, detail = null) {
    return this.edit((d) => {
      d.pick = null;
      if (sum.at !== undefined && d.sessions.some((s) => s.at === sum.at)) return;
      mergeLifts(d, lifts);
      if (detail) forRow(d, sum.at, detail);
      d.sessions = [sum, ...d.sessions].filter((s, i) => i < KEEP || !this.kept.has(s.at));
    }, { again: false });
  }

  /** What the plan and the progress count: a workout in two goes is one (visits.js). By a workout's own time, look in `data.sessions`. */
  get sessions() {
    return whole(this.data.sessions);
  }
}

const byHand = (data, exIds, at) => { data.hand = { ...data.hand, ...Object.fromEntries(exIds.map((ex) => [ex, at])) }; };

/** @param {object} data @param {object} updates per-lift numbers, laid over what each lift has */
export function mergeLifts(data, updates) {
  for (const [ex, v] of Object.entries(updates)) data.lifts[ex] = { ...(data.lifts[ex] ?? {}), ...v };
}

/** What a lift's row needs beyond its summary waits here until the row has it: a page can close in between. Three at most, for a browser that keeps no rows. */
export function forRow(data, at, detail) {
  data.forRows = [{ at, ...detail }, ...(data.forRows ?? []).filter((x) => x.at !== at)].slice(0, 3);
}
