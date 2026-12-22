/**
 * What the ride's few questions showed (quiz.js), for the rider: one or two plain lines on the finish screen. The raw
 * numbers are in the coach's report. One ride is a hint, so the lines say what happened and never what it proves. Pure.
 */

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const secs = (v) => `${(Math.round(Math.max(0, v) * 10) / 10).toFixed(1)} s`;

/** Heart rate at a time in a rest, from the readings around it. @param {[number, number][]} hr @param {number} at seconds */
const hrAt = (hr, at) => hr.filter(([t]) => Math.abs(t - at) <= 6).sort((a, b) => Math.abs(a[0] - at) - Math.abs(b[0] - at))[0]?.[1] ?? null;
/** The drop is compared over this long after the question, at the same time into the quiet rests. */
export const FALL_SEC = 45;

/**
 * How far heart rate came down after the question, and over the same seconds of the rests with none.
 * @param {object[]} rests @returns {{asked: number, quiet: number}|null} beats, or null without one of each
 */
export function restFall(rests) {
  const fall = (r, at) => {
    const [a, b] = [hrAt(r.hr, at), hrAt(r.hr, at + FALL_SEC)];
    return a === null || b === null ? null : a - b;
  };
  const asked = rests.filter((r) => r.askedAtSec);
  const quiet = rests.filter((r) => r.quiet && !r.askedAtSec);
  const from = mean(asked.map((r) => r.askedAtSec));
  const [a, q] = [asked.map((r) => fall(r, r.askedAtSec)), from === null ? [] : quiet.map((r) => fall(r, from))].map((l) => mean(l.filter((v) => v !== null)));
  return a === null || q === null ? null : { asked: Math.round(a), quiet: Math.round(q) };
}

/**
 * @param {{results: object[], rests: object[]}} o @returns {string[]} none when nothing was asked
 */
export function quizLines({ results, rests }) {
  const real = results.filter((r) => r.id !== 'place' && r.result !== 'cut');
  if (!real.length) return [];
  const got = real.filter((r) => r.result === 'answered');
  const taps = got.filter((r) => r.by === 'tap').length;
  const lines = [`You answered ${got.length} of ${real.length} question${real.length === 1 ? '' : 's'}${taps ? `, ${taps} by tap` : ''}.`];
  const first = (parts) => mean(got.filter((r) => r.by === 'voice' && parts.includes(r.part) && r.id !== 'open' && r.firstSec !== null).map((r) => r.firstSec));
  const [fresh, work] = [first(['fresh']), first(['work', 'steady'])];
  if (fresh !== null && work !== null) lines[0] += ` Your first word took ${secs(fresh)} fresh and ${secs(work)} mid-effort.`;
  const f = restFall(rests);
  if (f && Math.min(f.asked, f.quiet) >= 0 && Math.max(f.asked, f.quiet) >= 3) lines.push(`In 45 seconds of rest your heart rate fell ${f.asked} beats after a question, ${f.quiet} without one.`);
  return lines;
}
