/**
 * Lesson, from two counts under one name (ADR 0150): on a Monday the week strip said nothing was done, and Today said what to fill in
 * "this week", read from the last seven days. "This week" starts on Monday and is the plan's; a count that goes back seven days from now says so.
 */
const ROLLING = String.raw`\$\{[^}]*\b(?:nudge|h\.week|rhrWeek|rhrBase)\b`;
const MIXED = new RegExp(`\\bthis week[^\`\\n]{0,40}${ROLLING}|${ROLLING}[^\`\\n]{0,40}\\bthis week`, 'gi');

/** Every line that calls a seven-day count "this week". @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  return [...code.matchAll(MIXED)].map((m) => ({ line: code.slice(0, m.index).split('\n').length, what: m[0] }));
}

/** As they stood: the judge has to catch them. */
export const caught = [
  "why.push({ icon: 'bell', text: `Next to fill in this week: ${map.nudge}` });",
  'text: `HRV this week ${h.week} ms, your normal is ${h.low} to ${h.high}`',
  "`HRV: this week's average ${h.week} ms, below your normal range`",
];

/** What replaced them, and the plan's own week: the judge has to let them pass. */
export const fine = [
  'text: `Least done in the last 7 days: ${map.nudge}`',
  'const count = `${counted} this week`;',
];
