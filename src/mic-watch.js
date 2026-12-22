/**
 * Can the coach hear? Chrome says "listening" for a moment on every try, even when a call holds the microphone, so
 * only a stretch of listening with no trouble counts as hearing. The voice check (voice-check.js) says the reason
 * aloud, because a rider with their hands on the bars doesn't read it. Pure: no DOM, no voice.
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
  /** @param {{deafMs: number}} o trouble has to last this long: most of it is over in a second or two */
  constructor({ deafMs }) {
    this.deafMs = deafMs;
    this.start(0);
  }

  /** The microphone was turned on. @param {number} now */
  start(now) { Object.assign(this, { why: 'no-mic', badSince: now, goodSince: null }); }

  /** What the recogniser says. @param {string} s @param {number} now */
  state(s, now) {
    if (s === 'listening') this.goodSince ??= now;
    else if (DEAF_SAID[s]) {
      Object.assign(this, { why: s, goodSince: null });
      this.badSince ??= now;
    }
  }

  /** Why it can't hear, in words to say; null when it can, or it is too soon to tell. @param {number} now @returns {string|null} */
  deaf(now) {
    if (this.goodSince !== null && now - this.goodSince >= WELL_MS) this.badSince = null;
    return this.badSince !== null && now - this.badSince >= this.deafMs ? DEAF_SAID[this.why] : null;
  }
}
