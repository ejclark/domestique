/**
 * Lift technique pictures by lift id: the registry (moves/index.js) keyed
 * by each move's id, with the lift's name from the program's library, so a
 * picture is always titled the way the workout list names the lift.
 */
import * as ALL from './moves/index.js';
import { EXERCISES } from './library.js';

/** Every drawn move, by lift id. */
export const MOVES = Object.fromEntries(Object.values(ALL).map((m) => [m.id, { ...m, name: EXERCISES[m.id]?.name ?? m.id }]));

/** The move for a lift id, or null when its pictures aren't drawn yet. */
export const moveFor = (id) => MOVES[id] ?? null;
