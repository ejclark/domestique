/**
 * "Note": the clock stops, they say what is on their mind, "done" and it goes on where it was. Eric, Dec 27: he had to get up and write on a
 * chalkboard, with a set cut short for it, because "the sooner I get that out on the spot, the easier it will be to convey".
 *
 * What they say in it is theirs, word for word, with the lift and the moment; it goes with the workout's report. Nothing in a note is a
 * command but the words that end it: "done" (or ready, carry on), and "stop", which ends it and leaves everything standing. Feeling faint
 * is never taken for a note (buddy.js heard).
 *
 * And the other way round: somebody who plainly isn't happy with the coach gets one short question back once the weight is down, not "Got it."
 */
import { normal } from '../talk.js';
import { STOP } from './plain-talk.js';
import { noteText, parseHeard } from './heard.js';

/** Quiet for this long in a note: the way on is said once. And this long: the note is kept, and the workout goes on standing still. ms, our own numbers. */
export const NOTE_ASK_MS = 20000;
export const NOTE_ENDS_MS = 60000;
/** "What went wrong?" is asked once in this long, and an answer to it comes within WHY_MS. */
const WHY_AGAIN_MS = 300000;
export const WHY_MS = 15000;
export const WHY_LINE = 'What went wrong?';
export const NOTE_LINE = 'Go ahead.';

const DONE = /^((ok|okay|and|so|im|i am|thats|that is|all|yeah|yep|note|the note|is) )*(done|finished|it|all|end( of)?( the)? note|over and out)( (with|now)( (the|my|that) note)?)?$/;
/** "... the rests are too long, done": the word at the end closes it; "until I was done" does not. */
const AT_THE_END = /^(.*\S)[\s,.;:]+done[.!]?$/i;
const NOT_THE_END = /\b(i|im|am|is|its|are|were|was|be|been|being|get|gets|got|getting|when|until|not|have|has|had|say|says|said|saying|set|all|just|almost|nearly|the|a|word|youre|its|or)$/;

/** Does this line end the note, and what of it is still the note? @param {string} text @returns {{how: 'on'|'stop', text: string}|null} */
export function endsNote(text) {
  const n = normal(text);
  if (STOP.test(n)) return { how: 'stop', text: '' };
  if (DONE.test(n) || ['ready', 'resume'].includes(parseHeard(text)?.type)) return { how: 'on', text: '' };
  const [, before] = String(text).trim().match(AT_THE_END) ?? [];
  return before && !NOT_THE_END.test(normal(before)) ? { how: 'on', text: before.replace(/[\s,;:]+$/, '') } : null;
}

const joined = (texts) => texts.join('. ').replace(/([.!?])\. /g, '$1 ');

const YOU = '(you|youre|your|coach|this (app|thing|page|coach|voice)|the (app|thing|page|coach|mic|microphone|voice))';
const BAD = '(((fuck|fucked|fucking|mess|messed|messing|screw|screwed|screwing) (it |this |that |things )?up)|sucks?|broken|useless|terrible|awful|annoying|frustrating|horrible|garbage|stupid|a mess|not (working|listening|hearing|getting)|(isnt|arent|dont|doesnt|didnt|cant|wont) (work\\w*|listen\\w*|hear\\w*|get\\w*|understand\\w*|respond\\w*))';
const UNHAPPY = new RegExp(`\\b${YOU}\\b.*\\b${BAD}\\b|\\bare you (even )?(getting|hearing|listening|there|working)\\b|\\b(can|do|did) you (even )?(hear me|get (that|this|any of))\\b|\\b(this|thats|that|it|its) (is |s )?(so |really |very |pretty |getting )*(annoying|frustrating|not working|useless)\\b|\\bim (so |really |getting )*(frustrated|annoyed)\\b`);
/** Plainly not happy, with the coach or the app and not with the weight. */
export const unhappy = (text) => UNHAPPY.test(normal(text));

/** Methods of Buddy; `this` is the buddy. */
export const note = {
  /** "Note": every clock stops, and what follows is written down. @param {string} text what came with the word */
  startNote(text = '') {
    const s = this.session;
    if (this.voice.active()) this.voice.cut();
    this.saying = null;
    this.queue = this.queue.filter((q) => q.kind === 'cue');
    const first = noteText(text);
    this.turn = { kind: 'feedback', note: true, texts: first ? [first] : [], notes: [], where: this.where(), stood: s.stillFrom !== null || !['set', 'rest', 'checkin'].includes(s.phase) };
    this.lastFeedback = null;
    this.wordsAt = this.now();
    this.keepNote();
    if (!this.turn.stood) this.play(s.pause(this.now()));
    if (!first) this.speak({ kind: 'reply', text: NOTE_LINE, passing: true });
  },

  /** What is in it so far, written down: a page that closes in the middle of a note loses none of it. */
  keepNote() {
    const { turn } = this;
    if (turn.texts.length) turn.id = this.log.feedback(joined(turn.texts), { where: turn.where, id: turn.id ?? null, by: 'note' });
  },

  /** One more line while a note is open. @returns {string} what the log calls it */
  inNote(text) {
    this.wordsAt = this.now();
    this.turn.told = false;
    const end = endsNote(text);
    if (!end) this.turn.texts.push(text);
    else if (end.text) this.turn.texts.push(end.text);
    this.keepNote();
    if (end) this.endNote(end.how === 'on');
    return end && !end.text ? 'note ends' : 'note';
  },

  /** @param {boolean} [on] the workout goes on; without it everything goes on standing still */
  endNote(on = true) {
    const { turn } = this;
    if (!turn?.note) return false;
    this.turn = null;
    this.wordsAt = -Infinity;
    const text = joined(turn.texts);
    if (this.rest) this.rest.askAt = null;
    const got = text ? 'Noted.' : 'Nothing noted.';
    this.onLine = on && !turn.stood ? `${got} Carrying on.` : null;
    if (this.onLine) this.play(this.session.carryOn(this.now()));
    else this.reply(this.session.stillFrom !== null ? `${got} Say carry on.` : got);
    return true;
  },

  /** A call for help came into it: closed without a word, and the clocks go on as they were, for what comes next to stop them. */
  dropNote() {
    const { stood } = this.turn;
    this.turn = null;
    this.onLine = null;
    if (!stood) this.play(this.session.carryOn(this.now()));
  },

  /** Nobody has said anything in a note for a while. */
  quietNote(t) {
    const quiet = t - this.wordsAt;
    if (quiet >= NOTE_ENDS_MS) this.endNote(false);
    else if (quiet >= NOTE_ASK_MS && !this.turn.told) {
      this.turn.told = true;
      this.speak({ kind: 'reply', text: 'Is that all of it?', passing: true }); // the word itself stands on the screen: said here, it would come back as theirs
    }
  },

  /** Plainly unhappy: kept as it was said, and asked about once the weight is down. @returns {boolean} */
  askWhy(text, t) {
    if (!unhappy(text) || this.mode !== 'lift') return false;
    this.log.feedback(text, { where: this.where() });
    if (t - (this.whyAt ?? -Infinity) < WHY_AGAIN_MS) return false;
    this.whyAt = t;
    this.whyDue = true;
    return true;
  },

  /** The good moment for it: the weight is down, they have their breath, and nobody is saying anything. @returns {boolean} asked */
  asksWhy(t) {
    if (t - this.whyAt > WHY_AGAIN_MS || this.hush) return (this.whyDue = false);
    const landed = !this.rest || t - this.rest.at > (this.rest.land ?? 0) + 3000;
    if (this.session.phase === 'set' || !landed || this.paused || this.session.stillFrom !== null || this.queue.length || !this.idle(t) || t - this.wordsAt < 1500) return false;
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
