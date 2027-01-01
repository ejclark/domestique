/**
 * A microphone that is on and hears nothing. Chrome says it is listening all the same: the wrong microphone (a TV's), one that is
 * muted, or no internet to turn speech into words. A lifter across the room then says "done" to nobody (the rehearsal, Dec 25: 22
 * walks to the laptop, and a workout that never got past its first set). So the coach says so once, the screen keeps saying it,
 * and the buttons are there until a word comes in.
 *
 * One that has heard them and then dies ('lost') is harder to tell: who lifts says nothing either. So quiet alone is never enough. Its own question has gone
 * unanswered and not a sound came in, and then either the microphone's level is looked at, once (mic-level.ts: a live one is never at nothing), or they
 * press the button for what they always said.
 */

/** Our own numbers, ms: quiet after its questions, all of them together, before it doubts the microphone; no internet before it counts; listening again before that is over. */
export const QUIET_MS = 20000;
export const OFFLINE_MS = 10000;
const MEND_MS = 4000;
/** It looks four times a second; a page that slept counts for no more than this, ms. */
const LOOK_MS = 1000;
/** Our own numbers, ms: this long after its question an answer has most often come, and this long after it a press comes from somebody who tried saying it first; no sound at all for this long is worth a look; while it is lost, try again this often. */
export const REPLY_MS = 4000;
export const TRIED_MS = 8000;
export const HUSH_MS = 20000;
export const AGAIN_MS = 15000;

export const DEAF_LINES = {
  quiet: "I haven't heard you yet. Check Chrome's microphone, or press the buttons.",
  offline: "No internet, so I can't hear you. Press the buttons until it's back.",
  lost: "I can't hear a thing. Press Set done. I'm trying the microphone again.",
  lostRest: "I can't hear a thing. The buttons work. I'm trying the microphone again.",
};

export class Deaf {
                                                                                                                                   
                                                                                                                 
                                                                                               
  constructor() {
    this.why = null; // 'quiet' | 'offline' | 'lost' | null: it hears
    this.any = false; // a word came in, anyone's, its own voice too: the microphone works
    this.state = 'off';
    this.since = null; // in this state since then
    this.lostAt = null; // no internet since then
    this.quiet = 0; // ms it has waited for an answer and heard nothing. Added up over its questions: who answers one by hand is asked the next, and the third is asked with weights in their hands (Dec 31: told after 3:20, lying under them)
    this.at = null; // the last look
    this.told = new Set();
    this.sounds = 0; // the browser's own count of sounds and voices, where it keeps one
    this.last = null; // the last time anything came in: a word or a sound
    this.looked = false; // its level, since then
    this.triedAt = -Infinity;
    this.flat = false; // the level said so, so the level can say it is over
    this.fine = false; // the level says it lives, so a press is only a press
    this.hands = 0; // answers they gave by hand, with not a sound to hear
  }

  /** The microphone's state (talk-listen.ts). It says listening again before each try that fails, so a mend counts only once it lasts. */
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
    this.arrives(null);
  }

  /** Something came in, so it isn't dead. @param now null: the next look says when */
  arrives(now             ) {
    Object.assign(this, { last: now, looked: false, hands: 0, flat: false, fine: false });
    if (this.why === 'lost') this.why = null;
  }

  /** Not a sound for a while, from a microphone that has heard them? */
  hush(now) {
    return this.any && this.state === 'listening' && this.last !== null && now - this.last >= HUSH_MS;
  }

  /** Is it time to look at its level? @param asked its question has stood since then */
  wants(now, asked             ) {
    if (this.why === 'lost') return now - this.triedAt >= AGAIN_MS;
    return !this.why && !this.looked && this.hush(now) && asked !== null && now - asked >= REPLY_MS;
  }

  /** It is being tried. */
  tries(now) {
    this.looked = true;
    this.triedAt = now;
  }

  /** What came of it. @param level unknown: this device doesn't say, so once is enough (a phone may beep each time) */
  level(level                          ) {
    this.fine = level === 'alive';
    if (level === 'dead' && this.looked && !this.why) Object.assign(this, { why: 'lost', flat: true });
    if (level === 'alive' && this.why === 'lost' && this.flat) this.arrives(null);
    if (level === 'unknown') this.triedAt = Infinity;
  }

  /** They pressed what they could have said. Once may be handy; long after its question, or twice, with not a sound between, it hears nothing. @param waited ms its question had stood */
  byHand(now, waited        ) {
    if (this.why || this.fine || !this.sounds || !this.hush(now)) return;
    this.hands += waited >= TRIED_MS ? 2 : 1;
    if (this.hands >= 2) Object.assign(this, { why: 'lost', triedAt: -Infinity });
  }

  /**
   * @param o waiting: the coach has asked for something and nothing can go on without it; sounds: heard so far; set: in one now
   * @returns what to say now, once a workout for each trouble; '' for nothing
   */
  tick(now        , { speaking, waiting, sounds = this.sounds, set = false }                                                                       )         {
    if (sounds > this.sounds) this.arrives(now);
    this.sounds = sounds;
    this.last ??= now;
    if (this.lostAt !== null && this.state === 'listening' && now - this.since >= MEND_MS) this.lostAt = null;
    if (this.any) this.quiet = 0;
    else if (!speaking && waiting && this.state === 'listening' && this.at !== null) this.quiet += Math.min(now - this.at, LOOK_MS);
    this.at = now;
    if (this.lostAt !== null && now - this.lostAt >= OFFLINE_MS) this.why = 'offline';
    else if (this.why === 'offline' && this.lostAt === null) this.why = null;
    if (!this.why && this.quiet >= QUIET_MS) this.why = 'quiet';
    if (!this.why || this.told.has(this.why)) return '';
    this.told.add(this.why);
    return DEAF_LINES[this.why === 'lost' && !set ? 'lostRest' : this.why];
  }
}
