/**
 * Kept on the phone (localStorage, one JSON value): the lifter's kit, the
 * program settings (days per week, phase, short-day switch, start date for
 * the 5-week blocks), each lift's own numbers (weights move on after a
 * session, read back by lift on every day it appears), and a short list of
 * past sessions. A Map-backed stand-in works for tests. Demo sessions are
 * never saved. v2: the program replaced the v1 templates, so v1 data is
 * left alone rather than read. Each session is also a row of its own, all of
 * them kept (lift-rows.js, ADR 0065); the screens read this value.
 */
import { DEFAULT_KIT } from './library.js';
import { DEFAULT_DAYS, SPLITS } from './program.js';
import { K } from '../saved.js';

export const KEY = K.strength;
export const KEEP = 60;

/** A Storage-shaped object backed by a Map, for tests. */
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}

const blank = (now) => ({ kit: { ...DEFAULT_KIT }, days: DEFAULT_DAYS, phase: 'build', short: false, superset: true, startAt: now, lifts: {}, sessions: [], pick: null, buddy: true, gearSeen: false, watch: null, watched: null });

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
  return { data, started: Boolean(saved.startAt) };
}

export class StrengthStore {
  /** @param {Storage} storage @param {number} [now] start date for a fresh program */
  constructor(storage, now = Date.now()) {
    this.storage = storage;
    this.kept = new Set(); // sessions that have a row of their own, by `at`: only these may drop off the end of the list
    const { data, started } = readFrom(storage, now);
    this.data = data;
    this.saved = true;
    if (!started) this.edit(() => {});
  }

  /**
   * Every change goes through here: made to what the phone holds now, not to what this page read when it opened, so two
   * open pages don't undo each other. After a save that failed, this page's own copy is the newer one.
   * @param {(data: object) => void} change @returns {boolean} whether it is on the phone
   */
  edit(change) {
    if (this.saved) this.data = readFrom(this.storage, this.data.startAt).data;
    change(this.data);
    try {
      const text = JSON.stringify(this.data);
      this.storage.setItem(KEY, text);
      this.saved = this.storage.getItem(KEY) === text;
    } catch {
      this.saved = false; // storage full or blocked: the session still ran, and stays open until it is kept (main.js)
    }
    return this.saved;
  }

  get kit() {
    return this.data.kit;
  }

  setKit(kit) {
    this.edit((d) => { d.kit = { ...d.kit, ...kit }; });
  }

  get lifts() {
    return this.data.lifts;
  }

  /** Merge per-lift numbers (from progression.liftUpdates or an edit). */
  setLifts(updates) {
    this.edit((d) => mergeLifts(d, updates));
  }

  /** Back to the program's starting numbers for these lifts. */
  resetLifts(exIds) {
    this.edit((d) => { for (const ex of exIds) delete d.lifts[ex]; });
  }

  /** Days per week, phase, short day, supersets, the day being looked at, the gym buddy on or off, gear cards seen, the watch on or off, the workout waiting for its reps. */
  setPrefs(p) {
    this.edit((d) => {
      for (const k of ['days', 'phase', 'short', 'superset', 'pick', 'buddy', 'gearSeen', 'watch', 'watched']) if (p[k] !== undefined) d[k] = p[k];
      if (p.days !== undefined) d.pick = null;
    });
  }

  /**
   * Keep a finished session's summary (newest first), and the weights it leaves, in one go. A session finished twice (the
   * page closed between the two) is there once, and moves the weights once.
   * @param {object} sum @param {object} [lifts] per-lift numbers for next time @returns {boolean} whether it is on the phone
   */
  addSession(sum, lifts = {}) {
    return this.edit((d) => {
      d.pick = null;
      if (sum.at !== undefined && d.sessions.some((s) => s.at === sum.at)) return;
      mergeLifts(d, lifts);
      d.sessions = [sum, ...d.sessions].filter((s, i) => i < KEEP || !this.kept.has(s.at));
    });
  }

  get sessions() {
    return this.data.sessions;
  }
}

/** @param {object} data @param {object} updates per-lift numbers, laid over what each lift has */
export function mergeLifts(data, updates) {
  for (const [ex, v] of Object.entries(updates)) data.lifts[ex] = { ...(data.lifts[ex] ?? {}), ...v };
}
