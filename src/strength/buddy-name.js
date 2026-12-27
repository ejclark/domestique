/**
 * The coach by name (ADR 0100). Nobody has to say it, and no screen asks for it; said, it settles who a line is for (room.js):
 * "coach, ready" counts at once with the whole family talking.
 */
import { danger } from './buddy-safety.js';
import { normal } from '../talk.js';

/** "Coach, ready", "hey coach that was easy", and what speech recognition makes of the word. */
const CALLED = /^\s*(?:(?:hey|ok|okay|so|and|um|uh|yo)[\s,]+)*(?:coach(?:es)?|couch|coats|koch|roach|buddy)\b[\s,.!?:]*/i;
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
  const n = t.split(' ').length;
  if (!o.lifting || (n > 6 && !/\bi cant (get|lift|press|push|move) (it|this|them)( (up|off|out|back))?$/.test(t))) return null; // a longer one is asked about (mayBeDanger), unless it ends in that
  if (/\b(fail|failed|missed)\b/.test(t)) return /^(i |argh |oh )?(just )?failed( (it|that|the last|had).*)?$/.test(t) ? risk : null;
  return risk;
}
