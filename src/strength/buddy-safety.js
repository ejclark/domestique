/**
 * Pain, dizziness and a stuck rep: read on the phone, before anything else, at any moment, with no call to Claude
 * and no judgment about who was talking. A false alarm costs one short question; a miss could cost an injury.
 *   unwell  chest pain, faint, can't breathe   stop everything, the workout waits
 *   pain    a joint or something sharp         that set is over, the workout waits. A pop, numb, weak all at once, a bruise (torn.js): today
 *   stuck   a failed or stuck rep              the way out first, then a step lighter
 */
import { normal } from '../talk.js';
import { BAIL } from './card.js';
import { moveFor } from './technique.js';
import { ASKED, torn } from './torn.js';
import { DOWN_SAY } from './put-down.js';

const JOINT = '(knees?|shoulders?|(lower |upper )?back|elbows?|wrists?|hips?|neck|spine|ankles?|hamstrings?|groin|pec|ribs?|hands?|fingers?|foot|achilles|rotator cuff)';
/** Said to rule it out, or not about a body: taken away before looking. */
const FINE = /\b(no|not|without|zero|never|isnt|doesnt|didnt|dont|wasnt|arent) ((really|any|even|a|have|feel|in|get|too|that) )*(chest )?(pain(ful)?|hurt(s|ing)?|sore|dizzy|faint|lightheaded|stuck|failed|fail)\b|\bpain in the (ass|butt|neck to)\b|\b(a|such a|the) ((real|royal|huge|massive|big|bit of a|total|bad|weird) )*pain (to|when|if|loading|setting|getting|trying|changing|having)\b|\b(it |that |would )?wont hurt\b|\bhurts? (my |the )?(feelings|wallet|eyes)\b|\bwent (well|great|good|fine|easy|through|deeper|lower)\b/g;
const UNWELL = /\bchest (hurts|pain|pains|is tight|feels tight)\b|\bpain in my chest\b|\b(dizzy|lightheaded|light headed|woozy|about to faint|going to faint|gonna faint|feel faint|feeling faint|pass out|passing out|blacking out|seeing (spots|stars))\b|\bcant (breathe|catch my breath)\b/;
const PAIN = new RegExp(`\\b(sharp|shooting|stabbing|bad|weird|real|some|joint) pain\\b|\\b(my|the|this|left|right) ${JOINT} ((really|kind of|kinda|just|still|is|are|does|feels?|started) )*(hurts?|hurting|killing|pain(ful)?|tweaked|popped|gave out|locked up|went)\\b|\\bpain in (my|the) \\b|\\b(tweaked|pulled|strained|popped|tore|torn) (something|my|a muscle)\\b|\\bsomething (popped|snapped|tweaked)\\b|\\b(ow|ouch|oww+)\\b|\\b(that|this|it) (really )?hurts?\\b`);
/** Only while lifting: "I can't get it up" is a stuck bar then, and conversation later. */
const STUCK = /\b(im|i am|got|its|bars|bar is) stuck\b|\bcant (get|lift|press|push|move) (it|this|them)( back)?( up| off)?\b|\b(dropped|dropping) (it|them|the (bar|weight|dumbbells?))\b|^help( me)?$/;
/** Any time: the last rep didn't go. */
const FAILED = /\b(i )?failed( (it|that|the|on the))?( last)?( (rep|set|one))?$|\bmissed (the last|that|a) (rep|one)\b/;

/** @param {string} text @param {{lifting?: boolean}} [o] @returns {'unwell'|'pain'|'stuck'|null} */
export function danger(text, { lifting = false } = {}) {
  const t = normal(text).replace(FINE, ' ');
  const sign = torn(text);
  if (UNWELL.test(t) || sign === 'now') return 'unwell';
  if (sign || PAIN.test(t) || ASKED.test(t)) return 'pain';
  if ((lifting && STUCK.test(t)) || FAILED.test(t)) return 'stuck';
  return null;
}

export const UNWELL_LINE = "Put the weight down and sit. If it's chest pain, or you can't breathe or feel faint, call 911 now. The workout's paused.";
/** A numb face, or a numb arm beside a heavy chest (torn.js). */
export const NOW_LINE = "Put the weight down and sit. If your face or one side went numb, or your chest feels wrong, call 911 now. The workout's paused.";
/** A pop, tingling, weak all at once, a bruise: no question and no waiting for tomorrow. It names no injury. Numb or weak can be more than an arm: that is said too. @param {'pop'|'numb'} sign */
export const TODAY = 'Get that looked at today.';
export const tornLine = (sign) => `Stop the set. Put the weights down. ${TODAY}${sign === 'numb' ? ' If your face is numb too, or your chest hurts, call 911 now.' : ''} The workout's paused.`;
/** Said once, before somebody's first lift: that a word is enough. No word to learn, and none that would stop a set when the microphone hears it back. */
export const HURT_TELL = 'If anything hurts, say so and we stop.';
/** Pain: stop, then one question. The lift stays off unless they say it's fine. overhead: on their back, a weight in each hand. */
export const painLine = (name, overhead = false) => `Stop there. ${overhead ? DOWN_SAY : 'Put it down.'} Is it sharp, or in a joint? If so, we drop the ${name}.`;
/** Stuck: the way out for this lift, from its own card. @param {string} ex */
export function stuckLine(ex) {
  const way = BAIL[moveFor(ex)?.bail] ?? 'put it down, any way that is safe.';
  return `${way[0].toUpperCase()}${way.slice(1)} That set's over.`;
}
/** "It's only tired muscle", "I'm fine": the pain question answered with a no. */
export const isJustTired = (text) => /\b(just|only) (the )?(tired|sore|muscle|muscles|burn|burning|fatigue|a burn|a cramp)\b|\b(its|im|i am|its all|that was) (fine|ok|okay|good|alright|nothing)\b|^(no|nope|nah)\b|\bnot (sharp|a joint|in (a|the) joint)\b/.test(normal(text));
