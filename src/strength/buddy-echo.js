/**
 * The buddy's own voice in the microphone, told apart from the lifter's words, one word run at a time. The ride
 * coach threw a whole line away when any of it overlapped its voice, and on Eric's first voice ride (Dec 21) that
 * lost 11 of 34 lines, his feedback among them. Here only the buddy's own words go; whatever is left is theirs.
 */
import { normal } from '../talk.js';
import { speechMs } from '../director.js';

/** How long after a line has begun its words can still turn up in the microphone; for a line that takes about as long to say, a little after its end: that is where it says "coach, ready". */
export const KEEP_MS = 12000;
const PAST_END_MS = 3000;
/** This many of the buddy's words in a row are an echo; fewer may be a coincidence. */
const RUN = 4;

export class Echo {
  /** @param {{now?: () => number}} [o] */
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
    this.lines = [];
  }

  /** @param {string} text a line the buddy starts to say */
  said(text) {
    const t = this.now();
    this.lines = [...this.lines.filter((l) => t < l.until), { at: t, until: t + Math.max(KEEP_MS, speechMs(text) + PAST_END_MS), words: normal(text).split(' ') }];
  }

  /**
   * Does this sound like the line being spoken now, misheard? Only decides whether to stop talking yet; the words
   * themselves still go through strip(). On a phone speaker a half-heard echo would otherwise cut every line short.
   * @param {string} text
   */
  likely(text) {
    const l = this.lines.at(-1);
    const w = normal(text).split(' ').filter(Boolean);
    return Boolean(l) && w.length > 0 && w.filter((x) => l.words.includes(x)).length / w.length >= 0.6;
  }

  /** Did it say these very words, in a row, in the last few seconds? @param {string} text */
  lately(text) {
    const w = normal(text);
    return this.lines.some((l) => this.now() < l.until && ` ${l.words.join(' ')} `.includes(` ${w} `));
  }

  /** Seconds from the end of its own line to its words coming back: how far behind the microphone's words are, measured with a voice whose time is known. Null: not its line, or still being said. @param {string} text */
  since(text) {
    const w = normal(text), l = this.lines.findLast((x) => x.words.join(' ').endsWith(w));
    const s = l ? (this.now() - l.at - speechMs(l.words.join(' '))) / 1000 : -1;
    return s > 0 ? Math.round(s * 10) / 10 : null;
  }

  /**
   * How far into the line being spoken now these words first come, 0 to 1; null: it doesn't say them. Heard well before
   * that moment, they can't be its echo. @param {string} text
   */
  firstAt(text) {
    const l = this.lines.at(-1)?.words ?? [];
    const w = normal(text).split(' ').filter(Boolean);
    const i = w.length ? l.findIndex((_, k) => w.every((x, n) => l[k + n] === x)) : -1;
    return i < 0 ? null : i / l.length;
  }

  /**
   * What is left of a heard line once the buddy's own words are taken out.
   * @param {string} text @param {{over?: boolean}} [o] over: the buddy was speaking during it, so a short line made only of its words is an echo too
   * @returns {string} the lifter's words, as heard; '' when it was all echo
   */
  strip(text, { over = false } = {}) {
    const t = this.now();
    const lines = this.lines.filter((l) => t < l.until);
    const raw = String(text ?? '').trim().split(/\s+/).filter(Boolean);
    if (!lines.length || !raw.length) return raw.join(' ');
    const w = raw.map((x) => normal(x));
    if (over && raw.length < RUN) return hasRun(lines.at(-1).words, w.filter(Boolean)) ? '' : raw.join(' '); // only what it is saying now
    const mine = w.map(() => false);
    for (const l of lines) {
      for (let i = 0; i < w.length; i++) {
        let best = 0;
        for (let j = 0; j < l.words.length; j++) {
          let n = 0;
          while (i + n < w.length && j + n < l.words.length && w[i + n] === l.words[j + n]) n += 1;
          best = Math.max(best, n);
        }
        if (best >= RUN) for (let k = 0; k < best; k++) mine[i + k] = true;
      }
    }
    return raw.filter((_, i) => !mine[i]).join(' ');
  }
}

/** Does the line hold these words, in a row? */
function hasRun(words, run) {
  return run.length > 0 && words.some((_, i) => run.every((x, k) => words[i + k] === x));
}
