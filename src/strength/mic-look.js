/**
 * What the microphone shows. Eric, Dec 27, in a set, talking to a coach that left his words alone: "I was completely blind to that". So
 * there are three looks, and no two of them can be taken for one another:
 *
 *   still    five dots beside it, flat: it is on, and nothing comes in
 *   hearing  the dots stand up and move: a voice comes in as words, whoever they are for
 *   then     a tick, "Got “done”": taken; or an amber ?, and in words that it was heard and left alone, with the word that always gets through
 *
 * And a fourth, only where the browser is known to be behind (talk-listen.js `behind`): the microphone's icon turns into three dots, and it says so in words.
 *
 * The bars go by the words that arrive, not by how loud it is: a loud room that turns into no words would look fine and be deaf.
 */

/** A line that counted is said back this long, ms (our own number). */
export const GOT_MS = 4000;
/** Longer than this many letters and it is only "Got that". */
const SHORT = 22;
/** In a rest there is time to read: the whole sentence, as it comes in and until the next set. A word or two is said back and goes, as in a set. As many letters as its place holds; of a longer one its end. */
const WHOLE = 110;
const whole = (text) => { const t = text.trim(); return `“${t.length > WHOLE ? `… ${t.slice(-WHOLE).replace(/^\S*\s/, '')}` : t}”`; };

/** The words that always work, in the order the screen names them. */
export const ALWAYS = ['ready', 'wait', 'back'];
/** With others talking nobody may have meant the coach: two words and a question, or the ? alone reads as a help button. */
export const OTHERS_LINE = 'Not for me?';
export const LEFT_LINE = 'Heard you, but not as mine. Say “coach” first.';

/** What he said is still on its way: more words only make the wait longer, a button is there at once. "Wait or tap" made two of two simulated lifters ask "tap what?" (Dec 31). */
export const BEHIND_LINE = 'Catching up. Buttons work.';

/**
 * @param {ReturnType<import('./buddy.js').Buddy['view']> & {behind?: boolean}} v @param {number} now
 * @returns {{sign: ''|'you'|'missed'|'noted'|'behind', title: string, moving: boolean}} title: '' where nothing is to be said about it
 */
export function micLook(v, now) {
  const moving = Boolean(v.sounding);
  if (v.rest != null && v.coming) return { sign: 'you', title: whole(v.coming), moving: true, whole: true };
  if (v.passed) return { sign: 'missed', title: v.passed === 'theirs' ? LEFT_LINE : OTHERS_LINE, moving };
  const got = v.heardAt != null && v.heard && now - v.heardAt < GOT_MS && v.took !== false;
  if (v.behind && !got) return { sign: 'behind', title: BEHIND_LINE, moving };
  if (v.rest != null && !v.secret && v.heard?.length > SHORT && v.heardAt >= v.rest) return { sign: got ? 'noted' : moving ? 'you' : '', title: whole(v.heard), moving, whole: true };
  if (v.heardAt != null && v.heard && v.took === false && now - v.heardAt < GOT_MS) return { sign: moving ? 'you' : '', title: v.heard.length <= SHORT ? `Heard “${v.heard}”` : 'Heard you', moving }; // nothing came of it: no tick, and never "Got"
  if (got) return { sign: 'noted', title: v.heard.length <= SHORT ? `Got “${v.heard}”` : 'Got that', moving };
  return { sign: moving ? 'you' : '', title: '', moving };
}
