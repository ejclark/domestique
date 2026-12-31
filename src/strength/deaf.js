/**
 * A microphone that is on and hears nothing. Chrome says it is listening all the same: the wrong microphone (a TV's), one that is
 * muted, or no internet to turn speech into words. A lifter across the room then says "done" to nobody (the rehearsal, Dec 25: 22
 * walks to the laptop, and a workout that never got past its first set). So the coach says so once, the screen keeps saying it,
 * and the buttons are there until a word comes in.
 */

/** Our own numbers, ms: quiet after its questions, all of them together, before it doubts the microphone; no internet before it counts; listening again before that is over. */
export const QUIET_MS = 20000;
export const OFFLINE_MS = 10000;
const MEND_MS = 4000;
/** It looks four times a second; a page that slept counts for no more than this, ms. */
const LOOK_MS = 1000;

export const DEAF_LINES = {
  quiet: "I haven't heard you yet. Check Chrome's microphone, or press the buttons.",
  offline: "No internet, so I can't hear you. Press the buttons until it's back.",
};

export class Deaf {
  constructor() {
    this.why = null; // 'quiet' | 'offline' | null: it hears
    this.any = false; // a word came in, anyone's, its own voice too: the microphone works
    this.state = 'off';
    this.since = null; // in this state since then
    this.lostAt = null; // no internet since then
    this.quiet = 0; // ms it has waited for an answer and heard nothing. Added up over its questions: who answers one by hand is asked the next, and the third is asked with weights in their hands (Dec 31: told after 3:20, lying under them)
    this.at = null; // the last look
    this.told = new Set();
  }

  /** The microphone's state (talk-listen.js). It says listening again before each try that fails, so a mend counts only once it lasts. */
  mic(state, now) {
    if (state === 'offline' && this.lostAt === null) this.lostAt = now;
    if (this.state !== state) this.since = now;
    if (state !== 'offline' && state !== 'listening') this.lostAt = null;
    this.state = state;
  }

  /** Words came in. */
  heard() {
    this.any = true;
    this.lostAt = null;
    this.why = null;
  }

  /**
   * @param {number} now @param {{speaking: boolean, waiting: boolean}} o waiting: the coach has asked for something and nothing can go on without it
   * @returns {string} what to say now, once a workout for each trouble; '' for nothing
   */
  tick(now, { speaking, waiting }) {
    if (this.lostAt !== null && this.state === 'listening' && now - this.since >= MEND_MS) this.lostAt = null;
    if (this.any) this.quiet = 0;
    else if (!speaking && waiting && this.state === 'listening' && this.at !== null) this.quiet += Math.min(now - this.at, LOOK_MS);
    this.at = now;
    if (this.lostAt !== null && now - this.lostAt >= OFFLINE_MS) this.why = 'offline';
    else if (this.why === 'offline' && this.lostAt === null) this.why = null;
    if (!this.why && this.quiet >= QUIET_MS) this.why = 'quiet';
    if (!this.why || this.told.has(this.why)) return '';
    this.told.add(this.why);
    return DEAF_LINES[this.why];
  }
}
