/**
 * On-device ride log: 1 Hz samples plus events (connects, drops, cues,
 * screen on/off). Saved to localStorage as it goes so a reload or crash
 * keeps the ride, and downloadable as JSON for review after the ride.
 */

const KEY = 'ride-coach:current-log';

export class RideLog {
  /** @param {Storage|null} [storage] localStorage, or null in tests */
  constructor(storage = globalThis.localStorage ?? null) {
    this.storage = storage;
    this.data = { startedAt: null, version: null, samples: [], events: [] };
  }

  /**
   * Begin a fresh ride.
   * @param {number} nowMs
   * @param {string} version build the ride ran on
   */
  start(nowMs, version) {
    this.data = { startedAt: new Date(nowMs).toISOString(), version, samples: [], events: [] };
    this.event(nowMs, 'ride-start');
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
   * Carry on a ride that a reload interrupted.
   * @param {object} data a saved log from unfinished()
   * @param {number} nowMs
   */
  resume(data, nowMs) {
    this.data = data;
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
    const raw = storage?.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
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
    if (data.events.some((e) => e.type === 'ride-stop')) return null;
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
