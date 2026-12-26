/**
 * How to hold a lift's weight, in one line for the screen and the voice alike: the teaching's own words (teaching/), or the
 * move file's where a lift has no teaching yet. The one place both are read, so the two can never be shown side by side.
 */
import { moveFor } from './technique.js';
import { teachingFor } from './teaching/index.js';

/** @param {string} id a lift @returns {string} '' when nobody has written it */
export const holdLine = (id) => teachingFor(id)?.grip ?? moveFor(id)?.grip ?? '';
