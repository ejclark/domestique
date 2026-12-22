/**
 * One microphone, two voices (ADR 0036). On a computer the coach comes out of the speakers and straight back into the
 * microphone, and Chrome writes it and the rider down as one line until somebody pauses. Judged whole, such a line is mostly
 * the coach, so the coach talked on and the rider's words were thrown away with its own. Here each word is given to whoever
 * said it: the coach's words are known, in order, so what doesn't follow them is the rider. Pure: words in, words out.
 */

/** Where each word of `heard` stands in the coach's, in its order (longest common subsequence); -1: not the coach's. @param {string[]} heard @param {string[]} coach @returns {number[]} */
export function follows(heard, coach) {
  const n = coach.length;
  const best = Array.from({ length: heard.length + 1 }, () => new Uint16Array(n + 1));
  for (let i = heard.length - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) best[i][j] = heard[i] === coach[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  }
  const at = heard.map(() => -1);
  for (let i = 0, j = 0; i < heard.length && j < n;) {
    if (heard[i] === coach[j]) {
      at[i] = j;
      i += 1;
      j += 1;
    } else if (best[i + 1][j] >= best[i][j + 1]) i += 1;
    else j += 1;
  }
  return at;
}

/** A change of voice costs this much, so a garbled word stays with the coach and a shared "the" stays with the rider. */
const TURN = 1.5;
/** A word the coach is saying too counts this much against it being the rider's. */
const SHARED = 0.25;

/** Whose is each word? The likeliest split, given that voices change seldom. @param {boolean[]} mark it is one of the coach's @returns {boolean[]} true: the rider's */
export function riders(mark) {
  let coach = 0;
  let rider = 0;
  const back = mark.map((own) => {
    const [fromC, fromR] = [rider - TURN > coach, coach - TURN > rider]; // was it the other voice just before?
    const c = (fromC ? rider - TURN : coach) + (own ? 1 : -1);
    const r = (fromR ? coach - TURN : rider) + (own ? -SHARED : 1);
    [coach, rider] = [c, r];
    return [fromC, fromR];
  });
  let mine = rider >= coach;
  const out = [];
  for (let i = mark.length - 1; i >= 0; i--) {
    out[i] = mine;
    if (back[i][mine ? 1 : 0]) mine = !mine;
  }
  return out;
}

/** Fewer of the rider's words in a row than this, with the coach on both sides, are the coach's garbled; as few of the coach's are chance. */
const RUN = 3;
/** The coach comes first in a line, because it stops for the rider. Later on, fewer of its words than this are the rider's, said back to it. */
const LATER_RUN = 5;
/** This many of the coach's words in a row: it was still speaking alone. */
const WOVEN = 3;

/**
 * The rider's words in a line that has the coach in it too.
 * @param {string[]} heard @param {string[]} coach what it has been saying, plain words both
 * @returns {{keep: boolean[], mixed: boolean}} keep: the rider's; mixed: the coach is really in there, three words of it or more
 */
export function split(heard, coach) {
  const at = follows(heard, coach);
  const mark = at.map((j) => j >= 0);
  const keep = riders(mark);
  for (let i = 0; i < keep.length;) {
    let end = i;
    while (end < keep.length && keep[end] === keep[i]) end += 1;
    const its = mark.slice(i, end).filter(Boolean).length;
    if (keep[i] ? end - i < RUN && end < keep.length : its < (i ? LATER_RUN : RUN)) keep.fill(!keep[i], i, end);
    i = end;
  }
  const mixed = keep.includes(false);
  // both at once, before the coach has stopped: woven word by word, so there each word goes by itself
  for (let i = 1; mixed && i < keep.length; i++) {
    if (!keep[i] || keep[i - 1]) continue;
    for (let k = i - 1, its = 0; k >= 0 && its < WOVEN; k--) {
      its = mark[k] ? its + 1 : 0;
      keep[k] = !mark[k];
    }
    let next = at.slice(0, i).findLast((x) => x >= 0) + 1;
    for (let k = i, since = 0; k < keep.length && keep[k] && since < RUN; k++) {
      since = at[k] === next ? 0 : since + 1;
      if (at[k] === next) [keep[k], next] = [false, next + 1];
    }
  }
  return { keep, mixed };
}

/**
 * Is somebody else talking right now? The last three words aren't the coach's, or half of the last ten aren't, when both speak
 * at once. A microphone that gets one of its words in ten wrong does this in about one long line of forty (simulated).
 * @param {string[]} heard @param {string[]} coach
 */
export function joinedIn(heard, coach) {
  const theirs = follows(heard, coach).map((j) => j < 0);
  return theirs.length >= RUN && (theirs.slice(-RUN).every(Boolean) || theirs.slice(-10).filter(Boolean).length >= 5);
}
