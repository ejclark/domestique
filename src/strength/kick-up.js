/**
 * Lying on a bench with a dumbbell in each hand: how they get up there. The picture shows "Knees kick the weights up", so the
 * coach says it too, in one line while the lift is set up. From Muscle & Strength, BarBend and the University of Sussex.
 */
const LYING = new Set(['db-bench', 'incline-press', 'close-press']);
/** @param {string} ex */
export const upLine = (ex) => (LYING.has(ex) ? 'Knees kick them up, one, then the other.' : '');
