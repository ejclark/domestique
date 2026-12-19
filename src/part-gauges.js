/**
 * Gauges: one metric, its target band and its state, in competing variants
 * (bar, arc, number, zone ladder). Every gauge comes from one spec through
 * makeGauge, so a new metric (a lift's reps, protein today) is a spec, not
 * new drawing code, and a fix to a variant lands on every metric at once.
 *
 * Each spec names the data keys it reads (src/parts.js DATA) and how to get
 * its value, band and scale from them. Words always ride with the marks:
 * a state word (atom.state) and, where there is a band, the band in words.
 * Colour jobs (theme.css): metric colour on the number, lime on target,
 * amber outside the band, cyan for the band itself (the plan).
 */
import { stateOf, stateWords, gapOf, round } from './parts.js';
import { esc, fmt } from './part-atoms.js';
import { clockDuration } from './format.js';
import { POWER_ZONES, HR_ZONES, zoneIndex } from './zones.js';
import { coachedWords } from './state-words.js';

/** Mock states every gauge is shown in (src/part-mock.js). */
export const GAUGE_STATES = ['on', 'under', 'over', 'missing'];

/**
 * Where a value sits on a scale, 0 to 1, clamped.
 * @param {number} v @param {[number, number]} scale
 */
export const at = (v, [lo, hi]) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));

/**
 * The gauge specs.
 * value/band/scale: functions of the piece's data view. say: optional
 * override of the state and its words, for gauges whose state isn't a band.
 */
export const SPECS = [
  {
    id: 'gauge.power', fidelity: 'standard', title: 'Power now', question: 'Am I making the power the coach asks for?', m: 'power', unit: 'W', focus: true,
    reads: ['live.power', 'live.powerTrend', 'target.power', 'rider.ftp'],
    value: (d) => d.live.power, band: (d) => d.target.power, scale: (d) => [0, Math.round(d.rider.ftp * 1.5)],
    trend: (d) => ({ delta: d.live.powerTrend, unit: 'W', over: '10 s' }),
    coach: true, lost: { what: 'power', fix: 'Check the power meter is awake and paired.' },
    zones: { table: POWER_ZONES, anchor: (d) => d.rider.ftp },
  },
  {
    id: 'gauge.hr', fidelity: 'standard', title: 'Heart rate now', question: 'Is my heart rate where the coach wants it?', m: 'hr', unit: 'bpm', focus: true,
    reads: ['live.hr', 'live.hrTrend', 'target.hr', 'rider.maxHr'],
    value: (d) => d.live.hr, band: (d) => d.target.hr, scale: (d) => [Math.round(d.rider.maxHr * 0.5), d.rider.maxHr],
    trend: (d) => ({ delta: d.live.hrTrend, unit: 'bpm', over: '30 s' }),
    coach: true, lost: { what: 'heart rate', fix: 'Check the heart-rate strap is on and paired.' },
    zones: { table: HR_ZONES, anchor: (d) => d.rider.maxHr },
  },
  {
    id: 'gauge.cadence', fidelity: 'standard', title: 'Cadence now', question: 'Am I pedalling at the speed the step asks for?', m: 'cadence', unit: 'rpm', focus: true,
    reads: ['live.cadence', 'target.cadence'],
    value: (d) => d.live.cadence, band: (d) => d.target.cadence, scale: () => [40, 130],
    act: { under: 'spin faster', over: 'spin slower' }, lost: { what: 'cadence', fix: 'Check the cadence sensor is paired.' },
  },
  {
    id: 'gauge.hrv', title: 'HRV, 7-day average', question: 'Is my body absorbing the training?', m: 'plain', unit: 'ms', line: 'recovery',
    reads: ['recovery.hrv', 'recovery.hrvNormal'],
    value: (d) => d.recovery.hrv, band: (d) => d.recovery.hrvNormal, scale: (d) => spread(d.recovery.hrvNormal, 0.5),
    words: { under: 'below your normal', over: 'above your normal', on: 'in your normal range' },
  },
  {
    // Blind round 3: the heart colour read as an alarm on a morning number, and riders asked whether it was today's or a week's
    id: 'gauge.resting-hr', title: 'Resting heart rate, 7-day average', question: 'Is my resting heart rate normal this week?', m: 'plain', unit: 'bpm', line: 'recovery',
    reads: ['recovery.restingHr', 'recovery.restingNormal', 'recovery.restingUsual'],
    value: (d) => d.recovery.restingHr, band: (d) => d.recovery.restingNormal, usual: (d) => d.recovery.restingUsual,
    scale: (d) => (d.recovery.restingNormal ? spread(d.recovery.restingNormal, 0.4) : Number.isFinite(d.recovery.restingUsual) ? [d.recovery.restingUsual - 15, d.recovery.restingUsual + 15] : [30, 90]),
    words: { under: 'below your normal', over: 'above your normal', on: 'in your normal range' },
  },
  {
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
  },
  {
    id: 'gauge.reps', title: 'Reps this set', question: 'Did this set land in the rep range?', m: 'plain', unit: 'reps', line: 'strength',
    reads: ['strength.reps', 'strength.repTarget'],
    value: (d) => d.strength.reps, band: (d) => d.strength.repTarget, scale: (d) => [0, (d.strength.repTarget?.[1] ?? 12) + 4],
    words: { under: 'short of the range', over: 'past the range: add weight next set', on: 'in the range', missing: 'set not logged' },
  },
  {
    id: 'gauge.rest', title: 'Rest', question: 'Can I start the next set?', m: 'plain', unit: 's', line: 'strength',
    reads: ['strength.restLeft', 'strength.restTarget'],
    value: (d) => d.strength.restLeft, band: () => null, scale: (d) => [0, d.strength.restTarget ?? 90],
    say: (d) => {
      const left = d.strength.restLeft;
      if (!Number.isFinite(left)) return { state: 'missing', words: 'not resting' };
      return left > 0 ? { state: 'plan', words: `${fmt(left)} s more` } : { state: 'on', words: 'go: next set' };
    },
  },
  {
    id: 'gauge.protein', title: 'Protein today', question: 'Am I eating enough protein to build muscle?', m: 'plain', unit: 'g', line: 'fuel',
    reads: ['fuel.protein', 'fuel.proteinTarget'],
    value: (d) => d.fuel.protein, band: (d) => d.fuel.proteinTarget, scale: (d) => [0, Math.round((d.fuel.proteinTarget?.[1] ?? 160) * 1.25)],
    words: { under: 'to go', over: 'over the range', on: 'in the range', missing: 'nothing logged yet' },
  },
  {
    id: 'gauge.kcal', title: 'Energy today', question: 'Am I eating for the goal (build or lean out)?', m: 'plain', unit: 'kcal', line: 'fuel',
    reads: ['fuel.kcal', 'fuel.kcalTarget'],
    value: (d) => d.fuel.kcal, band: (d) => d.fuel.kcalTarget, scale: (d) => [0, Math.round((d.fuel.kcalTarget?.[1] ?? 2800) * 1.25)],
    words: { under: 'to go', over: 'over the range', on: 'in the range', missing: 'nothing logged yet' },
  },
  {
    id: 'gauge.push-to-live', title: 'Push to live', question: 'How fast does a change reach the phone?', m: 'plain', unit: 's', line: 'team',
    reads: ['ship.pushToLive', 'ship.target'],
    value: (d) => d.ship.pushToLive, band: (d) => (Number.isFinite(d.ship.target) ? [0, d.ship.target] : null), scale: (d) => [0, (d.ship.target ?? 40) * 3],
    words: { over: 'slower than target', on: 'within target', missing: 'no timed pushes' },
  },
];

/** A scale around a normal range, widened by a share of its middle on each side. */
function spread(band, share) {
  if (!band) return [0, 100];
  const mid = (band[0] + band[1]) / 2;
  return [Math.max(0, Math.round(band[0] - mid * share)), Math.round(band[1] + mid * share)];
}

/**
 * The scale a bar or dial draws on. Live ride gauges (focus) zoom to the
 * band plus a margin (a quarter of its middle, at least its width) so the
 * band is wide enough to see with the marker on it; the absolute scale
 * still caps it. Without a band, the absolute scale.
 * @param {object} spec @param {object} d @param {[number, number]|null} band
 */
export function scaleFor(spec, d, band) {
  const abs = spec.scale(d);
  if (!spec.focus || !band) return abs;
  const m = Math.max(band[1] - band[0], ((band[0] + band[1]) / 2) * 0.25);
  return [Math.max(abs[0], Math.round(band[0] - m)), Math.min(abs[1], Math.round(band[1] + m))];
}

/** A metric with an average but no range (resting heart rate): its usual, or null. */
const usualOf = (spec, d) => (spec.usual && Number.isFinite(spec.usual(d)) ? spec.usual(d) : null);

/**
 * The state and words for a gauge from its view. Live sensors that stop
 * reporting are 'lost' (red, the brand's sensor-lost colour) and say so by
 * name; live gauges add the action to the gap ("17 W under: push"), since
 * amber alone doesn't say which way (blind round 1, Dec 19).
 */
export function judge(spec, d) {
  if (spec.say) return spec.say(d);
  const v = spec.value(d);
  const band = spec.band(d);
  const state = stateOf(v, band);
  if (state === 'missing' && spec.lost) return { state: 'lost', words: `no ${spec.lost.what} reading` };
  const u = state === 'none' ? usualOf(spec, d) : null;
  if (u != null) { // an average but no range: say where it sits, claim no good or bad (state stays 'none')
    const gap = Math.round(v - u);
    return { state, words: gap === 0 ? 'same as your usual' : `${Math.abs(gap)} ${spec.unit} ${gap > 0 ? 'above' : 'below'} your usual` };
  }
  if (spec.coach && ['on', 'under', 'over'].includes(state)) { // live power and heart rate say what the zone rows say (state-words.js)
    const cw = coachedWords({ dir: { on: 'ok', under: 'up', over: 'down' }[state], gap: round(gapOf(v, band)), unit: spec.unit });
    return { state, words: cw.say, cue: cw.pill };
  }
  const words = stateWords(v, band, { unit: spec.unit, ...spec.words });
  return { state, words: spec.act?.[state] ? `${words}: ${spec.act[state]}` : words };
}

/** The next step when a live sensor is lost. */
const fix = (spec, j) => (j.state === 'lost' ? `<span class="pt-fix">${esc(spec.lost.fix)}</span>` : j.cue ? `<span class="pt-cue" data-state="${j.state}">${esc(j.cue)}</span>` : '');

/** "target 180–200 W", the normal range in words, or "usual 54 bpm" when there is only an average. */
function bandWords(spec, band, d) {
  if (!band) {
    const u = d ? usualOf(spec, d) : null;
    return u == null ? '' : `<span class="pt-target">usual ${fmt(u)} ${esc(spec.unit)}</span>`;
  }
  const range = band[0] === 0 ? `up to ${fmt(band[1])}` : `${fmt(band[0])}–${fmt(band[1])}`;
  const what = spec.bandName ?? (spec.line === 'recovery' ? 'your normal' : spec.line === 'fuel' ? 'aim' : spec.line === 'strength' ? 'range' : 'target');
  return `<span class="pt-target">${what} ${range} ${esc(spec.unit)}</span>`;
}

/** The name row: the gauge's name and its state word. */
const head = (spec, j, ctx) => `<span class="pt-head"><span class="pt-name">${esc(spec.title)}</span>${ctx.atom('atom.state', j)}</span>`;
const number = (spec, v, ctx, size) => ctx.atom('atom.number', { value: v, unit: spec.unit, m: spec.m, size, text: Number.isFinite(v) && spec.show ? spec.show(v) : undefined });
const trend = (spec, d, ctx) => (spec.trend ? ctx.atom('atom.trend', spec.trend(d)) : '');
const wrap = (spec, variant, j, size, body) => `<div class="pt-gauge pt-${variant} pt-${size}" data-part="${spec.id}" data-line="${spec.line ?? 'ride'}" data-state="${j.state}" data-m="${spec.m}">${body}</div>`;

/** Horizontal track; the band as a cyan span; a marker at the value. */
function bar(spec) {
  return (d, ctx, { size = 'big' } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = scaleFor(spec, d, band);
    const j = judge(spec, d);
    const x = (n) => (at(n, scale) * 296 + 2).toFixed(1);
    const bandRect = band ? `<rect class="pt-band" x="${x(band[0])}" y="6" width="${(x(band[1]) - x(band[0])).toFixed(1)}" height="16" rx="3"/>` : '';
    const mark = Number.isFinite(v) ? `<rect class="pt-marker" x="${(x(v) - 3).toFixed(1)}" y="1" width="6" height="26" rx="3"/>` : '';
    const u = band ? null : usualOf(spec, d);
    const usualTick = u != null ? `<rect class="pt-usual" x="${(x(u) - 1.5).toFixed(1)}" y="4" width="3" height="20" rx="1.5"/>` : '';
    const fill = !band && u == null && Number.isFinite(v) ? `<rect class="pt-fill" x="2" y="10" width="${(x(v) - 2).toFixed(1)}" height="8" rx="4"/>` : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 300 28" aria-hidden="true"><rect class="pt-track" x="2" y="10" width="296" height="8" rx="4"/>${bandRect}${usualTick}${fill}${mark}</svg>`;
    return wrap(spec, 'bar', j, size, `${head(spec, j, ctx)}<span class="pt-row">${number(spec, v, ctx, size)}${trend(spec, d, ctx)}</span>${svg}${bandWords(spec, band, d)}${fix(spec, j)}`);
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
  return (d, ctx, { size = 'big' } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = scaleFor(spec, d, band);
    const j = judge(spec, d);
    const bandArc = band ? `<path class="pt-band-arc" d="${path(at(band[0], scale), at(band[1], scale), 80)}"/>` : '';
    const fillArc = !band && Number.isFinite(v) && at(v, scale) > 0 ? `<path class="pt-fill-arc" d="${path(0, at(v, scale), 80)}"/>` : '';
    const dot = Number.isFinite(v) ? (([cx, cy]) => `<circle class="pt-marker" cx="${cx}" cy="${cy}" r="9"/>`)(pt(at(v, scale), 80)) : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 200 108" aria-hidden="true"><path class="pt-track-arc" d="${path(0, 1, 80)}"/>${bandArc}${fillArc}${dot}</svg>`;
    return wrap(spec, 'arc', j, size, `${head(spec, j, ctx)}<span class="pt-dial">${svg}<span class="pt-in">${number(spec, v, ctx, size)}</span></span><span class="pt-row">${bandWords(spec, band, d)}${trend(spec, d, ctx)}</span>${fix(spec, j)}`);
  };
}

/**
 * Full ring, like an activity ring: the band as a thin cyan arc on the
 * outside, a fill from the scale's start to the value in the state colour,
 * the number in the middle. Reads at a glance for progress-to-goal metrics
 * (protein, sleep, reps) and live ones alike.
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
  return (d, ctx, { size = 'big' } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const scale = scaleFor(spec, d, band);
    const j = judge(spec, d);
    const f = Number.isFinite(v) ? at(v, scale) : 0;
    const bandArc = band ? `<path class="pt-band-ring" d="${arcAt(at(band[0], scale), Math.max(at(band[0], scale) + 0.005, at(band[1], scale)), R + 11)}"/>` : '';
    const fill = f > 0 ? `<circle class="pt-ring-fill" cx="70" cy="70" r="${R}" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 70 70)"/>` : '';
    const svg = `<svg class="pt-svg" viewBox="0 0 140 140" aria-hidden="true"><circle class="pt-ring-track" cx="70" cy="70" r="${R}"/>${bandArc}${fill}</svg>`;
    return wrap(spec, 'ring', j, size, `${head(spec, j, ctx)}<span class="pt-dial pt-ringbox">${svg}<span class="pt-in pt-mid">${number(spec, v, ctx, size)}</span></span>${bandWords(spec, band, d)}${fix(spec, j)}`);
  };
}

/** No graphic: the number, the state word and the band in words. */
function plain(spec) {
  return (d, ctx, { size = 'big' } = {}) => {
    const v = spec.value(d);
    const j = judge(spec, d);
    return wrap(spec, 'number', j, size, `${head(spec, j, ctx)}<span class="pt-row">${number(spec, v, ctx, size)}${trend(spec, d, ctx)}</span>${bandWords(spec, spec.band(d), d)}${fix(spec, j)}`);
  };
}

/** The zone scale as cells; the rider's zone lit in its zone colour, the band's zones bracketed in cyan. */
function ladder(spec) {
  return (d, ctx, { size = 'big' } = {}) => {
    const v = spec.value(d);
    const band = spec.band(d);
    const j = judge(spec, d);
    const { table } = spec.zones;
    const anchor = spec.zones.anchor(d);
    const zi = zoneIndex(v, anchor, table);
    const [b0, b1] = band ? [zoneIndex(band[0], anchor, table), zoneIndex(band[1], anchor, table)] : [-1, -2];
    const cells = table.map((z, i) => `<span class="pt-cell${i === zi ? ' pt-lit' : ''}${i >= b0 && i <= b1 ? ' pt-in-band' : ''}" data-z="${i + 1}">Z${i + 1}</span>`).join('');
    const where = zi >= 0 ? `<span class="pt-zone">Z${zi + 1} ${esc(table[zi].name)}</span>` : '';
    return wrap(spec, 'ladder', j, size, `${head(spec, j, ctx)}<span class="pt-row">${number(spec, v, ctx, size)}${where}</span><span class="pt-cells">${cells}</span>${bandWords(spec, band, d)}${fix(spec, j)}`);
  };
}

/**
 * A gauge piece from its spec: bar, arc and number for every metric; the
 * zone ladder where the metric has zones.
 * @param {object} spec one of SPECS
 */
export function makeGauge(spec) {
  const variants = {
    bar: { label: 'Bar with band', render: bar(spec) },
    arc: { label: 'Half dial', render: arc(spec) },
    ring: { label: 'Ring', render: ring(spec) },
    number: { label: 'Number only', render: plain(spec) },
  };
  if (spec.zones) variants.ladder = { label: 'Zone ladder', render: ladder(spec) };
  return { id: spec.id, level: 'molecule', fidelity: spec.fidelity ?? 'draft', title: spec.title, question: spec.question, line: spec.line ?? 'ride', reads: spec.reads, default: 'bar', states: GAUGE_STATES, variants };
}

/** @type {Record<string, object>} */
export const GAUGES = Object.fromEntries(SPECS.map((s) => [s.id, makeGauge(s)]));
