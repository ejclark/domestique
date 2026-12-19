/**
 * Kept on the phone (localStorage, one JSON value): the lifter's kit, their
 * edited workouts (weights move on after each session) and a short list of
 * past summaries. A Map-backed stand-in works for tests. Demo sessions are
 * never saved.
 */
import { DEFAULT_KIT, TEMPLATES } from './library.js';

export const KEY = 'domestique:strength:v1';
export const KEEP = 60;

/** A Storage-shaped object backed by a Map, for tests. */
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}

const blank = () => ({ kit: { ...DEFAULT_KIT }, workouts: {}, sessions: [], superset: true, pick: 'a' });

export class StrengthStore {
  constructor(storage) {
    this.storage = storage;
    try {
      this.data = { ...blank(), ...JSON.parse(storage.getItem(KEY) ?? '{}') };
    } catch {
      this.data = blank();
    }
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

  /** The workout as the lifter last left it, or the template. */
  workout(id) {
    const base = TEMPLATES[id];
    const mine = this.data.workouts[id];
    return structuredClone(mine ?? base);
  }

  setWorkout(w) {
    this.data.workouts[w.id] = structuredClone(w);
    this.save();
  }

  /** Back to the template for one workout. */
  resetWorkout(id) {
    delete this.data.workouts[id];
    this.save();
  }

  setPrefs({ superset, pick }) {
    if (superset != null) this.data.superset = Boolean(superset);
    if (pick != null) this.data.pick = pick;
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
