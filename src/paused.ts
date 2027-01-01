/**
 * What a paused ride shows (paused.css, ADR 0060): one sign on the bar that says so and for how long, and a ride clock that
 * waits. Eric, Dec 23: "we should be able to clearly tell" riding from paused; until then most views said it only by the word
 * Resume, while the clock beside it ran on. Pure: app.ts puts it on the page.
 */
import { gone } from './kit/time/clock.ts';

/** Under Resume: the ride also goes on by itself once the legs do (auto-resume.ts). */
export const PEDAL_HINT = 'or just pedal';
/** In its place where pedaling ends no pause: a practice ride, or no pedals read. */
export const TAP_HINT = 'Tap';

/** @param o pedals: they have been read since the page opened */
export const resumeHint = ({ practice, pedals }: {practice: boolean, pedals: boolean}) => (!practice && pedals ? PEDAL_HINT : TAP_HINT);

/** The time on the bar: ridden, stops at a light too, without the pauses. */
export const barClock = ({ elapsedMs, heldMs }: {elapsedMs: number, heldMs: number}) => gone(elapsedMs - heldMs);

/**
 * When the pause under way began, from the ride's own log. A page loaded for a newer version ends the pause and begins it
 * again (ride-log.ts resume), so that one is written down with `since`, when it really began.
 * @returns null: not paused
 */
export function pausedSince(events: {t: number, type: string, since?: number}[]): number|null {
  const last = events.findLast((e) => e.type === 'pause' || e.type === 'resume');
  return last?.type === 'pause' ? last.since ?? last.t : null;
}

/** How long it has been, for the sign: "0:42". */
export const pausedFor = (events: {t: number, type: string, since?: number}[], now: number) => gone(Math.max(0, now - (pausedSince(events) ?? now)));
