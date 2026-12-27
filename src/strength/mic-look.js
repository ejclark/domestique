/**
 * What the microphone shows. Eric, Dec 27, in a set, talking to a coach that left his words alone: "I was completely blind to that". So
 * there are three looks, and no two of them can be taken for one another:
 *
 *   still    five dots beside it, flat: it is on, and nothing comes in
 *   hearing  the dots stand up and move: a voice comes in as words, whoever they are for
 *   then     a tick, "Got “done”": taken; or an amber ?, and in words that it was heard and left alone, with the word that always gets through
 *
 * The bars go by the words that arrive, not by how loud it is: a loud room that turns into no words would look fine and be deaf.
 */

/** A line that counted is said back this long, ms (our own number). */
export const GOT_MS = 4000;
/** Longer than this many letters and it is only "Got that". */
const SHORT = 22;

/** The words that always work, in the order the screen names them. */
export const FOUR = ['ready', 'wait', 'back', 'note'];
/** With others talking nobody may have meant the coach: two words and a question, or the ? alone reads as a help button. */
export const OTHERS_LINE = 'Not for me?';
export const LEFT_LINE = 'Heard you, but not as mine. Say “note” first.';

/**
 * @param {ReturnType<import('./buddy.js').Buddy['view']>} v @param {number} now
 * @returns {{sign: ''|'you'|'missed'|'noted', title: string, moving: boolean}} title: '' where nothing is to be said about it
 */
export function micLook(v, now) {
  const moving = Boolean(v.sounding);
  if (v.note != null) return { sign: 'you', title: 'Writing it down. Say “done”.', moving };
  if (v.passed) return { sign: 'missed', title: v.passed === 'theirs' ? LEFT_LINE : OTHERS_LINE, moving };
  if (v.heardAt != null && v.heard && now - v.heardAt < GOT_MS && v.state !== 'feedback') return { sign: 'noted', title: v.heard.length <= SHORT ? `Got “${v.heard}”` : 'Got that', moving };
  return { sign: moving ? 'you' : '', title: '', moving };
}
