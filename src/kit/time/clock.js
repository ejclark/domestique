/**
 * Keep time: how a clock is written, and how it goes on (ADR 0148). One format, one writer, for every clock and countdown in the app.
 * Take `left` for time still to go, `gone` for time that has passed, `length` for how long something lasts, `lengthSaid` for that in a voice.
 * Not for a time of day or a night's sleep (src/format.js), nor for a limit on waiting, which nobody reads.
 * Handed milliseconds; what comes back is text, and the screen that shows it gives it its look.
 * Left and gone are rounded differently on purpose. A ride draws once a second, a few milliseconds early or late: time left goes by the nearest second,
 * so it neither skips one nor stands still, and the ticks he hears (`secondsLeft`) go by the same number as the one he sees. Time gone counts a second once it is over.
 * It never goes below nought. What to do at nought is the screen's to say.
 * test/kit/time.test.js refuses one written by hand; test/kit/moments.test.js asks every ride view for the same moment.
 */

const two = (n) => String(n).padStart(2, '0');

/** Whole seconds as 0:42, 12:05 or, from an hour on, 1:02:05. */
function written(sec) {
  const s = Math.max(0, sec), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** The second a countdown stands at, for whatever goes by it: the clock, the ticks, the coach's "in 10 seconds". @param {number} ms */
export const secondsLeft = (ms) => Math.max(0, Math.round(ms / 1000));

/** Time still to go: "2:30", "1:29:30". @param {number} ms */
export const left = (ms) => written(secondsLeft(ms));

/** Time that has passed: "0:42", "1:02:05". @param {number} ms */
export const gone = (ms) => written(Math.floor(ms / 1000));

/** A whole ride once it is over, in minutes that run on past the hour: "90:00". The screens after a ride say it so, and their frozen questions ask for it so. @param {number} ms */
export const rideLength = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${two(s % 60)}`; };

/** How long something lasts, so that it is never read as a clock that runs: "30 s", "90 s", "3 min"; an odd length from two minutes on is "2:30". @param {number} ms */
export function length(ms) {
  const s = Math.round(ms / 1000);
  return s % 60 === 0 && s ? `${s / 60} min` : s < 120 ? `${s} s` : written(s);
}

/** The same in a voice: "30 seconds", "1 minute", "90 seconds"; from two minutes on, to the nearest minute. @param {number} ms */
export function lengthSaid(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), m = Math.round(s / 60);
  return s < 120 && s !== 60 ? `${s} second${s === 1 ? '' : 's'}` : `${m} minute${m === 1 ? '' : 's'}`;
}

/** The most that one look at the clock may add, ms. */
const MOST_MS = 5000;

/**
 * What to add to a clock that is fed once a second: the time since the last look, by the phone's own clock, so late or missed looks lose nothing. A phone that
 * slept gives five seconds and no more, since nobody knows that he rode, and one whose clock went back gives none; every clock of a ride asks here, so they stay together.
 * @param {number} now @param {number|null|undefined} last the look before; none yet: 0 @returns {number} ms
 */
export const ran = (now, last) => (Number.isFinite(last) ? Math.min(Math.max(now - last, 0), MOST_MS) : 0);
