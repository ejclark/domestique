/**
 * Sky: the Focus view drawn as a sky measured in the coached unit (sketch D3,
 * "sun over the band"; Eric picked it Dec 21 from 12 freeform sketches).
 * Your number is a sun: its height is your watts (or bpm) and its place left
 * to right is how far through the step you are. The target is a cyan band
 * across the sky, the next step waits as a dashed line at its real height,
 * and the scale stays put for the whole ride, so a glance reads "under,
 * in or over" without a word.
 *
 * Hierarchy from the power-only deprivation test (docs/deprivation-test.md):
 * time left and the instruction are loud and fixed in place; what comes next
 * leads in rests; intervals left, the other pillar and cadence are small.
 * Speed, W/kg and zone names are left out (no rider asked for them).
 *
 * Pure model and SVG (tested); renderSky only writes the DOM.
 */
import { bandOf, stepName } from './plan.js';
import { nextLine } from './instructions.js';
import { clock } from './zones.js';

const W = 400;
const H = 520;
const SKY_TOP = 196;
const SKY_BOTTOM = 470;
const UNIT = { power: 'W', hr: 'bpm' };

/**
 * The fixed vertical scale for a whole plan in the coached unit, so the sun
 * and bands don't jump between steps.
 * @param {{steps: object[]}} plan @param {'hr'|'power'} mode @param {number} anchor
 * @returns {[number, number]} bottom and top of the sky
 */
export function skyScale(plan, mode, anchor) {
  const bands = plan.steps.map((s) => bandOf(s, mode, anchor));
  const top = Math.max(...bands.map((b) => b[1])) * 1.12;
  const lows = bands.map((b) => b[0]).filter((v) => v > 0);
  const bottom = mode === 'power' || !lows.length ? 0 : Math.round(Math.min(...lows) * 0.85);
  return [bottom, Math.round(top)];
}

/**
 * Everything the sky shows this second, or null when it shouldn't draw
 * (no plan, plan done, or the coached sensor is lost: the old Focus and its
 * fallback line take over).
 * @param {{plan: object|null, live: object, mode: 'hr'|'power', anchors: {hr: number, power: number}, lost?: string[]}} s
 */
export function skyModel({ plan, live = {}, mode, anchors, lost = [] }) {
  if (!plan || plan.done || lost.includes(mode)) return null;
  const step = plan.current();
  if (!step) return null;
  const anchor = mode === 'hr' ? anchors.hr : anchors.power;
  const reps = plan.reps();
  const [lo, hi] = bandOf(step, mode, anchor);
  const scale = skyScale(plan, mode, anchor);
  const raw = mode === 'hr' ? live.hr : live.watts;
  const value = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null;
  const rest = step.kind === 'rest';
  // a rest has a ceiling, not a band (easier is fine), as the step card and voice say
  const band = rest ? [scale[0], hi] : [lo, hi];
  const state = value === null ? 'missing' : value < band[0] ? 'under' : value > band[1] ? 'over' : 'on';
  const unit = UNIT[mode];
  const leftMs = plan.left();
  const next = plan.next();
  const nextBand = next ? bandOf(next, mode, anchor) : null;
  const title = step.kind === 'work'
    ? `${stepName(step, reps)} · ${reps - step.rep} left after this`
    : rest ? `Rest · ${reps - step.rep} intervals to go` : stepName(step, reps);
  return {
    mode, unit, value, state, rest, kind: step.kind, title, scale,
    band, bandText: rest ? `under ${hi} ${unit}` : `${lo}–${hi} ${unit}`,
    leftMs, stepMs: step.ms, frac: step.ms ? Math.min(1, Math.max(0, 1 - leftMs / step.ms)) : 0,
    say: instruction(state, step.kind, mode, band, unit),
    gap: state === 'under' ? `${band[0] - value} ${unit} short` : state === 'over' ? `${value - band[1]} ${unit} over` : '',
    next: next ? { text: nextLine(next, reps, mode, anchor), band: nextBand, ceiling: next.kind === 'rest' } : null,
    other: mode === 'power'
      ? (Number.isFinite(live.hr) && live.hr > 0 ? `${Math.round(live.hr)} bpm` : '-- bpm')
      : (Number.isFinite(live.watts) ? `${Math.round(live.watts)} W` : '-- W'),
    rpm: Number.isFinite(live.rpm) ? `${Math.round(live.rpm)} rpm` : '-- rpm',
  };
}

/**
 * What to do, in the band-edge words the voice uses (coach.js correctionText:
 * "Push above 212 watts"), so screen and voice name the same number.
 */
export function instruction(state, kind, mode, band, unit) {
  if (state === 'missing') return 'No reading';
  if (state === 'under') return mode === 'hr' ? `Pick it up, above ${band[0]} ${unit}` : `Push above ${band[0]} ${unit}`;
  if (state === 'over') return mode === 'hr' ? `Ease off, under ${band[1]} ${unit}` : `Ease under ${band[1]} ${unit}`;
  return kind === 'rest' ? 'Easy: resting right' : kind === 'work' ? 'Hold it' : 'Steady';
}

export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');


/**
 * The fixed top rows every glance view shares: what step, time left (every
 * rider's first ask), what to do, and the gap or what's next.
 * @param {ReturnType<typeof skyModel>} m @returns {string[]}
 */
export function headerParts(m) {
  const parts = [];
  parts.push(`<text class="sky-title" x="16" y="26">${esc(m.title)}</text>`);
  // time left first (every rider's first ask), then what to do, each in a fixed place
  parts.push(`<text class="sky-left" x="12" y="98">${clock(m.leftMs)}</text>`);
  parts.push(`<text class="sky-left-k" x="${W - 12}" y="98" text-anchor="end">left of ${clock(m.stepMs)}</text>`);
  parts.push(`<text class="sky-say" data-state="${m.state}" x="16" y="142">${esc(m.say)}</text>`);
  const line2 = m.rest && m.next ? `Next: ${m.next.text}` : m.gap;
  if (line2) parts.push(`<text class="sky-sub${m.rest ? ' sky-next-t' : ''}" x="16" y="170">${esc(line2)}</text>`);
  return parts;
}

/** The sky as an SVG string (viewBox 400 x 520), colours from theme classes. */
export function skySvg(m) {
  const [b0, b1] = m.scale;
  const y = (v) => SKY_BOTTOM - ((Math.min(Math.max(v, b0), b1) - b0) / (b1 - b0)) * (SKY_BOTTOM - SKY_TOP);
  const bandTop = y(m.band[1]);
  const bandBot = y(m.band[0]);
  const sunY = m.value === null ? (bandTop + bandBot) / 2 : y(m.value);
  const sunX = 44 + m.frac * (W - 88);
  const parts = headerParts(m);
  // the target band, edges and words
  parts.push(`<rect class="sky-band" x="0" y="${bandTop.toFixed(1)}" width="${W}" height="${Math.max(2, bandBot - bandTop).toFixed(1)}"/>`);
  parts.push(`<line class="sky-edge" x1="0" x2="${W}" y1="${bandTop.toFixed(1)}" y2="${bandTop.toFixed(1)}"/>`);
  if (!m.rest) parts.push(`<line class="sky-edge" x1="0" x2="${W}" y1="${bandBot.toFixed(1)}" y2="${bandBot.toFixed(1)}"/>`);
  // the band's words sit just above its top edge, clear of the track and sun
  // (below the band instead when the sun's track would run through them)
  const labelY = Math.abs(sunY - (bandTop - 14)) < 22 ? bandBot + 22 : bandTop - 8;
  const left = sunX > W / 2; // and on the side away from the sun
  parts.push(`<text class="sky-band-t" x="${left ? 12 : W - 12}" y="${labelY.toFixed(1)}" text-anchor="${left ? 'start' : 'end'}">${esc(m.bandText)}</text>`);
  // the next step at its real height, dashed
  if (m.next?.band) {
    const ny = y(m.next.ceiling ? m.next.band[1] : m.next.band[0]);
    parts.push(`<line class="sky-next" x1="0" x2="${W}" y1="${ny.toFixed(1)}" y2="${ny.toFixed(1)}"/>`);
    if (!m.rest) parts.push(`<text class="sky-next-t" x="${W - 12}" y="${(ny + (ny > SKY_BOTTOM - 30 ? -8 : 18)).toFixed(1)}" text-anchor="end">Next: ${esc(m.next.text)}</text>`);
  }
  // progress track through the sun, with the step's end marked
  parts.push(`<line class="sky-track" x1="16" x2="${W - 16}" y1="${sunY.toFixed(1)}" y2="${sunY.toFixed(1)}"/>`);
  parts.push(`<line class="sky-end" x1="${W - 16}" x2="${W - 16}" y1="${(sunY - 8).toFixed(1)}" y2="${(sunY + 8).toFixed(1)}"/>`);
  parts.push(`<g class="sky-sun" data-state="${m.state}"><circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="40"/>`
    + `<text class="sky-v" x="${sunX.toFixed(1)}" y="${(sunY + 9).toFixed(1)}" text-anchor="middle">${m.value ?? '--'}</text>`
    + `<text class="sky-u" x="${sunX.toFixed(1)}" y="${(sunY + 26).toFixed(1)}" text-anchor="middle">${m.unit}</text></g>`);
  // the small pillars
  parts.push(`<text class="sky-other" data-m="${m.mode === 'power' ? 'hr' : 'power'}" x="16" y="${H - 14}">${esc(m.other)}</text>`);
  parts.push(`<text class="sky-rpm" x="${W - 12}" y="${H - 14}" text-anchor="end">${esc(m.rpm)}</text>`);
  return `<svg class="sky-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${m.say}. ${clock(m.leftMs)} left. Target ${m.bandText}.`)}">${parts.join('')}</svg>`;
}

/**
 * Draw the sky, or hand Focus back to the old panels when there's no model.
 * @param {object|null} m from skyModel
 */
export function renderSky(m) {
  document.body.dataset.sky = m ? 'on' : '';
  const el = document.getElementById('sky');
  if (!el) return;
  el.hidden = !m;
  // draw only the view that shows (the track view draws the same model: track-view.js)
  if (m && document.body.dataset.view === 'focus' && document.body.dataset.lens !== 'lap') el.innerHTML = skySvg(m);
}
