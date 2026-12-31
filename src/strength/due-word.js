/**
 * The one word the coach waits for, said as people say it when it isn't taken the first time: twice, or with a word about having said it. And what the
 * recogniser writes for it: "pretty" and "radio" for "ready", "John" for "done" (Dec 30: up to four times for one set). Only where that word is due and only a
 * whole line, so that the same words at any other moment, or in a song, do nothing. Where others may be heard, room.js weighs a line instead of this.
 */
import { normal } from '../talk.js';

/** The recogniser writes one word said twice as a line of its own; two or three of the same are one. More is a song, and with others about three are too. */
const TWICE = /^(done|ready|yes|yeah|no|next|finished|skip|wait|okay|go)( \1){1,2}$/;
/** @param {string} text @param {boolean} [room] others may be heard @returns {string} "done" for "done done"; any other line as it is */
export function once(text, room = false) {
  const m = TWICE.exec(normal(text)), all = normal(text).split(' '), half = all.length / 2;
  if (Number.isInteger(half) && new Set(all).size > 1 && all.slice(0, half).join(' ') === all.slice(half).join(' ')) return all.slice(0, half).join(' '); // a whole line written twice: "five pounds heavier five pounds heavier" is one step
  return m && !(room && m[0].split(' ').length > 2) ? m[1] : text;
}

/** Not yet, about another time, or somebody else's: "I said I need a minute to get ready", "when do I say ready", "dinner is ready". */
const NOT = /\b(not|never|dont|didnt|isnt|arent|almost|nearly|until|before|havent|cant|when|if|hold|wait|minutes?|seconds?|secs?|moment|time|get|getting|do i|am i|let me|stop|she|he|they|we were|my|is|was finished)\b/;
const START = '^(?:(?:ok|okay|so|well|yes|yeah|no|but|and|hey|coach|as) )*';
const TOLD = '(?:i|ive|i have) (?:already |just |literally )?(?:said|told you|told ya|been saying|keep saying)(?: that)?(?: (?:im|i am))?';
const TIMES = '(?: already| now| like| about| for)*(?: (?:the )?\\w+){0,3}? times?';
const DUE = {
  done: {
    sounds: /^(?:(?:im|i am|all|yeah|yes|ok|okay) )*(?:john|jon|don|dawn|dun|dan|dumb|gone|donne|doug)$/,
    told: new RegExp(`${START}${TOLD} (?:done|finished)(?: already| now)*$|${START}(?:im|i am) already (?:done|finished)$`),
    times: new RegExp(`\\b${TOLD} (?:done|finished)${TIMES}$`), // whatever came before it, with how often it was said at the end
  },
  ready: {
    sounds: /^(?:(?:im|i am|all|yeah|yes|ok|okay) )*(?:pretty|radio|reddy|eddie|freddy|betty|steady|red)$/,
    told: new RegExp(`${START}${TOLD} ready(?: already| now)*$|^(?:im |i am )?ready(?: already| now| come on| lets go)+$|^(?:(?:im|i am) )?ready (?:so )?what (?:are|is) (?:you|we) waiting for$|${START}(?:ive been|im already) ready$|^(?:(?:ok|okay|so|well|just|please|and) )*(?:hurry(?: it)?(?: up)?(?: already| please| now)?|come on(?: already| lets go| now)?|(?:get going|get on with it|get started)|what are you waiting for|start already|any ?time now)$`),
    times: new RegExp(`\\b${TOLD} ready${TIMES}$`),
  },
};
/** "Hold on, my phone is ringing", "just a sec": more time, whatever comes after it. */
const HOLD = /^(?:(?:oh|ok|okay|hey|no|just|please|coach) )*(?:hold on|hang on|wait|(?:just )?(?:a|one) (?:sec|second|minute|moment))\b/;
/** @param {string} text */
/** "Wait", in any of its forms, with no amount of time in it. @param {string} text */
export const waitsFor = (text) => { const t = normal(text); return (HOLD.test(t) || /\bnot (ready|yet|quite)\b/.test(t)) && !/\b(more|\d+|thirty|fifteen|minutes?|rest)\b/.test(t.replace(/\b(a|one) minute\b/, '')); };
export const holdsOn = (text) => { const t = normal(text); return HOLD.test(t) && t.split(' ').length <= 12; };
/** Yes to "Through?", and what it is written as. */
const YES = /^(?:(?:yes|yeah|yep|yup|yet|ya|yah|sure|of course|i am|im|through|correct|right|again|uh|again) ?)+$/;
/** So long a line is a story, words. */
const MOST = 16;

/**
 * @param {string} text @param {{due: 'done'|'ready'|null, asked?: boolean}} o due: what the coach waits for now; asked: it has just asked "Through?"
 * @returns {'done'|'ready'|null}
 */
export function dueWord(text, { due, asked = false }) {
  const t = normal(text);
  if (!due || !t || t.split(' ').length > MOST) return null;
  if (due === 'done' && asked && YES.test(t)) return due;
  const { sounds, told, times } = DUE[due];
  if (times.test(t)) return due;
  return sounds.test(t) || (told.test(t) && !NOT.test(t.replace(/^(?:.*\b)?(?:get going|get on with it|get started|(?:are|is) (?:you|we) waiting for|any ?time now)$/, ''))) ? due : null;
}
