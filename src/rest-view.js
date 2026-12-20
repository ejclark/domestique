/**
 * The rest view (charter in src/view-charters.js: "Am I recovered for the
 * next one?"). During a workout's rest, Focus answers the rest's own
 * questions in the space under the step card: how the interval just done
 * went, whether heart rate is coming down, and what comes next. Built from
 * what the workout already knows (the interval's average watts or peak
 * beats, the heart rate when it ended); the voice says the same verdict
 * (story.js stepVerdict), so screen and voice never disagree.
 *
 * Eric, Dec 19 10:40 PM: "Charters + rest view" (each view gets one rider
 * question; a rest is the moment no view served).
 */
import { stepVerdict } from './story.js';

const VERDICT = { ok: 'on target', low: 'just under target', under: 'under target', high: 'just over target', over: 'over target' };

/**
 * The rest card's lines, or null when there's no rest to show.
 * @param {{kind: string, mode: 'hr'|'power', rep: number, reps: number, watts?: number|null, band?: [number, number]|null,
 *   peak?: number|null, ceiling?: number|null, hrEnd?: number|null, hrNow?: number|null}} s
 *   rep/reps: the interval just ridden; band: its watts band; peak: its highest heart rate; ceiling: the rest's
 *   heart-rate ceiling (coached by beats); hrEnd: heart rate when the interval ended
 * @returns {{last: string, heart: string|null}|null}
 */
export function restCard({ kind, mode, rep, reps, watts = null, band = null, peak = null, ceiling = null, hrEnd = null, hrNow = null }) {
  if (kind !== 'rest' || !rep) return null;
  const name = `Interval ${rep} of ${reps}`;
  let last = `${name} done`;
  if (mode === 'power' && Number.isFinite(watts) && band) {
    const v = stepVerdict('work', watts, band);
    last = `${name}: ${Math.round(watts)} W average, ${VERDICT[v] ?? 'done'} (${band[0]}\u2013${band[1]} W)`;
  } else if (mode === 'hr' && Number.isFinite(peak) && peak > 0) {
    last = `${name}: heart rate peaked at ${Math.round(peak)} bpm`;
  }
  let heart = null;
  if (Number.isFinite(hrNow) && hrNow > 0) {
    const drop = Number.isFinite(hrEnd) && hrEnd > 0 ? Math.round(hrEnd - hrNow) : null;
    const trend = drop === null ? '' : drop >= 3 ? `, down ${drop} since it ended` : ', not coming down yet';
    const under = mode === 'hr' && Number.isFinite(ceiling) && hrNow <= ceiling ? ` \u00b7 under the rest's ${ceiling} bpm` : '';
    heart = `Heart rate ${Math.round(hrNow)} bpm${trend}${under}`;
  }
  return { last, heart };
}

/**
 * Show or hide the card. body[data-step] carries the step kind for the
 * view's styles (rest.css).
 * @param {ReturnType<typeof restCard>} card
 */
export function renderRest(card) {
  const doc = globalThis.document;
  const el = doc?.getElementById('rest-card');
  if (!el) return;
  doc.body.dataset.rest = card ? 'on' : 'off';
  el.hidden = !card;
  if (!card) return;
  const set = (id, text) => {
    const t = doc.getElementById(id);
    if (!t) return;
    t.hidden = !text;
    if (text && t.textContent !== text) t.textContent = text;
  };
  set('rest-last', card.last);
  set('rest-heart', card.heart);
}
