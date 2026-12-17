/**
 * Pivot points: moments mid-workout where the rider picks the path.
 *
 * Each rule looks at the plan, the live numbers and the reserve above FTP,
 * and may offer a choice with two answers. The first answer is the change;
 * the second keeps the plan, and is what happens if nobody taps.
 *
 * - strong finish: a work step is ending with plenty in reserve -> add a minute?
 * - running empty: reserve nearly gone mid-interval -> rest now?
 * - still recovering: rest is ending with heart rate still high -> rest longer?
 * - fresh in rest: pushing hard all through a rest -> start the next one now?
 *
 * Answer with your legs: tapping mid-effort is hard, so each offer also
 * carries legs, power rules for each answer. Holding the power picks the
 * harder path, easing off picks the easier one; once power has said so for
 * a few seconds (or, for some, when the step ends) the choice is made.
 * Without power, the offer waits for a tap or times out to the plan.
 *
 * Separately, hotInRest() says when a rest is being ridden too hard, so
 * the coach can say so sooner and plainer than a normal correction.
 */

import { targetOf } from './plan.js';

/**
 * A power rule for one answer: true when the watts say so; held for sec
 * seconds, or (atEnd) checked as the step ends.
 * @typedef {{test: (watts: number) => boolean, sec: number, atEnd?: boolean}} Leg
 * An answer, and which way it moves the rest of the ride (difficulty.js).
 * @typedef {{key: string, label: string, effort?: 'harder'|'easier'}} Choice
 * @typedef {{id: string, title: string, say: string,
 *   options: [Choice, Choice],
 *   legs: [Leg, Leg]}} Offer
 */

/**
 * @param {{plan: import('./plan.js').Plan, live: {hr: number|null, watts: number|null},
 *   anchors: {hr: number, power: number}, reservePct: number, hotMs: number, offered: Set<string>}} s
 *   offered holds the ids already offered in this step
 * @returns {Offer|null}
 */
export function pivotFor({ plan, live, anchors, reservePct, hotMs, offered }) {
  const step = plan.current();
  if (!step) return null;
  const left = plan.left();
  // timings shrink with the quick demo's pace, but never below what a spoken offer needs
  const scaled = (sec, floor) => Math.max(sec * 1000 * plan.pace, floor * 1000);
  const more = plan.pace === 1 ? '1 minute' : `${Math.round(plan.stretchMs(60) / 1000)} seconds`;
  const once = (offer) => (offered.has(offer.id) ? null : offer);
  const ftp = anchors.power;
  const work = [step, plan.next()].find((s) => s?.kind === 'work');
  const workLo = (work ? targetOf(work, 'power')[0] : 1.06) * ftp; // bottom of the interval in play
  const restHi = 0.55 * ftp;
  const hold = workLo * 0.92; // still on it

  if (step.kind === 'work') {
    if (reservePct < 20 && left > scaled(30, 10)) {
      return once({
        id: 'empty', title: 'Reserve almost empty',
        say: 'Your reserve is almost empty. Ease off to rest now, or keep pushing.',
        options: [{ key: 'end', label: 'Rest now', effort: 'easier' }, { key: 'keep', label: 'Push on', effort: 'harder' }],
        legs: [{ test: (w) => w < ftp, sec: 4 }, { test: (w) => w >= hold, sec: 10 }],
      });
    }
    const onIt = !Number.isFinite(live.watts) || live.watts >= workLo * 0.95; // not offered to a fading rider
    if (left <= scaled(25, 10) && reservePct >= 50 && onIt && plan.next()) {
      return once({
        id: 'strong', title: 'Feeling strong?',
        say: `Feeling strong. Hold the power to add ${more}, or ease off to rest on time.`,
        options: [{ key: 'extend', label: `+${more.replace(' seconds', ' s')}`, effort: 'harder' }, { key: 'keep', label: 'Rest on time' }],
        legs: [{ test: (w) => w >= hold, sec: 0, atEnd: true }, { test: (w) => w < workLo * 0.8, sec: 3 }],
      });
    }
  }

  if (step.kind === 'rest') {
    if (hotMs >= scaled(30, 6) && left > scaled(30, 12)) {
      return once({
        id: 'fresh', title: 'Fresh enough to go?',
        say: "You're riding this rest hard. Push on to start the next interval now, or ease off to keep resting.",
        options: [{ key: 'end', label: 'Start now', effort: 'harder' }, { key: 'keep', label: 'Keep resting' }],
        legs: [{ test: (w) => w >= hold, sec: 5 }, { test: (w) => w <= restHi, sec: 5 }],
      });
    }
    const hrHigh = live.hr && live.hr > targetOf(step, 'hr')[1] * anchors.hr;
    if (left <= scaled(20, 10) && hrHigh) {
      return once({
        id: 'recover', title: 'Heart rate still high',
        say: `Heart rate is still high. Stay easy to rest ${more} more, or push to go now.`,
        options: [{ key: 'extend', label: `Rest +${more.replace(' minute', ' min').replace(' seconds', ' s')}`, effort: 'easier' }, { key: 'end', label: 'Go now', effort: 'harder' }],
        legs: [{ test: (w) => w <= restHi * 1.1, sec: 0, atEnd: true }, { test: (w) => w >= hold, sec: 3 }],
      });
    }
  }
  return null;
}

/**
 * Is a rest being ridden too hard? Power over the rest range by 15%, or,
 * with no power, heart rate over it.
 * @param {import('./plan.js').Step|null} step
 * @param {{hr: number|null, watts: number|null}} live
 * @param {{hr: number, power: number}} anchors
 */
export function hotInRest(step, live, anchors) {
  if (!step || step.kind !== 'rest') return false;
  if (live.watts !== null && live.watts !== undefined) return live.watts > targetOf(step, 'power')[1] * anchors.power * 1.15;
  return Boolean(live.hr && live.hr > targetOf(step, 'hr')[1] * anchors.hr);
}

/**
 * Read an answer from the legs.
 * @param {Offer} offer
 * @param {number[]} held seconds each leg's rule has held so far (updated in place)
 * @param {number|null} watts
 * @param {boolean} stepEnding the step ends this second
 * @returns {0|1|null} the answer, or null while undecided
 */
export function legsAnswer(offer, held, watts, stepEnding) {
  if (watts === null || watts === undefined || !offer.legs) return null;
  for (const i of [0, 1]) {
    const leg = offer.legs[i];
    const ok = leg.test(watts);
    held[i] = ok ? held[i] + 1 : 0;
    if (leg.atEnd ? stepEnding && ok : ok && held[i] >= leg.sec) return i;
  }
  return null;
}
