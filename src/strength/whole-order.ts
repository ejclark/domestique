/**
 * When is an order over? Every line waits a moment for more, because people stop to breathe inside one: "make it", a breath, "fifteen".
 * After a few words nothing comes that would change them, and there that wait protects nothing. Left out, because another order begins with them:
 * "skip" (this lift), "stop" (counting), "go back" (to twenty), "make it 20" (five, or on the row), "I got" (eight), "two" (left), "what's next" (in the
 * kitchen), "too heavy" (for her), "carry on" (without me): real Chrome left gaps of over half a second inside such lines, with no breath in them (Jan 1). Pure.
 */
import { normal } from '../talk.ts';

/** Words that nothing follows are taken once they have stood still this long, ms. Our own number. */
export const CLOSED_MS = 450;

/** What may still come after these is the same order, or its reason: "end the workout", "with a stretch". */
const ENDS = /^(?:undo(?: that| it)?|(?:end|finish) (?:the |my |this )?workout|say (?:that|it) again|(?:skip|drop) this (?:lift|exercise))(?: please)?$/;
/** @param text a line so far, as the browser wrote it */
export const nothingFollows = (text: string): boolean => ENDS.test(normal(text));
