/**
 * The figure's time. A picture drawn from the wall clock jumps ahead when the machine was busy for a moment, and one that
 * catches up races: both read as a glitch (Eric, Dec 25: "pause and then accelerate and catch up, it's jarring"). So a stall is
 * left out: after one the figure goes on from where it was, one ordinary frame further. A machine that is only slow drops
 * frames and keeps the pace. What is counted along with the figure is told how much time was left out (onLost), so the
 * number, the voice and the body never part. Time spent in the background is no stall: nobody was watching.
 */
/** Longer than this between two pictures is a stall, ms: a slow machine still draws eight a second. */
export const STALL_MS = 130;
/** What the figure moves on by after one, ms. */
export const AFTER_MS = 40;

/** This many in a row, each about as long as the last, and it is no stall: pictures have stopped coming, or this is as fast as the machine draws. The pace goes on. */
export const STALLS = 4;
/** One this many times longer than the slow ones before it is a stall of its own, however many came before. */
const OUTLIER = 2;

export class FigureClock {
                                                                                                               
                    
  constructor(onLost                       = () => {}) {
    this.onLost = onLost;
    this.away();
  }

  /** Between pictures (a timer): a stall is taken out before anything else reads the time. @returns there was one */
  check(now)          {
    const gap = this.last === null ? 0 : now - this.last;
    if (gap <= STALL_MS) return false;
    this.waits += 1;
    if (this.waits > STALLS) return true; // no picture is coming at all: the count goes on without one
    if (!this.counted) { // one picture is one, however often it is looked at while it is waited for
      this.row = gap > OUTLIER * this.slow ? 1 : this.row + 1;
      this.slow = gap;
      this.counted = true;
    }
    if (this.row > STALLS) return true;
    this.last = now - AFTER_MS;
    this.onLost(gap - AFTER_MS);
    return true;
  }

  /** A picture is about to be drawn: how far to move on, ms. Never back; never more than STALL_MS, unless every picture takes longer. */
  frame(now) {
    if (!this.check(now) && !this.counted) this.row = 0;
    this.counted = false;
    this.waits = 0;
    const by = this.last === null ? 0 : Math.max(0, now - this.last);
    this.last = now;
    return by;
  }

  /** Nothing was being drawn (another screen, the page in the background): the next picture starts fresh. */
  away() {
    this.last = null;
    this.slow = Infinity; // how long the last slow picture took
    this.row = 0;
    this.counted = false; // the picture waited for now is in the row already
    this.waits = 0; // looks at the time since the last picture that found a stall
  }
}
