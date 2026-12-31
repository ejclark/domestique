/**
 * On-device ride log: 1 Hz samples plus events (connects, drops, cues,
 * screen on/off). Saved to localStorage as it goes so a reload or crash
 * keeps the ride, and downloadable as JSON for review after the ride.
 */

import { bringUp, formOf, UNDER_WAY } from './form.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';

const KEY = K.rideLog;
/** A kept ride not yet in Past rides, moved out of the next one's way (ride-keep.js files it). */
const ASIDE = K.unfiled;
const parse = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
/** Any second with a reading: without one there is no ride to keep. */
const hasRide = (data) => Boolean(data?.startedAt && data.samples?.some((s) => s.watts > 0 || s.hr > 0));

/** Thrown away with Discard in the app from before ADR 0046, which marked it only by this stop. */
const oldDiscard = (data) => data.open === undefined && data.events?.some((e) => e.type === 'ride-stop' && e.text === 'discarded after reload');

export class RideLog {
  static KEY = KEY;

  /** @param {Storage|null} [storage] localStorage, or null in tests */
  constructor(storage = phone) {
    this.storage = storage;
    this.data = { startedAt: null, version: null, samples: [], events: [] };
  }

  /**
   * Begin a fresh ride. The log of the last one is set aside first if Past rides doesn't have it, since save()
   * writes over it.
   * @param {number} nowMs
   * @param {string} version build the ride ran on
   */
  start(nowMs, version) {
    const kept = !this.storage || RideLog.setAside(this.storage);
    this.inTheWay = !kept; // the only copy of a ride: nothing is written over it (save)
    this.data = { startedAt: new Date(nowMs).toISOString(), version, form: formOf(UNDER_WAY), open: true, samples: [], events: [] };
    this.event(nowMs, 'ride-start');
    if (!kept) this.event(nowMs, 'set-aside-failed');
  }

  /**
   * @param {number} nowMs
   * @param {string} type
   * @param {object} [detail]
   */
  event(nowMs, type, detail = {}) {
    this.data.events.push({ t: nowMs, type, hidden: globalThis.document?.hidden ?? null, ...detail });
  }

  /**
   * @param {number} nowMs
   * @param {{hr: number|null, watts: number|null, rpm: number|null, mph: number|null}} live
   */
  sample(nowMs, live) {
    this.data.samples.push({ t: nowMs, ...live });
  }

  /**
   * Carry on a ride that a reload, or Stop, interrupted.
   * @param {object} data a saved log from waiting(), or this one's own
   * @param {number} nowMs
   */
  resume(data, nowMs) {
    this.data = data;
    this.inTheWay = false;
    Object.assign(this.data, { open: true, filed: false, dropped: false });
    // cut off or finished while paused: going on ends that pause too, or the file for Garmin stays stopped (fit-write.js)
    if (this.data.events.findLast((e) => e.type === 'pause' || e.type === 'resume')?.type === 'pause') this.event(nowMs, 'resume');
    this.event(nowMs, 'ride-resumed');
  }

  /** Write the log to storage; errors (quota) are recorded, not thrown. @returns {boolean} written */
  save() {
    if (!this.storage) return false;
    if (this.inTheWay && !RideLog.setAside(this.storage)) return false; // still no room to move it: this ride waits, and he is told
    this.inTheWay = false;
    try {
      this.data.savedAt = Date.now();
      this.storage.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch (err) {
      this.data.events.push({ t: Date.now(), type: 'save-failed', message: String(err) });
      return false;
    }
  }

  /** @returns {object|null} the last saved ride, if any */
  static loadSaved(storage = phone) {
    return bringUp(parse(storage?.getItem(KEY)), UNDER_WAY);
  }

  /**
   * The ride waiting for the rider's word: begun, and neither kept (Save) nor thrown away (Discard), however long
   * ago. A log from before ADR 0046 has no `open`; it waits if it was never stopped.
   * @param {Storage|null} storage @returns {object|null}
   */
  static waiting(storage) {
    const data = RideLog.loadSaved(storage);
    if (!hasRide(data) || data.dropped) return null;
    return data.open ?? !data.events?.some((e) => e.type === 'ride-stop') ? data : null;
  }

  /**
   * The ride left a moment ago on purpose (swap.js), readings or none: a ride by talk alone counts too.
   * @param {Storage|null} storage @returns {object|null}
   */
  static underWay(storage) {
    const data = RideLog.loadSaved(storage);
    return data?.startedAt && data.open && !data.dropped && Array.isArray(data.samples) ? data : null;
  }

  /** Does the last log hold this ride? Another page may have started one since. @param {Storage} storage @param {number} startedAt @returns {object|null} it */
  static of(storage, startedAt) {
    const data = RideLog.loadSaved(storage);
    return data && Date.parse(data.startedAt) === startedAt ? data : null;
  }

  /**
   * Change the last log's standing: open, dropped (deleted once the next ride starts), filed (Past rides has it whole).
   * @param {Storage} storage @param {object} change @param {number} [startedAt] only if it is this ride's
   * @returns {boolean} written, or nothing to change
   */
  static mark(storage, change, startedAt = null) {
    const data = startedAt === null ? RideLog.loadSaved(storage) : RideLog.of(storage, startedAt);
    if (!data) return true;
    try {
      storage.setItem(KEY, JSON.stringify({ ...data, ...change }));
      return true;
    } catch {
      return false; // no room, even for a word more
    }
  }

  /** Rides the rider kept that Past rides may not have yet: the last one and any set aside. @param {Storage} storage @returns {{key: string, data: object}[]} */
  static leftovers(storage) {
    const keys = Array.from({ length: storage.length ?? 0 }, (_, i) => storage.key(i)).filter((k) => k === KEY || k?.startsWith(ASIDE));
    const waits = RideLog.waiting(storage) !== null;
    return keys.filter((k) => k !== KEY || !waits).map((key) => ({ key, data: bringUp(parse(storage.getItem(key)), UNDER_WAY) })).filter(({ data }) => hasRide(data) && !data.filed && !data.dropped && !oldDiscard(data));
  }

  /** Past rides has this log whole: a set-aside copy goes, the last ride's stays for Replay and Download, marked. */
  static filed(storage, key, startedAt) {
    if (key !== KEY) return storage.removeItem(key);
    if (RideLog.loadSaved(storage)?.startedAt !== startedAt) return undefined; // another ride has started since
    if (!RideLog.mark(storage, { filed: true, open: false })) storage.removeItem(key); // no room to say so: left as it was it would be offered as unfinished
    return undefined;
  }

  /** Move a last ride that is neither filed nor thrown away out of the next one's way. @param {Storage} storage @returns {boolean} false when it couldn't be */
  static setAside(storage) {
    const data = RideLog.loadSaved(storage);
    if (!hasRide(data) || data.filed || data.dropped || oldDiscard(data)) return true;
    const raw = storage.getItem(KEY);
    try {
      storage.setItem(ASIDE + data.startedAt, raw);
      return true;
    } catch { // no room for two of it: moved, not copied
      storage.removeItem(KEY);
      try {
        storage.setItem(ASIDE + data.startedAt, raw);
        return true;
      } catch {
        storage.setItem(KEY, raw); // it fitted there a moment ago
        return false;
      }
    }
  }

  /** @returns {string} file name for a download of this ride */
  /**
   * Download this ride, or the last saved one, as JSON.
   * @returns {boolean} false when there is nothing to download
   */
  download() {
    const data = this.data.startedAt ? this.data : RideLog.loadSaved();
    if (!data) return false;
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = this.fileName();
    a.click();
    return true;
  }

  fileName() {
    const stamp = (this.data.startedAt ?? new Date().toISOString()).replace(/[:.]/g, '-');
    return `ride-${stamp}.json`;
  }
}
