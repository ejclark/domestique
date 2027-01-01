/**
 * Speed only when it is worth a look. It is a by-product of the effort, so Overview leaves it out (Eric, Dec 22), until
 * the rider is close to the fastest they have ever held: "a few times on the flat ... when I broke 30 miles an hour ...
 * that was like cool. I held that for like a minute or two".
 *
 * Only a real wheel sensor counts: indoors speed is worked out from the watts, and a best made of an estimate is no
 * best. "Held" is the slowest of the last five seconds, so one bad reading can't make a record. The first ride with a
 * wheel sensor sets the mark and shows nothing. The margins are design choices, not sourced ones.
 */
import { K } from './saved-keys.js';

const KEY = K.bestMph;
const HELD_SEC = 5;
/** This close to the best is near it. */
const NEAR = 0.93;
/** It stays this long after the speed drops off, so a glance a moment later still finds it. */
const STAY_MS = 6000;

export class SpeedMoment {
                                                                                                                          
  /** @param storage null for a demo: nothing read or kept */
  constructor(storage                                             ) {
    this.storage = storage;
    this.best = Number(storage?.getItem(KEY)) || null; // before this ride
    this.top = 0; // held on this ride
    this.last = [];
    this.now = null;
    this.at = null; // the last second counted
  }

  /**
   * One second. @param s wheel: measured, not worked out from watts
   * @returns what to show, if anything
   */
  add({ mph, wheel, at }                                                )                                                         {
    // a swipe between views draws the same second again: it is shown again, never counted again
    if (at === this.at) return this.now && { mph: this.now.mph, best: this.now.best, state: this.now.state };
    this.at = at;
    this.last = wheel && mph > 0 ? [...this.last, mph].slice(-HELD_SEC) : [];
    const held = this.last.length === HELD_SEC ? Math.min(...this.last) : 0;
    this.top = Math.max(this.top, held);
    if (this.best && held >= this.best * NEAR) this.now = { mph, best: Math.max(this.best, this.top), state: this.top > this.best ? 'best' : 'near', until: at + STAY_MS };
    else if (this.now && mph > 0 && at < this.now.until) this.now = { ...this.now, mph };
    if (this.now && at >= this.now.until) this.now = null;
    return this.now && { mph: this.now.mph, best: this.now.best, state: this.now.state };
  }

  /** The ride is over: keep the mark if it was beaten. */
  keep() {
    if (!(this.top > (this.best ?? 0))) return;
    try {
      this.storage?.setItem(KEY, this.top.toFixed(1));
    } catch { /* storage full: ending the ride matters more */ }
  }
}
