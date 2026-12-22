/**
 * On-device ride log: 1 Hz samples plus events (connects, drops, cues,
 * screen on/off). Saved to localStorage as it goes so a reload or crash
 * keeps the ride, and downloadable as JSON for review after the ride.
 */

const KEY = 'ride-coach:current-log';
/** A ride not yet in Past rides, moved out of the next one's way (ride-keep.js files it). */
const ASIDE = 'ride-coach:unfiled:';
const parse = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
/** Any second with a reading: without one there is no ride to keep. */
const hasRide = (data) => Boolean(data?.startedAt && data.samples?.some((s) => s.watts > 0 || s.hr > 0));

export class RideLog {
  static KEY = KEY;

  /** @param {Storage|null} [storage] localStorage, or null in tests */
  constructor(storage = globalThis.localStorage ?? null) {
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
    this.data = { startedAt: new Date(nowMs).toISOString(), version, samples: [], events: [] };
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
   * @param {object} data a saved log from unfinished(), or this one's own
   * @param {number} nowMs
   */
  resume(data, nowMs) {
    this.data = data;
    delete this.data.filed; // it grows from here, so the copy in Past rides is no longer whole
    this.event(nowMs, 'ride-resumed');
  }

  /** Write the log to storage; errors (quota) are recorded, not thrown. */
  save() {
    if (!this.storage) return;
    try {
      this.data.savedAt = Date.now();
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      this.data.events.push({ t: Date.now(), type: 'save-failed', message: String(err) });
    }
  }

  /** @returns {object|null} the last saved ride, if any */
  static loadSaved(storage = globalThis.localStorage ?? null) {
    return parse(storage?.getItem(KEY));
  }

  /** Did the rider stop it, and not carry on after? @param {object} data */
  static stopped(data) {
    const last = data.events?.findLast((e) => e.type === 'ride-stop' || e.type === 'ride-resumed');
    return last?.type === 'ride-stop';
  }

  /** Logs that hold a ride Past rides may not have: the last one and any set aside. @param {Storage} storage @returns {{key: string, data: object}[]} */
  static leftovers(storage) {
    const keys = Array.from({ length: storage.length ?? 0 }, (_, i) => storage.key(i)).filter((k) => k === KEY || k?.startsWith(ASIDE));
    return keys.map((key) => ({ key, data: parse(storage.getItem(key)) })).filter(({ data }) => hasRide(data) && !data.filed);
  }

  /** Past rides has this log whole: a set-aside copy goes, the last ride's stays for Replay and Download, marked. */
  static filed(storage, key, startedAt) {
    if (key !== KEY) return storage.removeItem(key);
    const data = RideLog.loadSaved(storage);
    if (data?.startedAt !== startedAt) return undefined; // another ride has started since
    return storage.setItem(KEY, JSON.stringify({ ...data, filed: true }));
  }

  /** Move an unfiled last ride out of the next one's way. @param {Storage} storage @returns {boolean} false when it couldn't be */
  static setAside(storage) {
    const data = RideLog.loadSaved(storage);
    if (!hasRide(data) || data.filed) return true;
    try {
      storage.setItem(ASIDE + data.startedAt, JSON.stringify(data));
      return true;
    } catch {
      return false; // the phone's store is full
    }
  }

  /**
   * A saved ride that was never stopped and was still going recently,
   * i.e. one a reload or crash cut off.
   * @param {Storage|null} storage
   * @param {number} nowMs
   * @param {number} [maxAgeMs] how stale a ride can be and still resume
   * @returns {object|null}
   */
  static unfinished(storage, nowMs, maxAgeMs = 30 * 60 * 1000) {
    const data = RideLog.loadSaved(storage);
    if (!data?.startedAt || !data.savedAt) return null;
    if (RideLog.stopped(data)) return null;
    return nowMs - data.savedAt <= maxAgeMs ? data : null;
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
