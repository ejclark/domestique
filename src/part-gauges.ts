/**
 * Gauges: one metric, its target band and its state. Every gauge comes from
 * one spec through makeGauge, so a new metric is a spec, not new drawing code.
 * The bar is what a screen shows; the half dial, ring and plain number are
 * there for a phone that saved one as its pick (src/part-picks.ts).
 *
 * Each spec names the data keys it reads (src/ready-parts.ts and src/strength/set-check.ts fill them) and
 * how to get its value, band and scale from them. Words always ride with the
 * marks: a state word (atom.state) and, where there is a band, the band in
 * words. Colour jobs (theme.css): lime on target, amber outside the band,
 * cyan for the band itself.
 */
import { stateOf, stateWords, gapOf } from './parts.ts';
import { esc, fmt, NUMBER, STATE } from './part-atoms.ts';
import { clockDuration } from './format.ts';

/**
 * Where a value sits on a scale, 0 to 1, clamped.
 * */
const at = (v: number, [lo, hi]: [number, number]) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));

/** A scale around a normal range, widened by a share of its middle on each side. */
function spread(band, share) {
  if (!band) return [0, 100];
  const mid = (band[0] + band[1]) / 2;
  return [Math.max(0, Math.round(band[0] - mid * share)), Math.round(band[1] + mid * share)];
}

/** A metric with an average but no range (resting heart rate): its usual, or null. */
const usualOf = (spec, d) => (spec.usual && Number.isFinite(spec.usual(d)) ? spec.usual(d) : null);

/** The state and words for a gauge from its view. */
function judge(spec, d) {
  if (spec.say) return spec.say(d);
  const v = spec.value(d);
  const band = spec.band(d);
  const state = stateOf(v, band);
  const u = state === 'none' ? usualOf(spec, d) : null;
  if (u != null) { // an average but no range: say where it sits, claim no good or bad (state stays 'none')
    const gap = Math.round(v - u);
    return { state, words: gap === 0 ? 'same as your usual' : `${Math.abs(gap)} ${spec.unit} ${gap > 0 ? 'above' : 'below'} your usual` };
  }
  return { state, words: stateWords(v, band, { unit: spec.unit, ...spec.words }) };
}

/** The range in words, or "usual 54 bpm" when there is only an average. */
function bandWords(spec, band, d) {
  if (!band) {
    const u = d ? usualOf(spec, d) : null;
    return u == null ? '' : `<span class="pt-target">usual ${fmt(u)} ${esc(spec.unit)}</span>`;
  }
  const range = band[0] === 0 ? `up to ${fmt(band[1])}` : `${fmt(band[0])}–${fmt(band[1])}`;
  const what = spec.bandName ?? (spec.line === 'recovery' ? 'your normal' : 'range');
  return `<span class="pt-target">${what} ${range} ${esc(spec.unit)}</span>`;
}

/** The name row: the gauge's name and its state word. */
const head = (spec, j, ctx) => `<span class="pt-head"><span class="pt-name">${esc(spec.title)}</span>${ctx.atom(STATE, j)}</span>`;
const number = (spec, v, ctx, size) => ctx.atom(NUMBER, { value: v, unit: spec.unit, m: spec.m, size, text: Number.isFinite(v) && spec.show ? spec.show(v) : undefined });
const wrap = (spec, variant, j, size, body) => `<div class="pt-gauge pt-${variant} pt-${size}" data-part="${spec.id}" data-line="${spec.line}" data-state="${j.state}" data-m="${spec.m}">${body}</div>`;

/** Horizontal track; the band as a cyan span; a marker at the value. */
function bar(spec) {
  return (d, ctx, { size = 'big' }: { size?: string } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = spec.scale(d);
    const j = judge(spec, d);
    const px = (n: number) => Number((at(n, scale) * 296 + 2).toFixed(1)), x = (n: number) => px(n).toFixed(1);
    const bandRect = band ? `<rect class="pt-band" x="${x(band[0])}" y="6" width="${(px(band[1]) - px(band[0])).toFixed(1)}" height="16" rx="3"/>` : '';
    const mark = Number.isFinite(v) ? `<rect class="pt-marker" x="${(px(v) - 3).toFixed(1)}" y="1" width="6" height="26" rx="3"/>` : '';
    const u = band ? null : usualOf(spec, d);
    const usualTick = u != null ? `<rect class="pt-usual" x="${(px(u) - 1.5).toFixed(1)}" y="4" width="3" height="20" rx="1.5"/>` : '';
    const fill = !band && u == null && Number.isFinite(v) ? `<rect class="pt-fill" x="2" y="10" width="${(px(v) - 2).toFixed(1)}" height="8" rx="4"/>` : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 300 28" aria-hidden="true"><rect class="pt-track" x="2" y="10" width="296" height="8" rx="4"/>${bandRect}${usualTick}${fill}${mark}</svg>`;
    return wrap(spec, 'bar', j, size, `${head(spec, j, ctx)}<span class="pt-row">${number(spec, v, ctx, size)}</span>${svg}${bandWords(spec, band, d)}`);
  };
}

/** Half circle: the band as a thick cyan arc, a dot at the value, the number inside. */
function arc(spec) {
  const pt = (f, r) => {
    const a = Math.PI * (1 - f);
    return [(100 + r * Math.cos(a)).toFixed(1), (100 - r * Math.sin(a)).toFixed(1)];
  };
  const path = (f0, f1, r) => {
    const [x0, y0] = pt(f0, r);
    const [x1, y1] = pt(f1, r);
    return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  return (d, ctx, { size = 'big' }: { size?: string } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = spec.scale(d);
    const j = judge(spec, d);
    const bandArc = band ? `<path class="pt-band-arc" d="${path(at(band[0], scale), at(band[1], scale), 80)}"/>` : '';
    const fillArc = !band && Number.isFinite(v) && at(v, scale) > 0 ? `<path class="pt-fill-arc" d="${path(0, at(v, scale), 80)}"/>` : '';
    const dot = Number.isFinite(v) ? (([cx, cy]) => `<circle class="pt-marker" cx="${cx}" cy="${cy}" r="9"/>`)(pt(at(v, scale), 80)) : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 200 108" aria-hidden="true"><path class="pt-track-arc" d="${path(0, 1, 80)}"/>${bandArc}${fillArc}${dot}</svg>`;
    return wrap(spec, 'arc', j, size, `${head(spec, j, ctx)}<span class="pt-dial">${svg}<span class="pt-in">${number(spec, v, ctx, size)}</span></span><span class="pt-row">${bandWords(spec, band, d)}</span>`);
  };
}

/**
 * Full ring, like an activity ring: the band as a thin cyan arc on the
 * outside, a fill from the scale's start to the value in the state colour,
 * the number in the middle. Reads at a glance for progress to a goal.
 */
function ring(spec) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const arcAt = (f0, f1, r) => {
    const a0 = -Math.PI / 2 + f0 * 2 * Math.PI;
    const a1 = -Math.PI / 2 + f1 * 2 * Math.PI;
    const p = (a) => `${(70 + r * Math.cos(a)).toFixed(1)} ${(70 + r * Math.sin(a)).toFixed(1)}`;
    return `M${p(a0)}A${r} ${r} 0 ${f1 - f0 > 0.5 ? 1 : 0} 1 ${p(a1)}`;
  };
  return (d, ctx, { size = 'big' }: { size?: string } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = spec.scale(d);
    const j = judge(spec, d);
    const f = Number.isFinite(v) ? at(v, scale) : 0;
    const bandArc = band ? `<path class="pt-band-ring" d="${arcAt(at(band[0], scale), Math.max(at(band[0], scale) + 0.005, at(band[1], scale)), R + 11)}"/>` : '';
    const fill = f > 0 ? `<circle class="pt-ring-fill" cx="70" cy="70" r="${R}" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 70 70)"/>` : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 140 140" aria-hidden="true"><circle class="pt-ring-track" cx="70" cy="70" r="${R}"/>${bandArc}${fill}</svg>`;
    return wrap(spec, 'ring', j, size, `${head(spec, j, ctx)}<span class="pt-dial pt-ringbox">${svg}<span class="pt-in pt-mid">${number(spec, v, ctx, size)}</span></span>${bandWords(spec, band, d)}`);
  };
}

/** No graphic: the number, the state word and the band in words. */
function plain(spec) {
  return (d, ctx, { size = 'big' }: { size?: string } = {}) => {
    const v = spec.value(d);
    const j = judge(spec, d);
    return wrap(spec, 'number', j, size, `${head(spec, j, ctx)}<span class="pt-row">${number(spec, v, ctx, size)}</span>${bandWords(spec, spec.band(d), d)}`);
  };
}

/** A gauge from its spec. */
const makeGauge = (spec: Loose) => ({
  id: spec.id, level: 'molecule', title: spec.title, question: spec.question, line: spec.line, reads: spec.reads, default: 'bar',
  variants: { bar: { render: bar(spec) }, arc: { render: arc(spec) }, ring: { render: ring(spec) }, number: { render: plain(spec) } },
});

/*
 * The gauges. value/band/scale: functions of the part's data view. say:
 * optional override of the state and its words, for a gauge whose words
 * aren't a gap in its unit. Each by its own name: a screen imports the ones it draws,
 * and the mark before each says that making one does nothing else, so the bundler leaves out the rest.
 */
export const HRV = /* #__PURE__ */ makeGauge({
  id: 'gauge.hrv', title: 'HRV, 7-day average', question: 'Is my body absorbing the training?', m: 'plain', unit: 'ms', line: 'recovery',
  reads: ['recovery.hrv', 'recovery.hrvNormal'],
  value: (d) => d.recovery.hrv, band: (d) => d.recovery.hrvNormal, scale: (d) => spread(d.recovery.hrvNormal, 0.5),
  words: { under: 'below your normal', over: 'above your normal', on: 'in your normal range' },
});

export const RESTING_HR = /* #__PURE__ */ makeGauge({
  // Blind round 3: the heart colour read as an alarm on a morning number, and riders asked whether it was today's or a week's
  id: 'gauge.resting-hr', title: 'Resting heart rate, 7-day average', question: 'Is my resting heart rate normal this week?', m: 'plain', unit: 'bpm', line: 'recovery',
  reads: ['recovery.restingHr', 'recovery.restingUsual'],
  value: (d) => d.recovery.restingHr, band: () => null /* readiness.ts keeps a mean, not a band */, usual: (d) => d.recovery.restingUsual,
  scale: (d) => (Number.isFinite(d.recovery.restingUsual) ? [d.recovery.restingUsual - 15, d.recovery.restingUsual + 15] : [30, 90]),
});

export const SLEEP = /* #__PURE__ */ makeGauge({
  id: 'gauge.sleep', title: 'Sleep last night', question: 'Did I sleep enough?', m: 'plain', unit: 'h', line: 'recovery',
  reads: ['recovery.sleep', 'recovery.sleepNeed'],
  value: (d) => d.recovery.sleep, band: (d) => d.recovery.sleepNeed, scale: () => [0, 11],
  words: { under: 'short of your aim', over: 'more than your aim', on: 'in your range' }, bandName: 'aim',
  // Blind round 3: "7.4 h" beside the summary's "7 h 25 min" read as two numbers; hours and minutes in both
  show: clockDuration,
  say: (d) => {
    const v = d.recovery.sleep;
    const band = d.recovery.sleepNeed;
    const state = stateOf(v, band);
    if (state === 'missing' || state === 'none' || state === 'on') return { state, words: stateWords(v, band, { on: 'in your range' }) };
    const min = Math.round(gapOf(v, band) * 60);
    const gap = min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
    return { state, words: `${gap} ${state === 'under' ? 'short of your aim' : 'more than your aim'}` };
  },
});

export const REPS = /* #__PURE__ */ makeGauge({
  id: 'gauge.reps', title: 'Reps this set', question: 'Did this set land in the rep range?', m: 'plain', unit: 'reps', line: 'strength',
  reads: ['strength.reps', 'strength.repTarget'],
  value: (d) => d.strength.reps, band: (d) => d.strength.repTarget, scale: (d) => [0, (d.strength.repTarget?.[1] ?? 12) + 4],
  words: { under: 'short of the range', over: 'past the range: add weight next set', on: 'in the range', missing: 'set not logged' },
});
