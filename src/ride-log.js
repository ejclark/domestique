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

  /** Write the log to storage; errors (quota) are recorded, not thrown. */
  save() {
    if (!this.storage) return;
    try {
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

  /** @returns {string} file name for a download of this ride */
  fileName() {
    const stamp = (this.data.startedAt ?? new Date().toISOString()).replace(/[:.]/g, '-');
    return `ride-${stamp}.json`;
  }
}
