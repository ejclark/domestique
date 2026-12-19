/**
 * Wires "Your power curve" (power-curve.js): fills it from the kept rides,
 * offers a made-up sample while it's empty, and opens it from the summary's
 * "See your power curve" link.
 */
import { curveFromRides, chaseRecord, recentRecords, recentRecordSecs, powerCurveHtml } from './power-curve.js';

const DAY = 86400000;
const r = (sec, w, best = false, was = null) => ({ sec, w, best, was });

/** Made-up rides for the sample: a few weeks of riding with two recent records. @param {number} now */
export function sampleCurveRides(now) {
  return [
    { at: now - 60 * DAY, bests: [r(10, 520), r(30, 410), r(60, 330), r(180, 262), r(600, 214), r(1800, 192), r(3600, 178)] },
    { at: now - 25 * DAY, bests: [r(10, 505), r(30, 420, true, 410), r(60, 325), r(180, 270, true, 262), r(600, 209), r(1800, 187)] },
    { at: now - 3 * DAY, bests: [r(10, 430), r(30, 360), r(60, 290), r(180, 232), r(600, 196), r(1800, 176)] }, // a 45-minute ride, well under the bests, so its dashed line reads apart
  ];
}

/**
 * Draw the curve, or the empty note.
 * @param {{at: number, bests: object[]}[]} rides newest first or any order
 * @param {Record<number, number>} saved
 * @param {{now?: number, sample?: boolean, doc?: Document}} [o]
 */
export function renderCurve(rides, saved, { now = Date.now(), sample = false, doc = document } = {}) {
  const body = doc.getElementById('curve-body');
  const empty = doc.getElementById('curve-empty');
  if (!body || !empty) return;
  const curve = curveFromRides(rides, saved);
  const newest = [...rides].sort((a, b) => b.at - a.at)[0];
  const last = newest?.bests ?? [];
  const html = powerCurveHtml({ curve, last, lastAt: newest?.at ?? null, chase: chaseRecord(curve, rides, now), records: recentRecords(rides, now), recordSecs: recentRecordSecs(rides, now) });
  body.innerHTML = html && sample ? `${html}<p class="hint">Made-up rides, to show what this says. Nothing is saved.</p>` : html;
  empty.hidden = Boolean(html);
}

export function setupCurve(doc = document) {
  const box = doc.getElementById('curve');
  doc.getElementById('curve-sample')?.addEventListener('click', () => renderCurve(sampleCurveRides(Date.now()), {}, { sample: true, doc }));
  doc.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[href="#curve"]') : null;
    if (!a || !box) return;
    e.preventDefault();
    box.open = true;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
