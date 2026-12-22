/**
 * Kept on the phone (localStorage, one JSON value): the lifter's kit, the
 * program settings (days per week, phase, short-day switch, start date for
 * the 5-week blocks), each lift's own numbers (weights move on after a
 * session, read back by lift on every day it appears), and a short list of
 * past sessions. A Map-backed stand-in works for tests. Demo sessions are
 * never saved. v2: the program replaced the v1 templates, so v1 data is
 * left alone rather than read.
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

export class StrengthStore {
  /** @param {Storage} storage @param {number} [now] start date for a fresh program */
  constructor(storage, now = Date.now()) {
    this.storage = storage;
    let saved = {};
    try {
      saved = JSON.parse(storage.getItem(KEY) ?? '{}') ?? {};
    } catch {
      saved = {};
    }
    const fresh = blank(now);
    this.data = { ...fresh, ...saved, kit: { ...fresh.kit, ...(saved.kit ?? {}) } };
    if (!SPLITS[this.data.days]) this.data.days = DEFAULT_DAYS;
    if (!saved.startAt) this.save();
  }

  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: the session still ran */
    }
  }

  get kit() {
    return this.data.kit;
  }

  setKit(kit) {
    this.data.kit = { ...this.data.kit, ...kit };
    this.save();
  }

  get lifts() {
    return this.data.lifts;
  }

  /** Merge per-lift numbers (from progression.liftUpdates or an edit). */
  setLifts(updates) {
    for (const [ex, v] of Object.entries(updates)) this.data.lifts[ex] = { ...(this.data.lifts[ex] ?? {}), ...v };
    this.save();
  }

  /** Back to the program's starting numbers for these lifts. */
  resetLifts(exIds) {
    for (const ex of exIds) delete this.data.lifts[ex];
    this.save();
  }

  /** Days per week, phase, short day, supersets, the day being looked at, the gym buddy on or off, gear cards seen, the watch on or off, the workout waiting for its reps. */
  setPrefs(p) {
    for (const k of ['days', 'phase', 'short', 'superset', 'pick', 'buddy', 'gearSeen', 'watch', 'watched']) if (p[k] !== undefined) this.data[k] = p[k];
    if (p.days !== undefined) this.data.pick = null;
    this.save();
  }

  /** Keep a finished session's summary (newest first, KEEP at most). */
  addSession(sum) {
    this.data.sessions = [sum, ...this.data.sessions].slice(0, KEEP);
    this.save();
  }

  get sessions() {
    return this.data.sessions;
  }
}
