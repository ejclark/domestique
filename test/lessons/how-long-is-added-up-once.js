/**
 * Lesson, from two clocks for one workout (ADR 0150): the body map added 40 seconds a set and the rests, and came out minutes under what
 * the workout's own clock said. How long lifts take is asked of planSec or planMin (src/strength/pace.js).
 */
const SUM = /\+=\s*[^;\n]*\brestSec\b|\.reduce\([^;\n]*\brestSec\b/g;

/** Every place that adds up the rests of a workout by itself. @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  return [...code.matchAll(SUM)].map((m) => ({ line: code.slice(0, m.index).split('\n').length, what: m[0].slice(0, 80) }));
}

/** As it stood, and its likely cousin: the judge has to catch them. */
export const caught = [
  't += (s.side ? TIMING.SIDE_SEC : TIMING.SET_SEC) + s.restSec;',
  'const sec = steps.reduce((t, s) => t + 40 + s.restSec, 0);',
];

/** What replaced it, and a rest used for something else: the judge has to let them pass. */
export const fine = [
  'return { items, minutes: planMin(buildSteps({ items }, { superset, kit }), pace) };',
  'const restOf = (from, next) => from.restSec - getInRest(from, next, (s) => paceOf(s).getIn);',
  'steps.map((s, k) => (k > i && s.restSec > SHORT_REST ? { ...s, restSec: SHORT_REST } : s));',
];
