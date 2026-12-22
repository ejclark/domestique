/**
 * The ride's spoken bookends: the same plain opening and closing every ride,
 * so the voice is recognizable without being cute (brand idea C2; plain,
 * matter-of-fact wording because playful copy cost trust in NN/g's tests).
 * The numbers stay on the summary screen; the voice says only the headline.
 */

/** Said when a new ride starts, before the first thing to do. */
export const OPENING = 'Rolling. I’ll call the changes.';

/** Said last when a ride ends. */
export const CLOSING = 'Your summary is ready.';

/** Said when a test ends (ride-kind.js): it has no headline worth hearing. */
export const TEST_CLOSING = 'Test done.';

/**
 * Opening for a ride with no workout: the fixed words, then the band to hold.
 * @param {'hr'|'power'} mode
 * @param {string} bandText e.g. "150 to 180"
 */
export function freeStartLine(mode, bandText) {
  return `${OPENING} ${mode === 'hr' ? 'Heart rate' : 'Power'} band ${bandText}.`;
}

/**
 * Lead for a workout's first step: the fixed words, then the workout's own lead
 * (its name, or the demo note). The step's instruction follows it.
 * @param {string} lead
 */
export function workoutStartLead(lead = '') {
  return `${OPENING} ${lead}`;
}

/**
 * Closing line: "Ride done.", the one headline if there is one, tomorrow in the
 * summary's own words (the two things an older rider without glasses asks and
 * asked to hear, round 12: 8 of 8), then the fixed close.
 * @param {string|null} headline e.g. "Endurance ride"
 * @param {string|null} [recovery] summary.js closingTomorrow, e.g. "most riders recover by tomorrow"
 */
export function closingLine(headline, recovery = null) {
  const next = headline && recovery ? `${recovery[0].toUpperCase()}${recovery.slice(1)}. ` : '';
  return `Ride done. ${headline ? `${headline}. ` : ''}${next}${CLOSING}`;
}
