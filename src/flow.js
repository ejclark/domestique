/**
 * How fast the wind runs past the big dial. Behind the instrument, angled
 * streaks drift past like air in a wind tunnel (flair.css); they speed up
 * as the effort climbs toward and past the top of the target, so the
 * screen feels the work before you read a number.
 *
 * flowLevel is pure and tested; dial-target.js puts it on the hero tile as
 * data-flow, and CSS picks a speed for each level.
 */

/**
 * The wind's speed for a reading against its target.
 * @param {number|null} v the live reading (watts or bpm)
 * @param {number|null} high the top of the target band
 * @returns {'0'|'1'|'2'|'3'|'4'} 0 still (no reading), 4 fastest
 */
export function flowLevel(v, high) {
  if (!v || !high) return '0';
  const r = v / high;
  if (r < 0.7) return '1';
  if (r < 0.9) return '2';
  if (r <= 1.05) return '3';
  return '4';
}
