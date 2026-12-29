/**
 * What has to stand on the screen for as long as they get ready, and not only be said once. Before the first heavy press on the back: whether every plate is
 * locked, and what to do alone under a weight that won't go up. Before the first set with a loaded bar: its clips. The coach says the same at greater length
 * (words.js LOCK_LINE and gearStep, put-down.js STUCK_LINES); the sources are named there.
 */
import { platesText } from './library.js';
import { putsDown } from './put-down.js';
import { fixedLine } from './words.js';

export const PLATES = ['Dials', 'Both clicked in. Shake: no plate moves.'];
export const STUCK = [['Stuck?', 'Weights to your chest.'], ['Can’t?', 'Let go, one out to each side.']];
export const CLIPS = ['Clips', 'One on each end, tight to the plates.'];

/**
 * @param {{ex: string, kind: string, set: number, load: string, weight: number}|null} step the set that comes
 * @param {object} [kit] the gear, for a pair that has no plates to turn
 * @returns {string[][]} each line as the word it starts with and the rest of it; [] before any other set
 */
export function safeLines(step, kit = {}) {
  if (step?.set !== 1) return [];
  if (step.load === 'ez') return platesText(step.weight, kit) === 'empty bar' ? [] : [CLIPS];
  if (step.kind !== 'work' || !putsDown(step.ex)) return [];
  return [...(fixedLine(step, kit) ? [] : [PLATES]), ...STUCK];
}
