/**
 * Hush: the rider quiets the coach's voice, now, and brings it back (ADR 0056). The owner, Dec 22: a coach
 * reading out numbers over someone looking at a ride view is a live microphone in the middle of a talk. Hushed,
 * nothing is said and nothing chimes; buzzes stay, and the screen shows the ride as always. The coach's lines are not
 * written out: that would take room the numbers need. It lasts for this ride only. Two lines are still said aloud: what to do when the rider says they feel faint or have chest pain,
 * and, on a real ride, the first "ease off" each time heart rate gets near max. Pure: no DOM; talk-ui.ts wires it.
 */
import { normal, strip } from './talk.js';

/** A practice ride starts hushed: read once as it starts, so the silence has a reason and a way out. */
export const HUSHED_START = 'Practice rides start quiet. Tap the megaphone at the top to hear the coach.';
/** First thing said when the voice comes back. */
export const BACK = "I'm back.";

/** The coach's own near-max lines (heart-guard.ts, coach.ts, talk.ts hotLine): they all name "your max". */
const NEAR_MAX = /\b(near|over) your max\b/;
/** Asks for the voice back. Whole lines only, so a class talking doesn't turn it on. */
const COME_BACK = /^((you can|start) )?(talk|speak|talking|speaking)( to me)?( again)?$|^(unmute|unhush|un mute|un hush)( yourself)?$|^(come back|voice (back )?on|turn (the|your) voice (back )?on|sound on)$/;

/** @returns "talk to me", "coach, talk", "unmute" */
export const wantsBack = (text        )          => COME_BACK.test(strip(normal(text)));

export class Hush {
                                                                          
  constructor() {
    this.on = false;
    this.practice = false;
    this.warned = false; // the near-max line has been said aloud this spell
  }

  /**
   * A ride begins. @param o quiet: starts hushed; practice: made-up sensors, so
   * its heart rate is nobody's
   */
  begin({ quiet = false, practice = false }                                       ) { Object.assign(this, { on: quiet, practice, warned: false }); }

  /** Heart rate is no longer near max: the next time is a new spell. */
  calm() { this.warned = false; }

  /**
   * Is this kept off the speaker? @param text the line, or null for a chime
   * @param o urgent: the rider said they are unwell (talk-session.ts); hot: heart rate is
   *   near max and the coach wants them to ease ("normal in a hard interval" names their max too, and can wait)
   */
  holds(text             , { urgent = false, hot = false }                                    = {}) {
    if (!this.on || urgent) return false;
    if (!text || this.practice || !hot || this.warned || !NEAR_MAX.test(text)) return true;
    this.warned = true;
    return false;
  }
}
