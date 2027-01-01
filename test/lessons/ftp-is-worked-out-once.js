/**
 * Lesson, from two sums for one number (ADR 0150): the ride file's page took 95% of the best 20 minutes and never looked at the hour,
 * so the same ride gave 185 W there and 195 W after the ride. What rides say about FTP is ftpFrom (src/baseline.js), and nothing else.
 */
const SUM = /\b[a-z]\w*(?:20|[tT]wenty)\b[^;\n]{0,30}\*\s*0?\.95\b|\b0?\.95\s*\*\s*[a-z]\w*(?:20|[tT]wenty)\b|\btwenty\b[^;\n]{0,30}\*\s*0?\.95\b/g;

/** Every 95% taken of a best 20 minutes outside its one home, which says so on the line: "the one place". @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  const lines = code.split('\n');
  return [...code.matchAll(SUM)].map((m) => ({ line: code.slice(0, m.index).split('\n').length, what: m[0] })).filter((x) => !/the one place/.test(lines[x.line - 1]));
}

/** As the two stood: the judge has to catch them. */
export const caught = [
  'const ftp = best20 === null ? null : Math.round(best20 * 0.95);',
  'const fromTwenty = twenty ? Math.round(twenty.w * 0.95) : 0;',
  'const guess = 0.95 * bestTwenty;',
];

/** What replaced them, and other shares of 95%: the judge has to let them pass. */
export const fine = [
  'const ftp = ftpFrom({ twenty: best20, hour: best60 });',
  'export const ALL_OUT_FLOOR = POWER_ZONES[3].lo * 0.95;',
  "work: { power: [1.06, 1.2], hr: [0.85, 0.95], name: 'Interval' },",
];
