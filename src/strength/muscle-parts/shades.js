/** How strongly to color each part a lift works. On its own, so the drawings can read it without the words and sources that index.js brings. */
import { LIFTS } from './lifts.js';

const STRENGTH = { main: 1, helps: 0.5, braces: 0.2 };
/** How strongly to color each part, 0 to 1: by level alone, so no number from one study outshines another's. */
export const shades = (id) => Object.fromEntries(Object.entries(LIFTS[id].parts).map(([p, l]) => [p, STRENGTH[l.level]]));
