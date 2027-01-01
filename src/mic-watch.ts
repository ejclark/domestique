/**
 * Can the coach hear? Chrome says "listening" for a moment on every try, even when a call holds the microphone, so
 * only a stretch of listening with no trouble counts as hearing. The voice check (voice-check.ts) and the ride
 * (RideMic) say the reason aloud, because a rider with their hands on the bars doesn't read it. Eric rode three times
 * with nobody listening and only the screen knew (Dec 21). Pure: no DOM, no voice.
 */
/** Listening this long with no trouble is hearing. */
export const WELL_MS = 4000;

export const DEAF_SAID = {
  blocked: "I can't hear you. Chrome is blocking the microphone for this page.",
  'no-mic': "I can't hear you. A call or another app may have the microphone.",
  offline: "I can't hear you. There's no signal to turn speech into words.",
  unsupported: "I can't hear you. This browser can't turn speech into words.",
};

export class MicWatch {
  declare deafMs: number; declare why: any; declare badSince: any; declare goodSince: any;
  /** @param o trouble has to last this long: most of it is over in a second or two */
  constructor({ deafMs }: {deafMs: number}) {
    this.deafMs = deafMs;
    this.start(0);
  }

  /** The microphone was turned on. */
  start(now: number) { Object.assign(this, { why: 'no-mic', badSince: now, goodSince: null }); }

  /** What the recogniser says. */
  state(s: string, now: number) {
    if (s === 'listening') this.goodSince ??= now;
    else if (DEAF_SAID[s]) {
      Object.assign(this, { why: s, goodSince: null });
      this.badSince ??= now;
    }
  }

  /** Why it can't hear, in words to say; null when it can, or it is too soon to tell. */
  deaf(now: number): string|null {
    if (this.goodSince !== null && now - this.goodSince >= WELL_MS) this.badSince = null;
    return this.badSince !== null && now - this.badSince >= this.deafMs ? DEAF_SAID[this.why] : null;
  }
}

/** Trouble has to last this long on a ride before it is said. */
export const DEAF_MS = 10000;
/** After the start line, so the two don't run together. */
export const OFF_MS = 6000;
/** Android gives a page silence, not an error, while a call has the microphone (developer.android.com, Sharing audio
 * input), so a mic that is on and has not heard one word by now, with a question gone unanswered, is worth a line. A rider who was
 * asked nothing may just be quiet: the same line then is a fault alarm with no fault (critics, ADR 0094). */
export const NOTHING_MS = 60000;
/** Trouble is said this many times a ride at most, so a flaky signal doesn't turn the coach into an alarm. */
const MOST = 2;
export const OFF_SAID = "My microphone is off, so I can't hear you. Tap the microphone at the top to talk.";
/** A practice ride leaves the microphone off, because that is where the app is shown to other people. */
export const PRACTICE_SAID = 'This is a practice ride, so my microphone is off. Tap the microphone at the top to talk.';
export const HEAR_AGAIN = 'I can hear you now.';
export const NOTHING_SAID = 'I heard no answer. A call may have the microphone.';

/** What the ride says about its own microphone, each line at most once or twice. */
export class RideMic {
  declare offLine: string; declare began: number; declare onAt: any; declare said: any; declare told: boolean; declare nothing: boolean;
  declare watch: any;
  constructor() { this.start(0, {}); }

  /** @param o off: the mic isn't coming on by itself */
  start(now: number, { off = false, practice = false }: {off?: boolean, practice?: boolean}) {
    this.offLine = practice ? PRACTICE_SAID : off ? OFF_SAID : null;
    Object.assign(this, { began: now, onAt: now, said: 0, told: false, nothing: false, watch: new MicWatch({ deafMs: DEAF_MS }) });
  }

  /** The mic was turned on, at the start or by a tap. */
  opened(now) {
    this.onAt = now;
    this.watch.start(now);
  }

  state(s: string, now: number) { this.watch.state(s, now); }

  /**
   * A line to say now, or null. Called every couple of seconds.
   * @param o on: the mic is meant to be on;
   *   wordsAt: when any words last came in; asked: a question of the coach's got no answer
   */
  next(now: number, { on, wordsAt, asked }: {on: boolean, wordsAt: number, asked: boolean}) {
    if (!on) return this.offLine && now - this.began >= OFF_MS ? this.offLine : null;
    const deaf = this.watch.deaf(now);
    if (deaf) return this.told || this.said >= MOST ? null : `${deaf} I'll keep trying.`;
    if (this.told) return this.watch.badSince === null ? HEAR_AGAIN : null;
    const none = wordsAt < this.began && now - this.onAt >= NOTHING_MS;
    return none && asked && !this.nothing ? NOTHING_SAID : null;
  }

  /** That line was spoken. */
  spoke(text: string) {
    if (text === this.offLine) this.offLine = null;
    else if (text === NOTHING_SAID) this.nothing = true;
    else if (text === HEAR_AGAIN) this.told = false;
    else Object.assign(this, { told: true, said: this.said + 1 });
  }
}

/** Longer than this with no words, and the report says so: was the rider quiet, or was the phone deaf? */
export const SPELL_MS = 20000;

/**
 * A stretch with no words at all. On a real ride 88 s went by with none, just after the signal had dropped, and nothing told a
 * quiet rider from a deaf microphone (Dec 23). The phone's own "I hear a sound" and "I hear a voice" may tell, where it gives them.
 */
export class Spell {
  declare was: any;
  /** @param ears counts so far (talk-listen.ts) */
  begin(now: number, ears: {sound: number, speech: number}, starts: number) { this.was = { now, sound: ears.sound, speech: ears.speech, starts }; }

  /** Words have come, or the ride is over. @returns for the report */
  end(now, ears, starts): Loose|null {
    const { was } = this;
    this.begin(now, ears, starts);
    if (!was || now - was.now < SPELL_MS) return null;
    return { secs: Math.round((now - was.now) / 1000), sounds: ears.sound - was.sound, voices: ears.speech - was.speech, restarts: starts - was.starts, tells: ears.sound + ears.speech > 0 };
  }
}
