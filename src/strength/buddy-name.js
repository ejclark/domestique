/**
 * The coach by name (ADR 0100). Nobody has to say it, and no screen asks for it; said, it settles who a line is for (room.js):
 * "coach, ready" counts at once with the whole family talking.
 */
import { normal } from '../talk.js';

/** "Coach, ready", "hey coach that was easy", and what speech recognition makes of the word. */
const CALLED = /^\s*(?:(?:hey|ok|okay|so|and|um|uh|yo)[\s,]+)*(?:coach(?:es)?|couch|coats|koch|roach|buddy)\b[\s,.!?:]*/i;
/** What was said after the name; '' for the name alone; null when it wasn't called. @param {string} text @returns {string|null} */
export const afterName = (text) => (CALLED.test(text) ? text.replace(CALLED, '') : null);
/** After the name alone, this long for the rest of it. */
export const NAME_MS = 5000;
