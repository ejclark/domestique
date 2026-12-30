/**
 * Somebody who plainly isn't happy with the coach gets one short question back once the weight is down, not "Got it."
 */
import { normal } from '../talk.js';

/** "What went wrong?" is asked once in this long, which is once a workout (asked every five minutes it was one more thing to be cross about, Dec 30), and an answer to it comes within WHY_MS. */
const WHY_AGAIN_MS = 1800000;
export const WHY_MS = 15000;
export const WHY_LINE = 'What went wrong?';

const YOU = '(you|youre|your|coach|this (app|thing|page|coach|voice)|the (app|thing|page|coach|mic|microphone|voice))';
const BAD = '(((fuck|fucked|fucking|mess|messed|messing|screw|screwed|screwing) (it |this |that |things )?up)|sucks?|broken|useless|terrible|awful|annoying|frustrating|horrible|garbage|stupid|a mess|not (working|listening|hearing|getting)|(isnt|arent|dont|doesnt|didnt|cant|wont) (work\\w*|listen\\w*|hear\\w*|get\\w*|understand\\w*|respond\\w*))';
const UNHAPPY = new RegExp(`\\b${YOU}\\b.*\\b${BAD}\\b|\\bare you (even )?(getting|hearing|listening|there|working)\\b|\\b(can|do|did) you (even )?(hear me|get (that|this|any of))\\b|\\b(this|thats|that|it|its) (is |s )?(so |really |very |pretty |getting )*(annoying|frustrating|not working|useless)\\b|\\bim (so |really |getting )*(frustrated|annoyed)\\b`);
/** Plainly not happy, with the coach or the app and not with the weight. */
export const unhappy = (text) => UNHAPPY.test(normal(text));

/** Methods of Buddy; `this` is the buddy. */
export const why = {
  /** Plainly unhappy: asked about once the weight is down. @returns {boolean} */
  askWhy(text, t) {
    if (!unhappy(text) || this.mode !== 'lift') return false;
    if (t - (this.whyAt ?? -Infinity) < WHY_AGAIN_MS) return false;
    this.whyAt = t;
    this.whyDue = true;
    return true;
  },

  /** The good moment for it: the weight is down, they have their breath, and nobody is saying anything. @returns {boolean} asked */
  asksWhy(t) {
    if (t - this.whyAt > WHY_AGAIN_MS || this.hush) return (this.whyDue = false);
    const landed = !this.rest || t - this.rest.at > (this.rest.land ?? 0) + 3000;
    if (this.session.phase === 'set' || !landed || this.session.stillFrom !== null || this.queue.length || !this.idle(t) || t - this.wordsAt < 1500) return false;
    this.whyDue = false;
    this.askedWhy = t + 1200; // said by then
    if (this.rest?.askAt) this.rest.askAt = Math.max(this.rest.askAt, t + WHY_MS); // one question at a time
    this.reply(WHY_LINE, { asks: true });
    return true;
  },

  /** Was "What went wrong?" just asked? Then what comes now is the answer, whatever it is about. */
  toldWhy(t) {
    return t - (this.askedWhy ?? -Infinity) < WHY_MS;
  },
};
