/** What the coach hears beside a weight that goes down: whether it is a light day, or may be for something that hurts (maybe-hurt.ts, ADR 0157). Mixed into Buddy. */
import { maybeHurt, plainOrder, saysLighter, saysNothing } from './maybe-hurt.ts';
import type { Session } from './session.ts';

/** A remark this close to a weight going down, before or after, is about it. */
const NEAR_MS = 3 * 60000;
/** Under this a line was only half heard, and what was missed could be the reason. 0: the browser doesn't say. */
const HALF_HEARD = 0.65;

interface Doubts {
  session: Session; now: () => number; mode: string; how: {hurt?: () => void}|null;
  /** What the line being answered asks for is an order and nothing more. */
  plain: boolean;
  onlyCount(text: string): boolean;
  weighed: {steps: Session['steps'], at: Map<string, number>}|null;
}
/** Each lift's weight, as its last set has it. */
const weights = (steps: Session['steps']) => new Map<string, number>(steps.filter((s) => s.kind === 'work').map((s) => [s.ex, s.weight]));

export const doubt = {
  /** A line of theirs, before it does anything. */
  weighReason(this: Doubts & typeof doubt, text: string, confidence = 0) {
    const t = this.now(), half = confidence > 0 && confidence < HALF_HEARD, { doubts } = this.session;
    this.wentLighter();
    if (maybeHurt(text)) this.hurts();
    if (half || !(saysNothing(text) || this.onlyCount(text))) {
      doubts.unsureAt = t;
      if (this.mode === 'wrap') this.hurts(); // there it is about the whole of it
      for (const [ex, at] of Object.entries(doubts.lowered as Record<string, number>)) if (t - at < NEAR_MS) this.session.doubt(ex);
    }
    this.plain = plainOrder(text);
  },

  hurts(this: Doubts) {
    this.session.sore = true;
    if (this.mode === 'wrap') this.how?.hurt?.(); // saved already
  },

  /** Does what is being answered make a light day? Then the coach may say that the usual weight comes back. */
  forToday(this: Doubts): boolean {
    const at = this.session.doubts.unsureAt;
    return this.plain && (at === null || this.now() - at >= NEAR_MS);
  },

  /** Something done later for what they said, once they had stopped or Claude had answered. */
  inTheirWords<T>(this: Doubts & typeof doubt, said: string, act: () => T): T {
    this.wentLighter();
    this.plain = saysLighter(said);
    const did = act();
    this.wentLighter();
    this.plain = true;
    return did;
  },

  /** Has a weight gone down since it was last looked at, by the line just answered or by a tap? */
  wentLighter(this: Doubts & typeof doubt) {
    const { steps, doubts } = this.session, was = this.weighed;
    if (was?.steps === steps) return;
    const at = weights(steps);
    for (const [ex, lb] of at) {
      if (!(lb < was?.at.get(ex))) continue;
      doubts.lowered[ex] = this.now();
      if (!this.forToday()) this.session.doubt(ex);
    }
    this.weighed = { steps: this.session.steps, at };
  },
};
