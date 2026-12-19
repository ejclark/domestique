/**
 * Metric parts: the contract behind Domestique's composable displays
 * (ADR 0011, gallery at parts.html).
 *
 * Four levels, like atomic design:
 *   atom     one mark from explicit arguments: a number, a unit, a trend,
 *            a state word, a source tag. Reads no data.
 *   gauge    one metric with its target band and its state, e.g. power now
 *            against the coach's band. Reads named data keys.
 *   cluster  gauges grouped for one subsystem ("effort right now",
 *            "recovery today"), through slots.
 *   screen   clusters assembled into a page.
 *
 * Every piece declares the data keys it reads (DATA below names each one,
 * its unit, the module that produces it and its product line). A piece is
 * rendered through `view`, which hands it only the keys it declared, so a
 * piece cannot quietly depend on data it doesn't name; the contract test
 * (test/parts/contract.test.js) checks the other direction with `tracked`.
 * A piece has one or more variants; `renderPiece` picks the variant from
 * the rider's picks or the piece's crystallized default, so a preference
 * swaps one variant for another, LEGO-style, without touching any screen.
 *
 * Pure: strings in, strings out. Colour comes from classes styled with
 * theme tokens in parts.css; no piece writes a colour value.
 */

/** The levels, smallest first. */
export const LEVELS = ['atom', 'gauge', 'cluster', 'screen'];

/**
 * The data vocabulary: every key a piece may read.
 * unit: what the value is measured in; from: the module or source that
 * produces it in the app; line: the product line it belongs to (ADR 0007).
 */
export const DATA = {
  'coach.lead': { unit: 'power | hr', what: 'the metric the coach is steering by', from: 'coach.js', line: 'ride' },
  'live.power': { unit: 'W', what: 'power now, 3 s average', from: 'sensors.js', line: 'ride' },
  'live.powerTrend': { unit: 'W', what: 'change in power over the last 10 s', from: 'sensors.js', line: 'ride' },
  'live.hr': { unit: 'bpm', what: 'heart rate now', from: 'sensors.js', line: 'ride' },
  'live.hrTrend': { unit: 'bpm', what: 'change in heart rate over the last 30 s', from: 'sensors.js', line: 'ride' },
  'live.cadence': { unit: 'rpm', what: 'cadence now', from: 'sensors.js', line: 'ride' },
  'target.power': { unit: 'W', what: 'the power band the coach asks for now', from: 'coach.js', line: 'ride' },
  'target.hr': { unit: 'bpm', what: 'the heart-rate band the coach asks for now', from: 'coach.js', line: 'ride' },
  'target.cadence': { unit: 'rpm', what: 'the cadence band the step asks for', from: 'workout.js', line: 'ride' },
  'rider.ftp': { unit: 'W', what: 'functional threshold power', from: 'settings, intervals.icu', line: 'base' },
  'rider.maxHr': { unit: 'bpm', what: 'maximum heart rate', from: 'settings, intervals.icu', line: 'base' },
  'ride.inBand': { unit: '%', what: 'share of this ride inside the target band', from: 'metrics.js', line: 'ride' },
  'bests.curve': { unit: 'W', what: 'best power for each length, all time', from: 'power-curve.js', line: 'ride' },
  'bests.recent': { unit: 'W', what: 'best power for each length, last 6 weeks', from: 'power-curve.js', line: 'ride' },
  'recovery.hrv': { unit: 'ms', what: 'overnight heart-rate variability', from: 'readiness.js (Garmin)', line: 'recovery' },
  'recovery.hrvNormal': { unit: 'ms', what: 'your normal HRV range', from: 'readiness.js (Garmin)', line: 'recovery' },
  'recovery.restingHr': { unit: 'bpm', what: 'resting heart rate this morning', from: 'readiness.js (Garmin)', line: 'recovery' },
  'recovery.restingNormal': { unit: 'bpm', what: 'your normal resting heart rate range', from: 'readiness.js (Garmin)', line: 'recovery' },
  'recovery.sleep': { unit: 'h', what: 'sleep last night', from: 'readiness.js (Garmin)', line: 'recovery' },
  'recovery.sleepNeed': { unit: 'h', what: 'the sleep range you aim for', from: 'settings', line: 'recovery' },
  'recovery.source': { unit: 'name', what: 'where the recovery numbers came from', from: 'readiness.js', line: 'recovery' },
  'strength.lift': { unit: 'name', what: 'the lift in progress', from: 'strength plan', line: 'strength' },
  'strength.set': { unit: 'set', what: 'which set of how many, as [n, of]', from: 'strength plan', line: 'strength' },
  'strength.load': { unit: 'lb', what: 'weight on the bar or each dumbbell', from: 'strength plan', line: 'strength' },
  'strength.reps': { unit: 'reps', what: 'reps done this set', from: 'strength plan', line: 'strength' },
  'strength.repTarget': { unit: 'reps', what: 'the rep range for this set', from: 'strength plan', line: 'strength' },
  'strength.restLeft': { unit: 's', what: 'rest left before the next set', from: 'strength plan', line: 'strength' },
  'strength.restTarget': { unit: 's', what: 'the rest window for this lift', from: 'strength plan', line: 'strength' },
  'fuel.protein': { unit: 'g', what: 'protein eaten today', from: 'meal log', line: 'fuel' },
  'fuel.proteinTarget': { unit: 'g', what: 'the protein range for today', from: 'meal plan', line: 'fuel' },
  'fuel.kcal': { unit: 'kcal', what: 'energy eaten today', from: 'meal log', line: 'fuel' },
  'fuel.kcalTarget': { unit: 'kcal', what: 'the energy range for today', from: 'meal plan', line: 'fuel' },
  'ship.pushToLive': { unit: 's', what: 'median push-to-live time, last 24 h', from: 'pulse.js', line: 'team' },
  'ship.target': { unit: 's', what: 'the push-to-live target', from: 'pulse.js', line: 'team' },
  'ship.perHour': { unit: 'changes/h', what: 'changes that went live in the last hour', from: 'pulse.js', line: 'team' },
  'ship.redMin': { unit: 'min', what: 'minutes main was red, last 24 h', from: 'pulse.js', line: 'team' },
};

/**
 * Where a value sits against its band.
 * @param {number|null|undefined} v
 * @param {[number, number]|null|undefined} band
 * @returns {'missing'|'none'|'under'|'on'|'over'} missing: no reading; none: no band to judge by
 */
export function stateOf(v, band) {
  if (!Number.isFinite(v)) return 'missing';
  if (!band) return 'none';
  return v < band[0] ? 'under' : v > band[1] ? 'over' : 'on';
}

/**
 * How far outside the band a value is (0 inside, null with no reading or band).
 * @param {number|null|undefined} v @param {[number, number]|null|undefined} band
 */
export function gapOf(v, band) {
  if (!Number.isFinite(v) || !band) return null;
  return v < band[0] ? band[0] - v : v > band[1] ? v - band[1] : 0;
}

/**
 * The words for a state, so no mark stands without them.
 * @param {number|null|undefined} v @param {[number, number]|null|undefined} band
 * @param {{unit?: string, under?: string, over?: string, on?: string, missing?: string}} [w]
 *   under/over replace "under"/"over" after the gap (e.g. "below your normal")
 */
export function stateWords(v, band, w = {}) {
  const s = stateOf(v, band);
  if (s === 'missing') return w.missing ?? 'no reading';
  if (s === 'none') return '';
  if (s === 'on') return w.on ?? 'on target';
  const gap = round(gapOf(v, band));
  const unit = w.unit ? ` ${w.unit}` : '';
  return `${gap}${unit} ${s === 'under' ? w.under ?? 'under' : w.over ?? 'over'}`;
}

/** Round to a whole number, or one decimal under 10 (sleep hours, small gaps). */
export function round(n) {
  return Math.abs(n) < 10 && !Number.isInteger(n) ? Math.round(n * 10) / 10 : Math.round(n);
}

/** Split 'live.power' into ['live', 'power']. */
const split = (key) => {
  const i = key.indexOf('.');
  return [key.slice(0, i), key.slice(i + 1)];
};

/**
 * The data a piece may see: only its declared keys, as a fresh nested
 * object. A key the piece didn't declare reads as undefined.
 * @param {object} data the full data, nested ({live: {power}})
 * @param {string[]} reads declared keys
 */
export function view(data, reads) {
  const out = {};
  for (const key of reads) {
    const [g, k] = split(key);
    (out[g] ??= {})[k] = data?.[g]?.[k];
  }
  return out;
}

/**
 * Wrap data so every key read through it is recorded: the contract test's
 * check that a piece reads only, and all of, what it declares.
 * @param {object} data @returns {{data: object, seen: Set<string>}}
 */
export function tracked(data) {
  const seen = new Set();
  const proxy = new Proxy(data, {
    get(t, g) {
      const group = t[g];
      if (typeof g !== 'string' || !group || typeof group !== 'object' || Array.isArray(group)) return group;
      return new Proxy(group, {
        get(t2, k) {
          if (typeof k === 'string') seen.add(`${g}.${k}`);
          return t2[k];
        },
      });
    },
  });
  return { data: proxy, seen };
}

/**
 * Every key a piece reads: its own plus, through its slots, its children's.
 * @param {object} piece @param {Record<string, object>} catalog
 * @returns {string[]} sorted, unique
 */
export function readsOf(piece, catalog) {
  const all = new Set(piece.reads ?? []);
  for (const id of piece.slots ?? []) for (const k of readsOf(catalog[id], catalog)) all.add(k);
  return [...all].sort();
}

/**
 * The variant to draw: the rider's pick when it names a real variant, else
 * the piece's crystallized default.
 * @param {object} piece @param {Record<string, string>} [picks]
 * @returns {string}
 */
export function variantFor(piece, picks = {}) {
  const want = picks[piece.id];
  return want && piece.variants[want] ? want : piece.default;
}

/**
 * Draw a piece. Gauges, clusters and screens get `view(data, piece.reads)`;
 * atoms get their arguments. Children are drawn through ctx.slot (their own
 * pick, their own data view) and atoms through ctx.atom, so a pick at any
 * level shows everywhere that piece is used.
 * @param {string} id
 * @param {object} data full data, or an atom's arguments when id is an atom
 * @param {{catalog: Record<string, object>, picks?: Record<string, string>, variant?: string, opts?: object}} env
 *   variant forces one variant (the gallery's side-by-side columns)
 * @returns {string} HTML
 */
export function renderPiece(id, data, env) {
  const { catalog, picks = {}, variant, opts = {} } = env;
  const piece = catalog[id];
  if (!piece) throw new Error(`no part ${id}`);
  const name = variant && piece.variants[variant] ? variant : variantFor(piece, picks);
  const ctx = {
    slot: (child, childOpts = {}) => renderPiece(child, data, { catalog, picks, opts: childOpts }),
    atom: (atomId, args) => renderPiece(atomId, args, { catalog, picks }),
  };
  const input = piece.level === 'atom' ? data : view(data, piece.reads ?? []);
  return piece.variants[name].render(input, ctx, opts);
}

/**
 * Check a catalog's shape; returns the problems, empty when sound.
 * @param {Record<string, object>} catalog
 * @returns {string[]}
 */
export function checkCatalog(catalog) {
  const bad = [];
  const below = { gauge: ['atom'], cluster: ['gauge', 'cluster'], screen: ['cluster', 'gauge'] };
  for (const [id, p] of Object.entries(catalog)) {
    if (p.id !== id) bad.push(`${id}: id field is ${p.id}`);
    if (!LEVELS.includes(p.level)) bad.push(`${id}: unknown level ${p.level}`);
    if (!p.title || !p.question) bad.push(`${id}: needs a title and the rider question it answers`);
    if (!p.variants?.[p.default]) bad.push(`${id}: default ${p.default} is not a variant`);
    for (const k of p.reads ?? []) if (!DATA[k]) bad.push(`${id}: reads ${k}, which DATA doesn't name`);
    if (p.level === 'atom' && p.reads?.length) bad.push(`${id}: an atom reads no data`);
    if (p.level !== 'atom' && !p.states?.length) bad.push(`${id}: needs mock states to show`);
    for (const s of p.slots ?? []) {
      if (!catalog[s]) bad.push(`${id}: slot ${s} is not a part`);
      else if (!below[p.level]?.includes(catalog[s].level)) bad.push(`${id}: a ${p.level} can't hold a ${catalog[s].level}`);
    }
  }
  return bad;
}
