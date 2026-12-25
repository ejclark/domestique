/**
 * Only when called by name (ADR 0075): on the laptop the microphone also hears the lifter's phone call, so a line counts
 * only when it begins with "coach". On the phone nobody else is being talked to, and nothing changes.
 */
import { danger } from './buddy-safety.js';
import { normal } from '../talk.js';

/** "Coach, ready", "hey coach that was easy", and what speech recognition makes of the word. */
const CALLED = /^\s*(?:(?:hey|ok|okay|so|and|um|uh|yo)[\s,]+)*(?:coach(?:es)?|couch|buddy)\b[\s,.!?:]*/i;
/** What was said after the name; '' for the name alone; null when it wasn't called. @param {string} text @returns {string|null} */
export const afterName = (text) => (CALLED.test(text) ? text.replace(CALLED, '') : null);
/** After the name alone, this long for the rest of it. */
export const NAME_MS = 5000;

/**
 * Danger counts with no name, but only said as a person says it: on a call "the build failed" and "it got stuck when it loaded" are news.
 * @param {string} text @param {{lifting?: boolean}} o @returns {'unwell'|'pain'|'stuck'|null}
 */
export function alarm(text, o) {
  const risk = danger(text, o);
  if (risk !== 'stuck') return risk;
  const t = normal(text);
  return o.lifting && t.split(' ').length <= 6 && !/\b(fail|failed|missed)\b/.test(t) ? risk : null;
}

/** The coach's own lines, with the words that work here. Never its name: the room's microphone hears them too. @param {string} line */
export const sayName = (line) => line.replace(/\b(say) (ready|done|carry on|talk to me|lighter)\b/gi, '$1 my name, then $2,').replace(/,\./g, '.').replace(/\bcoach\b[, ]*/gi, '');
