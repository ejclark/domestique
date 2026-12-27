/**
 * The landing: the first seconds of a rest, while the weights go down and the breath comes back. The coach says nothing then but what
 * to do with what is in the hands and how long there is; everything else waits, in the same order, and is dropped where the rest has no room left for it.
 * Never held back: safety, what hurts, "stop", and any answer to them (buddy.js reply). The two numbers are our own, not a study's: a real workout decides.
 */
export const LAND_SEC = { work: 20, warmup: 10 };

/** @param {{kind: string}|null} step the set just done @returns {number} ms */
export const landMs = (step) => (LAND_SEC[step?.kind] ?? 0) * 1000;
