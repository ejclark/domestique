/**
 * The ride's spoken bookends: the same plain opening and closing every ride,
 * so the voice is recognizable without being cute (brand idea C2; plain,
 * matter-of-fact wording because playful copy cost trust in NN/g's tests).
 * The numbers stay on the summary screen; the voice says only the headline.
 */

/** Said when a new ride starts, before the first thing to do. */
export const OPENING = 'Rolling.';

/**
 * Opening for a ride with no workout: the fixed words, then what to do. "Heart rate band" was heard as the strap (critics, ADR 0094).
 * @param {'hr'|'power'} mode
 * @param {string} bandText the coach's own (coach.js bandText), which names watts itself: "150 to 180 watts"
 */
export function freeStartLine(mode, bandText) {
  return mode === 'hr' ? `${OPENING} Keep your heart rate ${bandText}.` : `${OPENING} Hold ${bandText}.`;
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
 * Closing line: "Ride done.", the one headline if there is one, and tomorrow in the
 * summary's own words (the two things an older rider without glasses asks and
 * asked to hear, round 12: 8 of 8). The screen shows that the summary is there.
 * @param {string|null} headline e.g. "Endurance ride"
 * @param {string|null} [recovery] summary.js closingTomorrow, e.g. "most riders recover by tomorrow"
 */
export function closingLine(headline, recovery = null) {
  const next = headline && recovery ? `${recovery[0].toUpperCase()}${recovery.slice(1)}. ` : '';
  return `Ride done. ${headline ? `${headline}. ` : ''}${next}`.trim();
}
