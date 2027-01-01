/**
 * The buddy's mouth: the ride coach's speaker (voice.ts, with its retries, its stall guard and its hush), plus the one
 * thing a conversation needs and the speaker doesn't say: is a line playing right now?
 */
import { createSpeaker, PRIORITY } from '../voice.js';
import { speechMs } from '../director.js';

export function createBuddyVoice({ synth = globalThis.speechSynthesis ?? null, Utterance = globalThis.SpeechSynthesisUtterance, onHealth, onError, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms) }                                                                                                                                                    = {})                                                                                                        {
  let line = null; // { text, at }: said and not over yet
  const speaker = createSpeaker({ synth, Utterance, onHealth, onError, now, setTimer, onGone: () => { line = null; } });
  /** Hand a line over; the speaker lets go of an old one as it takes it, so ours is noted after. */
  const play = (text, how) => {
    how();
    if (synth && Utterance) line = { text, at: now() };
  };
  return {
    active() {
      if (line && now() - line.at > 2 * speechMs(line.text) + 5000) line = null; // its end event got lost
      return Boolean(line);
    },
    say: (text) => play(text, () => speaker.say(text, PRIORITY.step)),
    /** The lifter is talking: stop mid-word. */
    cut: () => speaker.hush(),
    /** From the Start tap: speech needs one tap to be allowed. */
    unlock: (text        ) => play(text, () => speaker.retry(text)),
  };
}
