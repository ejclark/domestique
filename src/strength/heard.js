/**
 * Hands-free: what the lifter said, as an action the page can do at once, with no call to Claude.
 * Strict on purpose: only a short line that plainly is a command counts, because everything else is talk and goes
 * to the gym buddy whole (buddy.js). The big buttons always work.
 *   "done" / "I'm done, got nine"           the set is done (and how many reps)
 *   "two" / "two left in the tank" / "none"  reps left in the tank
 *   "got eight" / "only did 7"               reps done
 *   "ready"                                  set up for the next lift
 *   "skip" / "skip this lift"                cut the rest short / drop the lift
 *   "more time" / "hold on"                  30 s more rest
 *   "too heavy" / "too easy"                 a step lighter / heavier (session rules decide)
 *   "what's the next weight down"           that weight, and the reps to shoot for
 *   "make it 20 pounds"                      that weight for the sets to come (same rules)
 *   "undo" / "I wasn't done"                 back to the set
 *   "what's next" / "how much weight"        say the next set again
 */
import { normal } from '../talk.js';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const NUM = { ...Object.fromEntries(WORDS.map((w, n) => [w, n])), none: 0, nothing: 0, won: 1, a: 1, to: 2, too: 2, tree: 3, for: 4 };
const N = `(\\d{1,2}|${Object.keys(NUM).join('|')})`;
/** A digit or a number word (and what speech recognition writes for one) as a number. @param {string} w */
const num = (w) => (/^\d+$/.test(w) ? Number(w) : NUM[w] ?? null);

const NOT = /\b(not|arent|isnt|wasnt|almost|nearly|when|until|before|if|havent|never)\b/;
/** A pattern where # stands for a number. */
const re = (s) => new RegExp(s.replace(/#/g, N));
const LEFT = [
  re('\\b# (?:more |reps |good |good reps |more reps )?(?:left|in the tank|in reserve|in me|to spare)\\b'),
  re('\\b(?:had|have|left|got) (?:about |maybe |like )?# (?:more|left|in the tank)\\b'),
  re('\\bcould(?:ve| have)? (?:have )?(?:done|do|got|gotten) (?:about |maybe |like )?# (?:more|extra)\\b'),
];
/** "Make it 20", "drop it to 22 and a half pounds". normal() turns 22.5 into "22 5". */
const TO_WEIGHT = /^(?:lets |can we |can you |please |just )*(?:make it|make that|change (?:it|that|the weight) to|set (?:it|the weight) to|(?:go|drop|move|bump|switch)(?: it| that| the weight)?(?: up| down)? to|use|give me)(?: the)? (\d{1,3})( 5| and a half)?(?: pounds?| lbs?| s)?(?: please| instead| next| next time)*$/;
const EMPTY = /\b(nothing|none|zero) (left|in the tank|in reserve)\b|\b(went |that was |to )failure\b|\ball out\b/;
const PLENTY = /\b(plenty|loads|lots|a lot|tons|a bunch) (more|left|in)\b|^(plenty|loads|a lot|lots|a bunch|tons)$/;
const REPS = [re('\\b(?:got|did|hit|managed|made|only|just|with|at) (?:only |just |about )?#(?: reps?)?(?: (?:with|and) .*)?$'), re('\\b# reps?\\b')];

/** Reps done in a line, 1 to 50, or null. "got two left" is about the tank, not the set. */
function repsIn(t) {
  for (const r of REPS) {
    const n = num(t.match(r)?.[1] ?? '');
    if (n >= 1 && n <= 50) return n;
  }
  return null;
}

/** Reps left in the tank in a line, 0 to 4 (4 is 4 or more), or null. */
function leftIn(t) {
  if (EMPTY.test(t)) return 0;
  if (PLENTY.test(t)) return 4;
  for (const r of LEFT) {
    const n = num(t.match(r)?.[1] ?? '');
    if (n !== null) return Math.min(4, n);
  }
  return null;
}

const SHORT = [
  ['skiplift', /^(skip|drop|leave) (this|that|the) (lift|exercise|one|move|movement)$|^(next|different) (lift|exercise)$/],
  ['skip', /^skip( it)?( the)?( rest)?$/],
  ['more', /^(more time|(some )?more rest|add (30|thirty)( seconds)?|(30|thirty) more( seconds)?|hold on|hang on|one (sec|second|minute|moment)|wait( up| a (sec|second|minute|moment))?|give me (a|another|one) (sec|second|minute|min|moment)|(im )?not ready( yet)?|not yet)$/],
  ['resume', /^(im |i am |its |its all |all |yeah |yes |no )*(ok|okay|fine|good|alright|carry on|keep going|resume|continue)( now)?$|^(resume|continue|carry on|keep going)( the workout)?$/],
  ['ready', /^(ok |okay |alright |yeah |yes |and |im |i am |all )*(ready|set|set up|good to go|lets go|lets do it|go)( to go| now)?$/],
  ['again', /^(say (that|it) again|repeat( that| it)?|come again|whats (next|the next (set|lift|one)|the weight|my weight|up next)|what is next|what (weight|lift)( is it| now| next)?|how (many reps|much weight|heavy)( is it| again| now)?|what am i (doing|lifting)( next| now)?)$/],
  ['down', /\b(next|one) (weight|step|size|one) (down|lighter)\b|^how many (reps )?(if i go|at the next one) (down|lighter)/],
  ['lighter', /^((its |thats |that was |it was |this is |way |a bit |a little |bit )*too heavy|(go |lets go |a bit )?lighter( please)?|(drop|lower) (it|the weight)( down)?)$/],
  ['heavier', /^((its |thats |that was |it was |this is |way |a bit |a little |bit )*too (light|easy)|(go |lets go |a bit )?heavier( please)?|(bump|move) (it|the weight) up)$/],
  ['finish', /^(end|finish|stop) (the |my |this )?workout$|^(im )?done for (today|the day|tonight)$|^(lets )?call it( a (day|night))?$/],
  ['quiet', /^(be )?(quiet|silent)$|^(hush|shush|shut up)$|^(stop talking|no more questions|less talking)$/],
  ['chat', /^(talk to me|you can talk( again)?|unmute)$/],
  ['undo', /^(undo( that)?|go back|(im |i am |i was )?not done( yet)?|(i )?wasnt done|back to the set)$/],
  ['yes', /^(yes|yeah|yep|yup|sure|do it|please|please do|yes please|go ahead)$/],
  ['no', /^(no|nope|nah|dont|no thanks|leave it)$/],
];

/**
 * @param {string} text
 * @returns {{type: string, n?: number, reps?: number, rir?: number}|null} rir and reps come alone or together
 *   ({type: 'log'}); 'done' may carry them too. null: not a command, so it is talk.
 */
export function parseHeard(text) {
  const t = normal(text);
  if (!t) return null;
  const words = t.split(' ').length;
  if (words <= 9) for (const [type, r] of SHORT) if (r.test(t)) return { type };
  const w = words <= 10 && t.match(TO_WEIGHT);
  if (w) return { type: 'weight', weight: Number(w[1]) + (w[2] ? 0.5 : 0) };
  const rir = words <= 12 ? leftIn(t) : null;
  const reps = words <= 12 ? repsIn(t) : null;
  const more = { ...(reps !== null && { reps }), ...(rir !== null && { rir }) };
  // "eight nine ten done", "ok I'm done, got nine"; not "I'm not done", "when I'm done"
  if (t === 'next' || (words <= 12 && /^(ok |okay |alright |and |that |thats |set |im |i am |all )*(done|finished)\b|\b(done|finished|racked it)$/.test(t) && !NOT.test(t) && !(rir !== null && /\bdone\b/.test(t) && !/^(ok |okay |im |all )*done\b/.test(t)))) return { type: 'done', ...more };
  if (reps !== null || rir !== null) return words <= 8 ? { type: 'log', ...more } : null;
  // a number on its own answers "how many left"
  const alone = t.replace(/^(maybe|about|like|probably|just|id say|uh|say|i think)( (maybe|about|like|just))? /, '');
  const n = num(alone);
  if (n !== null && !['a', 'to', 'too', 'for'].includes(alone)) return { type: 'number', n };
  return ['to', 'too', 'for'].includes(alone) ? { type: 'number', n: NUM[alone] } : null;
}

/** Is this feedback for the people who build the app? Says so plainly: "feedback", "file an issue", "note this". */
const FEEDBACK = /\bfeedback\b|\b(feature|bug) (request|idea|report)\b|\b(file|log|open|make|create|raise|add|take|write) (this |that |me |up )?(as )?(a |an )?(note|issue|bug|ticket|feature)\b|\b(log|note|write|jot|record) (this|that|it) (down|for)\b|\bfor (the|your) (report|developers?|diagnostics)\b/;
export const isFeedback = (text) => FEEDBACK.test(normal(text));

/** The end of a piece of feedback, said out loud. */
export const isFeedbackEnd = (text) => /\b(thats (it|all|the feedback|my feedback)|end (of )?feedback|feedback over|done with (the |my )?feedback|over and out)$/.test(normal(text));
