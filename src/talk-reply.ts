/**
 * What the rider is still owed (ADR 0036, "What a real ride showed"). He asked; has he really heard an answer? On his real ride 7
 * of 24 answers were cut off as they began, by words that reached the page late, and never came back: he waited half a
 * minute while the report said 1.7 seconds. So this keeps three things in one place:
 * - the answer being given, and, cut off before he got anything out of it, the answer owed: said again once, when he is done;
 * - the wait he felt: from his last word to an answer he could hear, or to none at all, for the report (`answered` lines);
 * - what to show for it, on the thing he used: the microphone's icon for a word, Coach for a tap (gear.ts, talk-ui.ts).
 * Pure but for what is handed in: no DOM, no voice.
 */
import { speechMs } from './director.ts';

/** Heard this long, or to its end, an answer was an answer. */
export const HEARD_MS = 1500;
/** Cut off after that but before half of it, it is still worth saying again. */
const HALF = 0.5;
/** An answer owed for longer than this is about a moment that has passed. */
export const OWED_MS = 15000;
/** "Got that, nothing to say" shows this long. */
export const NOTED_MS = 2500;

export class Reply {
  declare trace: any; declare now: any; declare setTimer: any; declare wait: any; declare giving: any; declare owed: any;
  declare notedAt: any; declare last: number;
  constructor({ trace = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms) }: {trace?: Function, now?: () => number, setTimer?: Function} = {}) {
    Object.assign(this, { trace, now, setTimer });
    this.start();
  }

  start() {
    this.wait = null; // { from, by, cuts }: something meant for the coach, with no answer heard yet
    this.giving = null; // { text, by, at }: the answer the voice has now
    this.owed = null; // { text, by, at }: cut off before he heard it
    this.notedAt = -Infinity;
  }

  /** Said or tapped for the coach. Going on before an answer moves the start: he waits from his last word. */
  asked(from: number, by: 'voice'|'tap') {
    this.last = from;
    if (this.wait && !this.wait.cuts) this.wait.from = Math.max(this.wait.from, from);
    else this.wait ??= { from, by, cuts: 0 };
    if (this.wait.by !== 'tap') this.wait.by = by; // the room going on doesn't move the light from the button he used
  }

  /** Nothing will be said to it. @param why moved on, he stopped it: the other two in the report */
  none(why: 'noted'|'not for the coach'|'no answer') {
    if (why === 'noted') this.notedAt = this.now();
    if (this.owed) return; // the answer before it is still to come
    this.over({ none: why });
  }

  over(how) {
    const { wait } = this;
    this.wait = null;
    if (wait) this.trace('answered', { ms: Math.max(0, (how.at ?? this.now()) - wait.from), by: wait.by, cuts: wait.cuts, none: how.none });
  }

  /** The voice has an answer. @param o again: it was owed */
  given(text: string, { by = this.wait?.by ?? 'voice', again = false }: {by?: 'voice'|'tap', again?: boolean} = {}) {
    const g: {text: string, by: 'voice'|'tap', again: boolean, at: number, cut?: boolean} = (this.giving = { text, by, again, at: this.now() });
    this.owed = null;
    this.setTimer(() => { if (!g.cut) this.over({ at: g.at }); }, Math.min(HEARD_MS, speechMs(text)));
  }

  /**
   * The voice was stopped in this line. @param o stop: he told it to
   * @returns is he owed it?
   */
  cut(text: string|null, { stop = false }: {stop?: boolean} = {}): boolean {
    const g = this.giving;
    if (!g || g.text !== text) return false;
    this.giving = null;
    const played = this.now() - g.at;
    if (played < HEARD_MS) g.cut = true;
    if (g.cut && this.wait) this.wait.cuts += 1;
    if (stop) this.over({ none: 'he stopped it' });
    if (stop || g.again || played >= speechMs(text) * HALF) return false;
    this.owed = { text, by: g.by, at: this.now() };
    return true;
  }

  /** Take the answer owed, to say it again: once. */
  again(): {text: string, by: string}|null {
    const { owed } = this;
    this.owed = null;
    if (owed && this.now() - owed.at < OWED_MS) return owed;
    if (owed) this.over({ none: 'no answer' });
    return null;
  }

  /** "Stop": nothing is owed any more. */
  stop() {
    if (this.owed) this.over({ none: 'he stopped it' });
    this.owed = null;
  }

  /** The rider moved on to something else: the old answer is let go. */
  drop() {
    if (!this.owed) return;
    this.owed = null;
    this.over({ none: 'moved on' });
    this.wait = { from: this.last, by: 'voice', cuts: 0 };
  }

  /**
   * One signal, worked out and never kept, so no light can get stuck.
   * @param s asking: Claude has it; waiting: the answer waits for its turn
   * */
  signal({ asking, waiting, speaking }: {asking: boolean, waiting: boolean, speaking: boolean, by?: string}): {sign: 'working'|'answering'|'noted'|null, by: 'voice'|'tap'} {
    if (this.giving && !speaking && this.now() - this.giving.at > HEARD_MS) this.giving = null; // said to its end
    const by = this.owed?.by ?? this.giving?.by ?? this.wait?.by ?? 'voice';
    if (this.giving) return { sign: 'answering', by };
    if (this.owed || ((asking || waiting) && this.wait)) return { sign: 'working', by };
    return { sign: this.now() - this.notedAt < NOTED_MS ? 'noted' : null, by: 'voice' };
  }
}
