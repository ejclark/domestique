/**
 * How each interval went, as one bar each at the top of a workout's summary
 * (round 12: 3 of 4 riders asked for bars in place of the paragraph; which
 * intervals missed sat in the second sentence, their watts folded in More).
 * Answers "Did I fade, and which ones missed?": a bar per interval at its
 * average watts, the target as a cyan band across them, lime inside it and
 * amber outside, with the verdict written under each, so colour never works
 * alone. A thin mark shows last time's watts when there was one.
 * The same verdicts as the headline under it (story.js stepVerdict).
 *
 * Pure: values in, SVG out. Classes are styled in reps.css.
 */
import { stepVerdict } from './story.js';

const W = 320;
const TOP = 26; // room for the watts over the tallest bar
const H = 92; // the tallest bar
/** Short enough for five bars on a phone (64 of 320 units each); the bar shows which side a near miss fell. */
const WORD = { ok: '\u2713 hit', low: 'near', high: 'near', under: 'short', over: 'over' };
/** The same verdicts for a screen reader, which can't see the bar's side. */
const SAID = { ok: 'on target', low: 'just under target', high: 'just over target', under: 'under target', over: 'over target' };
/** Past this many the words under the bars would run into each other on a phone. */
export const MAX_BARS = 6;
const f1 = (n) => String(Math.round(n * 10) / 10);

/**
 * @param {{watts: number, band: [number, number]}[]|null|undefined} reps finished intervals, in order
 * @param {number[]|null} [before] last time's watts for the same intervals (last-time.js), when they are the same count
 * @returns {string} '' for one interval, more than MAX_BARS, or none: a sentence says those better
 */
export function repBarsHtml(reps, before = null) {
  if (!reps || reps.length < 2 || reps.length > MAX_BARS) return '';
  const last = before?.length === reps.length ? before : null;
  const all = [...reps.flatMap((r) => [r.watts, ...r.band]), ...(last ?? [])];
  // bars start below the lowest value rather than at zero, so a fade is visible; no axis claims otherwise
  const lo = Math.min(...all) * 0.75;
  const hi = Math.max(...all);
  const y = (w) => TOP + H - ((w - lo) / (hi - lo)) * H;
  const slot = W / reps.length;
  const bw = Math.min(44, slot * 0.6);
  const [a, b] = reps[0].band;
  const same = reps.every((r) => r.band[0] === a && r.band[1] === b);
  const bandRect = (x, w, [l, h]) => `<rect class="rb-band" x="${f1(x)}" y="${f1(y(h))}" width="${f1(w)}" height="${f1(y(l) - y(h))}"/>`;
  const p = same ? [bandRect(0, W, reps[0].band)] : [];
  reps.forEach((r, i) => {
    const v = stepVerdict('work', r.watts, r.band);
    const cx = slot * i + slot / 2;
    const x = cx - bw / 2;
    if (!same) p.push(bandRect(slot * i, slot, r.band));
    p.push(`<rect class="rb-bar" data-ok="${v === 'ok'}" x="${f1(x)}" y="${f1(y(r.watts))}" width="${f1(bw)}" height="${f1(TOP + H - y(r.watts))}" rx="5"/>`);
    if (last) p.push(`<rect class="rb-last" x="${f1(x - 4)}" y="${f1(y(last[i]) - 1.5)}" width="${f1(bw + 8)}" height="3"/>`);
    p.push(`<text class="rb-w" x="${f1(cx)}" y="${f1(Math.min(y(r.watts), y(r.band[1]), last ? y(last[i]) : Infinity) - 7)}" text-anchor="middle">${Math.round(r.watts)}</text>`);
    p.push(`<text class="rb-v" data-ok="${v === 'ok'}" x="${f1(cx)}" y="${TOP + H + 18}" text-anchor="middle">${i + 1} ${WORD[v]}</text>`);
  });
  const said = reps.map((r, i) => `Interval ${i + 1}: ${Math.round(r.watts)} W, ${SAID[stepVerdict('work', r.watts, r.band)]}${last ? `, last time ${Math.round(last[i])} W` : ''}`).join('. ');
  const key = `Average watts per interval${same ? `; the band is your target, ${a}\u2013${b} W` : '; the bands are your targets'}${last ? '; the thin line is last time' : ''}.`;
  return `<div class="rb"><svg viewBox="0 0 ${W} ${TOP + H + 26}" role="img" aria-label="${said}.">${p.join('')}</svg><p class="rb-k">${key}</p></div>`;
}
