/**
 * Notes for whoever builds the app (ADR 0036). The rider says "feedback", or plainly gives some, and the coach goes
 * quiet and writes everything down until they stop, then says "Got it". Nothing is judged, answered or sent to Claude
 * while a note is open; it goes in the rider's own report (talk-log.js) with the ride's numbers at that moment.
 * Eric gave his first ride's worth of feedback to a coach that dropped it, asked him to repeat it and promised to
 * keep it (Dec 21). Pure: no DOM, no voice, no clock of its own.
 */
import { normal } from './talk.js';

/** This long with no words ends a note they asked for by name, or one that stops short ("it would be nice to"): they are looking for the rest. */
export const NOTE_QUIET_MS = 6000;
/** A whole thought that Claude took for feedback, in the middle of talk, needs less: they don't know a note is open. On a real ride 6 s, and then the summing up, was 8 to 17 s of silence; going on after "Got it" still joins (NOTE_MORE_MS). */
export const NOTE_DONE_MS = 2500;
/** More words that a thought doesn't end on than an answer waits for (talk-session.js): here a second or two is cheap. */
const STOPS_SHORT = /\b(and|but|or|so|because|cause|cuz|then|if|when|where|while|than|to|the|a|an|my|your|of|for|with|at|in|on|um|uh|er|hmm|like|be|is|are|was|have|has|i|we|you|not|just|really|would|will|could|should|can)$/;
/** "Feedback" alone opens one: time to think before the first word. */
export const NOTE_FIRST_MS = 12000;
/** A class that never pauses can't hold the coach quiet for a whole ride. */
export const NOTE_MAX_MS = 180000;
/** After "Got it", more in the same vein joins as another note. */
export const NOTE_MORE_MS = 20000;
export const GOT_IT = 'Got it.';
export const NO_NOTE = 'I heard no feedback. Say feedback when you\'re ready.';
export const TAKING = 'Taking notes. Talk as long as you like; stop when you\'re done.';

/** The rider wants the coach's view of them, which is a question. */
const WANTS_MINE = /\b(give|giving|tell|offer) me\b.*\bfeedback\b|\b(do|have|got) you\b.*\b(any |some )?feedback\b.*\b(for|on) (me|my)\b|^(any|whats your|what is your|what) (\w+ ){0,2}feedback\b/;
/** Something for the people building the app. */
const FOR_APP = /\b(feedback|feature request|diagnostics|(file|log|raise|open|create) (a|an|this|that|it)\b.*\b(issue|bug|ticket|request)|(log|note|record) (this|that)|(write|jot|note) (this|that|it) down|(take|make) a note|report a bug)\b/;

/** Is this line the start of a note? @param {string} text */
export function opensNote(text) {
  const n = normal(text);
  return FOR_APP.test(n) && !WANTS_MINE.test(n) && !asksNoted(text);
}

/** "Did you get my feedback?" @param {string} text */
export const asksNoted = (text) => {
  const n = normal(text);
  return n.split(' ').length <= 14 && /\b(did|do|have|are) you\b.*\b(get|got|getting|catch|caught|hear|heard|save|saved|captur\w*|writ\w*|record\w*|not(e|ed|ing)|take|taking)\b/.test(n) && /\b(feedback|notes?)\b/.test(n);
};

/** Nothing in it but the opening words. */
const isBare = (text) => normal(text).replace(/\b(hey|ok|okay|so|coach|i|ive|have|got|want|wanted|need|to|give|you|some|a|an|bit|of|here|is|heres|my|this|is|log|take|make|note|feedback|please|can|could|for|the|app)\b/g, '').trim() === '';
/** "That's it": the note is finished now. */
const ENDS = /(^|\b)(thats (it|all|everything|the feedback)|end (of )?(the |my )?(feedback|note)|im done|all done)$/;
export const endsNote = (text) => ENDS.test(normal(text));

/** The rider is back to talking about the ride. */
const BODY = /\b(legs?|tired|heavy|heart|breath\w*|sore|hurts?|pain|watts?|cadence|water)\b/;
/** More for the note just closed? @param {string} text */
export function addsMore(text) {
  const n = normal(text);
  if (/^(and|also|plus|oh and|one more|another|or) /.test(n)) return true;
  return n.split(' ').length >= 7 && !BODY.test(n) && !/^(what|whats|why|how|hows|when|where|should|can|could|do|does|did|is|am|are|will|would) /.test(n);
}

/** One note, from its first word to "Got it". */
export class Note {
  /** @param {{at: number, ride: string, before?: string[]}} o before: lines just before it that were passed over; saidAt: its first words came in then, and Claude took a moment to see they were a note */
  constructor({ at, ride, before = [], saidAt = at }) {
    Object.assign(this, { at, ride, before, parts: [], lastAt: Number.isFinite(saidAt) ? Math.min(at, saidAt) : at, bare: true });
  }

  /** @param {string} text @param {number} now */
  add(text, now) {
    this.parts.push(text);
    if (now > this.at) this.lastAt = now;
    if (!isBare(text)) this.bare = false;
  }

  /** Finished? @param {number} now @param {number} wordsAt when any words last came in */
  over(now, wordsAt) {
    return now - this.at >= NOTE_MAX_MS || now - Math.max(this.lastAt, wordsAt) >= (this.bare ? NOTE_FIRST_MS : this.parts.some(opensNote) || STOPS_SHORT.test(normal(this.parts.at(-1))) ? NOTE_QUIET_MS : NOTE_DONE_MS);
  }

  /** For the report. */
  entry() { return { text: this.parts.join('. '), before: this.before.length ? this.before.join('. ') : null, secs: Math.max(0, Math.round((this.lastAt - this.at) / 1000)), ride: this.ride }; }
}
