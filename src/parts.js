/**
 * Metric parts: the contract behind the numbers that more than one screen
 * could draw (ADR 0011, 0142). A part is here because a screen draws it; one
 * that no screen draws stops the release (tools/reach/).
 *
 *   atom      one mark from explicit arguments: a number, a state word.
 *             Reads no data.
 *   molecule  one metric with its band and its state: a gauge. Reads named
 *             data keys, and is handed only those (`view`), so it can't
 *             quietly depend on data it doesn't name.
 *
 * A part has one or more variants; `draw` picks the variant from the
 * rider's saved picks or the part's default. Every state is drawn, with words
 * beside every mark (test/parts/contract.test.js).
 *
 * Pure: strings in, strings out. Colour comes from classes styled with
 * theme tokens in parts.css; no part writes a colour value.
 */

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
function round(n) {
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

/** The look to draw: the rider's saved pick when the part has it, else its default. @param {object} piece @param {Record<string, string>} picks */
const variantFor = (piece, picks) => (Object.hasOwn(piece.variants, picks[piece.id] ?? '') ? picks[piece.id] : piece.default);

/**
 * Draw a part. A gauge gets `view(data, piece.reads)`, an atom its arguments.
 * A screen imports the part it draws by name and hands it in, never an id in a
 * list of all of them: a list keeps every part in every page's bundle.
 * A gauge draws its atoms through ctx.atom, so a pick of an atom shows on
 * every gauge.
 * @param {object} piece @param {object} data full data, or an atom's arguments
 * @param {{picks?: Record<string, string>, opts?: object}} [env]
 * @returns {string} HTML
 */
export function draw(piece, data, { picks = {}, opts = {} } = {}) {
  const name = variantFor(piece, picks), atom = piece.level === 'atom';
  const html = piece.variants[name].render(atom ? data : view(data, piece.reads), { atom: (a, args) => draw(a, args, { picks }) }, opts);
  return nameVariant(atom ? namePart(html, piece.id) : html, name);
}

/**
 * Name the variant that drew a part on its outermost element
 * (`data-variant`), beside `data-part` and `data-state`, so a test, an eval
 * or an agent reading the page selects by meaning, never by class order
 * (shadcn/ui's data-slot and variant names, the mechanic only; ADR 0022).
 * @param {string} html @param {string} name
 * @returns {string}
 */
function nameVariant(html, name) {
  return html.replace(/^<([a-z][a-z0-9]*)((?:\s[^>]*?)?)(\/?)>/i, (tag, el, attrs, self) => (/\sdata-variant=/.test(attrs) ? tag : `<${el} data-variant="${name}"${attrs}${self}>`));
}

/**
 * Name an atom's outermost element with `data-part`, as every gauge already
 * names itself, so a drawn screen shows its whole
 * composition to an agent reading the page (and to a selector), down to the
 * number and the state word. It goes before the atom's own attributes (and
 * after nameVariant's), so `class="…" data-state=…` still reads in order.
 * @param {string} html @param {string} id
 * @returns {string}
 */
function namePart(html, id) {
  return html.replace(/^<([a-z][a-z0-9]*)((?:\s[^>]*?)?)(\/?)>/i, (tag, name, attrs, self) => (/\sdata-part=/.test(attrs) ? tag : `<${name} data-part="${id}"${attrs}${self}>`));
}
