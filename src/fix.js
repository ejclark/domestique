/**
 * Which control closes a power gap, in plain words: cadence when a spin
 * between 70 and 105 rpm does it at the same resistance, otherwise the
 * resistance knob. Used by the output map (fixHint) and by the voice
 * (spokenFix), so the screen and the coach always agree.
 *
 * Pure and tested.
 */

/**
 * @param {number|null} watts
 * @param {number|null} rpm
 * @param {number} low
 * @param {number} high
 * @returns {string} e.g. "8 rpm faster, or add resistance"; '' when on target or unknown
 */
export function fixHint(watts, rpm, low, high) {
  if (!watts || !rpm || rpm < 30) return '';
  if (watts >= low && watts <= high) return '';
  const target = watts < low ? low : high;
  const need = Math.round((rpm * target) / watts); // same resistance, new cadence
  const d = need - rpm;
  if (watts < low) return need <= 105 && d >= 1 ? `${d} rpm faster, or add resistance` : 'Add resistance';
  return need >= 70 && d <= -1 ? `${-d} rpm slower, or ease resistance` : 'Ease the resistance';
}

/**
 * The same fix as a spoken sentence, for the end of a power nudge.
 * @returns {string} e.g. "Spin 8 rpm faster, or add resistance." or ''
 */
export function spokenFix(watts, rpm, low, high) {
  const h = fixHint(watts, rpm, low, high);
  if (!h) return '';
  return /^\d/.test(h) ? `Spin ${h}.` : `${h}.`;
}
