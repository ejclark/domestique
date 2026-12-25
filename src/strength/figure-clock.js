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

export class FigureClock {
  /** @param {(ms: number) => void} [onLost] */
  constructor(onLost = () => {}) {
    this.onLost = onLost;
    this.last = null;
  }

  /** Between pictures (a timer): a stall is taken out before anything else reads the time. */
  check(now) {
    const gap = this.last === null ? 0 : now - this.last;
    if (gap <= STALL_MS) return;
    this.last = now - AFTER_MS;
    this.onLost(gap - AFTER_MS);
  }

  /** A picture is about to be drawn: how far to move on, ms. Never back, never more than STALL_MS. */
  frame(now) {
    this.check(now);
    const by = this.last === null ? 0 : Math.max(0, now - this.last);
    this.last = now;
    return by;
  }

  /** Nothing was being drawn (another screen, the page in the background): the next picture starts fresh. */
  away() {
    this.last = null;
  }
}
