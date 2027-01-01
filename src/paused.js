/**
 * What a paused ride shows (paused.css, ADR 0060): one sign on the bar that says so and for how long, and a ride clock that
 * waits. Eric, Dec 23: "we should be able to clearly tell" riding from paused; until then most views said it only by the word
 * Resume, while the clock beside it ran on. Pure: app.js puts it on the page.
 */
import { gone } from './kit/time/clock.js';

/** Under Resume: the ride also goes on by itself once the legs do (auto-resume.js). */
export const PEDAL_HINT = 'or just pedal';
/** In its place where pedaling ends no pause: a practice ride, or no pedals read. */
export const TAP_HINT = 'Tap';

/** @param {{practice: boolean, pedals: boolean}} o pedals: they have been read since the page opened */
export const resumeHint = ({ practice, pedals }) => (!practice && pedals ? PEDAL_HINT : TAP_HINT);

/** The time on the bar: ridden, stops at a light too, without the pauses. @param {{elapsedMs: number, heldMs: number}} snap */
export const barClock = ({ elapsedMs, heldMs }) => gone(elapsedMs - heldMs);

/**
 * When the pause under way began, from the ride's own log. A page loaded for a newer version ends the pause and begins it
 * again (ride-log.js resume), so that one is written down with `since`, when it really began.
 * @param {{t: number, type: string, since?: number}[]} events @returns {number|null} null: not paused
 */
export function pausedSince(events) {
  const last = events.findLast((e) => e.type === 'pause' || e.type === 'resume');
  return last?.type === 'pause' ? last.since ?? last.t : null;
}

/** How long it has been, for the sign: "0:42". @param {{t: number, type: string, since?: number}[]} events @param {number} now */
export const pausedFor = (events, now) => gone(Math.max(0, now - (pausedSince(events) ?? now)));
