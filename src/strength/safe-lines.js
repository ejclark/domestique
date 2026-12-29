/**
 * What has to stand on the screen before the first heavy press on the back, for as long as they get ready for it, and not only be said once: whether every
 * plate is locked, and what to do alone under a weight that won't go up. The coach says the same at greater length (words.js LOCK_LINE, put-down.js STUCK_LINES);
 * its sources are named there.
 */
import { putsDown } from './put-down.js';
import { fixedLine } from './words.js';

export const PLATES = ['Shake it', 'No plate moves.'];
export const STUCK = [['Stuck?', 'Weights to your chest.'], ['Can’t?', 'Let go, one out to each side.']];

/**
 * @param {{ex: string, kind: string, set: number, load: string, weight: number}|null} step the set that comes
 * @param {object} [kit] the gear, for a pair that has no plates to turn
 * @returns {string[][]} each line as the word it starts with and the rest of it; [] before any other set
 */
export function safeLines(step, kit) {
  if (!step || step.kind !== 'work' || step.set !== 1 || !putsDown(step.ex)) return [];
  return [...(fixedLine(step, kit) ? [] : [PLATES]), ...STUCK];
}
