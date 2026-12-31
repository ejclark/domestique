/**
 * What the lifter wants changed, found inside whatever else is in the line: "it still says 15 but I need 40 pounds in each hand", "could you
 * switch the weight to ... 25s". heard.js takes only a line that is a command from its first word to its last; people who have been given the
 * wrong weight don't talk like that (Dec 30: the same weight was asked for four times, answered each time, and never changed).
 *
 * A number counts only with a word in front of it that asks for something, and a unit or the word "weight" beside it: "I need 45 minutes"
 * and "he needs 45 pounds" change nothing. No number, but plainly about the weight: `which`, and the coach asks for it. It never guesses one.
 */
import { normal } from '../talk.js';
import { digits } from './heard.js';

/** Longer than this is a story, words. */
const MOST_WORDS = 34;
/** Said of somebody else, of another day, of the body or of the shopping. */
const NOT_THIS = /\b(he|she|they|him|her|his|their|wife|husband|son|daughter|kids?|guys?|brother|sister|friend|weigh|weighed|lose|lost|losing|gain|gained|bod(y|ies)|yesterday|tomorrow|last (time|week|month|year)|next (week|month|year|time)|someday|one day|used to|(pounds?|lbs?) of)\b/;
/** They ask for something. */
const ASK = '(?:need(?:s|ed)?|want(?:s|ed)?|like to|should(?: be| say| have| read| do)|supposed to(?: be| say| have| read| do)?|chang(?:e|ed|ing)|mak(?:e|ing)|put|set|switch|swap|give me|gimme|us(?:e|ing)|asked(?: you)?(?: for| to)?|i said|told you|going to|gonna|go(?: up| down| back)?(?: to)?|going (?:up|down|with|to)|rais(?:e|ing)|lower|drop|bump|mov(?:e|ing)|lift(?:ing)?|got|holding|(?:up|down|back) to|instead)';
/** What takes it away, right before the number. */
const DENIED = /(?<!\bshould )\b(not|dont|doesnt|didnt|isnt|cant|cannot|couldnt|wont|never|no|says|say|saying|said its|shows?|showing|seeing|see|reads|from|instead of|than|was|were|did)( (it|its|its at|at|the|a|like|about|still|only|just|with|to|do|lift|need|want|even|set|weight|weights))*$/;
/** So many up or down is a step, not a weight (by-steps.js takes the plain ones), or it is their own body. */
const BY = /\b(drop(ping)?|cut(ting)?|shed|lower|raise|raising|add|up|down|bump)( (it|that|the|weights?|by|another|like|about))*$/;
/** Not asked for now: "if I wanted 30", "when I said 35", "there should be a way to see 30". */
const SUPPOSE = /\b(?:(?:if|when|whenever|like|the time|until|unless|because) (?:i|we|you) (?:\w+ )?(?:said|say|want(?:ed)?|need(?:ed)?|ask(?:ed)?|told|used?|put|set|change[ds]?)\b(?: \w+){0,4}|there (?:should|could|ought to|needs? to|has to) be(?: \w+){0,9})$/;
const UNIT = '(?: ?(?:pounds?|lbs?)\\b|s\\b| (?:in |on |for )?(?:each|both|per|a|either) (?:hands?|sides?|arms?)\\b)';
const POUNDS = new RegExp(`\\b(\\d{1,3})( 5)?(?=${UNIT})`, 'g');
const TO = /\bweights?(?: \w+){0,2} (?:to|at|be) (?:be )?(\d{1,3})( 5)?\b(?! (?:reps?|seconds?|secs?|minutes?|mins?|sets?|times?|more|percent)\b)/g;
const HAS_ASK = new RegExp(`\\b${ASK}\\b`);
const REPS = /\b(\d{1,2}) reps?\b/g;
const REPS_TO = /\b(?:set|make|put|switch|want|need) (?:the |my )?reps? (?:to |at )?(\d{1,2})\b/;
/** For the sets to come, not a count of the set that's done. */
const TO_COME = /\b(need|want|like to|lets|let us|make it|give me|going to|gonna|ill|i will|can (we|i|you)|could (we|i|you)|should be|supposed to be|next (set|one|sets)|from (here|now) on|for the (rest|next))\b/;
/** About the weight, or the reps, and something is to be done about it. */
const TROUBLE = '(?:wrong|change|chang(?:ed|es|ing)|raise|raising|lower|fix|adjust|update|set|not right|isnt right|arent right|incorrect|different|messed up|way off|too low|too high)';
const which = (what) => new RegExp(`\\b${TROUBLE}\\b(?: \\w+){0,5} ${what}\\b|\\b${what}(?: \\w+){0,3} ${TROUBLE}\\b`);
const WEIGHT = which('weights?'), REP = which('(?:reps?|repetitions?)');
/** Talk about the picture, or it no longer matters. */
const LET_GO = /\b(doesnt (really |even )?matter|never ?mind|forget it|its fine|thats fine|no big deal|picture|video|clip|film|tilted|facing|upside|inverted)\b/;
/** Which lift, when they name it: the word weightTo looks for. */
const LIFT = /\b(bench|close grip|row|curl|raise|press|squat|lunge|deadlift)(?:e?s)?\b/;

/**
 * @param {string} text one thought, its pieces joined
 * @returns {{type: 'weight', weight: number, lift?: string}|{type: 'aim', reps: number}|{type: 'which', what: 'weight'|'reps'}|null}
 */
export function wantsIn(text) {
  const t = digits(normal(text));
  if (!t || t.split(' ').length > MOST_WORDS || NOT_THIS.test(t)) return null;
  const asked = [...t.matchAll(POUNDS), ...t.matchAll(TO)]
    .map((m) => ({ at: m.index + m[0].search(/\d/), n: Number(m[1]) + (m[2] ? 0.5 : 0) }))
    .filter(({ at, n }) => n > 0 && HAS_ASK.test(t.slice(0, at)) && !DENIED.test(t.slice(0, at).trim()) && !BY.test(t.slice(0, at).trim()) && !SUPPOSE.test(t.slice(0, at).trim()) && !/\bmy$/.test(t.slice(0, at).trim()))
    .sort((a, b) => a.at - b.at).at(-1); // the last one: "not 20, 30 pounds", and the one after "but"
  if (asked) {
    const lift = LIFT.exec(t)?.[1].replace(' ', '-');
    return { type: 'weight', weight: asked.n, ...(lift && { lift }) };
  }
  const to = REPS_TO.exec(t);
  if (to) return { type: 'aim', reps: Number(to[1]) };
  const reps = [...t.matchAll(REPS)].at(-1);
  if (reps && TO_COME.test(t) && !DENIED.test(t.slice(0, reps.index).trim())) return { type: 'aim', reps: Number(reps[1]) };
  if (LET_GO.test(t)) return null;
  if (WEIGHT.test(t)) return { type: 'which', what: 'weight' };
  return REP.test(t) ? { type: 'which', what: 'reps' } : null;
}

/** They ask the coach for something it may not know how to do. */
const REQUEST = /^((so|and|ok|okay|hey|well|but|now|coach|please) )*((can|could|would|will) you|show me|tell me|give me|turn|open|play|take me|add|remove|delete|send|call|note|notes?$|take (a )?notes?)\b/;
/** @param {string} text */
export const requests = (text) => REQUEST.test(normal(text));
