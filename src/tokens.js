/**
 * Colour jobs: the declared registry of every custom property in theme.css.
 *
 * Each token says what it is for in one plain sentence (`job`), what kind of
 * thing it is (`kind`, one of KINDS), and, for any colour drawn as text or a
 * mark, the surface(s) it must read against (`on`) with the WCAG contrast it
 * needs there: 4.5 for text, 3 for a mark that isn't text (WCAG 1.4.11).
 * Ink tokens made for one fill (--on-accent on the cyan button, --on-warn in
 * the amber pill, --on-bright on a lit zone) are declared as pairs with that
 * fill, so a person or an agent picks a colour by its job, not by its look.
 *
 * test/parts/tokens.test.js holds theme.css and this file together: a token in
 * one and not the other fails, and so does a pair under its need in night or
 * day. A pair that fails today is listed with a `known` reason per theme, and
 * the test also fails when a known failure starts to pass (drop the note).
 *
 * Agent twin: `npm run parts:tokens` (tools/parts/tokens.mjs). Human twin: the
 * "Colour jobs" section of the parts gallery (parts.html, src/parts-page.js).
 * Pure: no DOM, no file reads; callers pass theme.css as text.
 */

/** The kinds a token can be, each with its own job. */
export const KINDS = {
  surface: 'A background other colours sit on: the page, a panel.',
  ink: 'Plain text and icon colour, by importance.',
  'on-fill': 'Text drawn inside a filled shape of another token; paired with that fill.',
  status: 'A state colour with one meaning everywhere (on target, act now, the plan, danger).',
  line: 'A hairline, border or empty track: structure, never meaning.',
  zone: 'A training-zone fill (Z1-Z7): the zone number and name say which.',
  'zone-ink': 'A zone colour for zone words drawn on a panel.',
  metric: 'The colour of one sensor reading (power, heart rate, cadence) on its number and line.',
  mark: 'A brand mark colour (the echelon logo): decoration, never state.',
  mood: 'A product-line identity colour, on titles and a side rule only.',
  action: 'The fill of a button: what to press, never how it is going.',
  texture: "One app's own surface (lifting's chalk, dinner's cloth): it says whose page this is.",
  effect: 'A glow, shadow or mask: depth and emphasis, never read on its own.',
  font: 'A font stack.',
};

const PAGE = [{ on: 'panel-solid', need: 4.5, as: 'text' }, { on: 'bg', need: 4.5, as: 'text' }];
const PANEL = [{ on: 'panel-solid', need: 4.5, as: 'text' }];
const zones = [1, 2, 3, 4, 5, 6, 7];
/**
 * Known failures, kept visible instead of hidden: by day the zone fills keep
 * their light night tones (so --on-bright reads inside them), and most sit
 * under 3:1 against the white panel. Not changed on Dec 19: the live app is
 * frozen for the Dec 20 demo, and the zone number and name still say which
 * zone. A fix (a darker day fill, or a hairline around it) is its own push.
 */
const DAY_FILL_SHORT = [1, 2, 3, 4, 5, 7];
const DAY_FILL_WHY = 'Day keeps the light zone fills so on-bright text reads inside them; the zone number and name carry the meaning. Theme frozen for the Dec 20 demo.';

/**
 * Every custom property in theme.css, by name without the leading dashes.
 * `on` lists { on: surface token, need: ratio, as: 'text'|'mark', themes?,
 * known?: { night?|day?: reason } }; `themes` limits a pair to the themes
 * where that pairing is actually drawn.
 */
export const TOKENS = {
  bg: { kind: 'surface', job: 'The page background behind everything; text on it uses the ink tokens.' },
  panel: { kind: 'surface', job: 'Translucent glass behind ride tiles and sheets; read contrast against panel-solid, the colour it blends to.' },
  'panel-solid': { kind: 'surface', job: 'The solid panel: the surface every text colour is checked on.' },
  edge: { kind: 'line', job: 'The faint border around a panel or tile; structure only, never a state.' },
  text: { kind: 'ink', job: 'Body text and default numbers; the everyday ink.', on: PAGE },
  strong: { kind: 'ink', job: 'The brightest ink, for headings and the one number that matters most; not for state.', on: PAGE },
  muted: { kind: 'ink', job: 'Labels, units, captions and anything with no data; secondary, still readable.', on: PAGE },
  accent: { kind: 'status', job: 'Cyan, the plan: target bands, the next step, links and picked buttons; never on target or a warning.', on: PAGE },
  ok: { kind: 'status', job: 'Lime, on target: only for in-band and done; never decoration or a brand flourish.', on: PAGE },
  done: { kind: 'status', job: 'Finished: a set, a lift, a workout, a day. Always with a pass of paint, a filled bar or a word; never on target, never a button.', on: PAGE },
  warn: { kind: 'status', job: 'Amber, act now: outside the band, ease or push; never for something merely new or nice.', on: PAGE },
  bad: { kind: 'status', job: 'Red, real danger or stop: a lost sensor, the Stop button; never for a missed target.', on: PAGE },
  'on-accent': {
    kind: 'on-fill',
    job: 'Text inside a filled status or brand-cyan shape (Start, a picked choice, the amber badge, the red warning bar); not plain text on the page.',
    on: [
      { on: 'accent', need: 4.5, as: 'text' },
      { on: 'ok', need: 4.5, as: 'text' },
      { on: 'warn', need: 4.5, as: 'text' },
      { on: 'bad', need: 4.5, as: 'text' },
      { on: 'mark-cyan', need: 4.5, as: 'text' },
    ],
  },
  track: { kind: 'line', job: 'The empty part of a bar, ring or zone row, behind its fill.' },
  'glow-ok': { kind: 'effect', job: 'A soft lime glow behind an on-target number; emphasis only.' },
  'glow-warn': { kind: 'effect', job: 'A soft amber glow behind an act-now element; emphasis only.' },
  'glow-bad': { kind: 'effect', job: 'A soft red glow behind a danger element; emphasis only.' },
  shade: { kind: 'effect', job: 'The shadow colour mixed into panel shadows and scrims.' },
  mask: { kind: 'effect', job: 'The opaque colour for CSS masks (scan lines, vignettes); never painted.' },
  rule: { kind: 'line', job: 'A divider or the border of a quiet chip or empty space; stronger than edge.' },
  'on-bright': {
    kind: 'on-fill',
    job: 'Dark text on a light fill (a lit zone cell, a zone chip, and the lime chip by night); not plain text on the page.',
    on: [...zones.map((z) => ({ on: `z${z}`, need: 4.5, as: 'text' })), { on: 'ok', need: 4.5, as: 'text', themes: ['night'] }],
  },
  'on-warn': {
    kind: 'on-fill',
    job: 'Text inside a filled amber pill or a red lost-sensor chip; not plain text on the page.',
    on: [
      { on: 'warn', need: 4.5, as: 'text' },
      { on: 'bad', need: 4.5, as: 'text' },
    ],
  },
  ...Object.fromEntries(zones.map((z) => [`z${z}`, { kind: 'zone', job: `Zone ${z} fill on zone bars, cells and chips, with on-bright text on it; never a status.`, on: [{ on: 'panel-solid', need: 3, as: 'mark', known: DAY_FILL_SHORT.includes(z) ? { day: DAY_FILL_WHY } : undefined }] }])),
  ...Object.fromEntries(zones.map((z) => [`z${z}-ink`, { kind: 'zone-ink', job: `Zone ${z}'s words on a panel: the fill colour at night, a darker tone of it by day.`, on: PANEL }])),
  power: { kind: 'metric', job: 'Sand, power: the watts number and power line only; never a status.', on: PAGE },
  hr: { kind: 'metric', job: 'Orchid, heart rate: the bpm number and heart-rate line only; magenta so it never reads as danger red.', on: PAGE },
  cadence: { kind: 'metric', job: 'Cadence: the rpm number and line, in the text grey so it stays quiet.', on: PAGE },
  'mark-lime': { kind: 'mark', job: 'The lead rider in the echelon logo on the start screen; brand only, never an on-target signal.', on: [{ on: 'bg', need: 3, as: 'mark' }] },
  'mark-cyan': { kind: 'mark', job: 'Bright brand cyan: the echelon logo riders and the Strength page guide accents (how-to tags, reps in reserve); never a ride target band.', on: PAGE },
  cue: { kind: 'mark', job: '"Do this": the step of a lift that is meant now. In a rest its part of the clock\'s bar, the line that runs from there to the joint, and the step\'s words; in a set the one cue. Never right or wrong form, never load.', on: [{ on: 'bg', need: 4.5, as: 'text' }] },
  'icon-heart': { kind: 'mark', job: 'The heart over the number on a heart rate gauge: which number this is, never how it is going.', on: [{ on: 'bg', need: 3, as: 'mark' }] },
  'icon-bolt': { kind: 'mark', job: 'The bolt over the number on a power gauge: which number this is, never how it is going.', on: [{ on: 'bg', need: 3, as: 'mark' }] },
  shadow: { kind: 'effect', job: 'The box shadow under panels and buttons.' },
  'mood-ride': { kind: 'mood', job: 'The Ride line title and side rule (the power sand); identity only, never numbers or state.', on: PAGE },
  'mood-recovery': { kind: 'mood', job: 'The Recovery line title and side rule (sage-teal); identity only, never numbers or state.', on: PAGE },
  'mood-strength': { kind: 'mood', job: 'The Strength line title and side rule (raspberry); identity only, never numbers or state.', on: PAGE },
  'mood-fuel': { kind: 'mood', job: 'The Fuel line title and side rule (apricot, cinnamon by day), and the riders of its mark; identity only, never numbers or state.', on: PAGE },
  go: { kind: 'action', job: 'The one button to press first on a screen, the same lime in every app, day and night; never an on-target signal.' },
  'on-go': { kind: 'on-fill', job: 'The words on the go button; not plain text on the page.', on: [{ on: 'go', need: 4.5, as: 'text' }] },
  chalk: { kind: 'texture', job: "Lifting's stroke of chalk, a mask under its titles and on its tile." },
  weave: { kind: 'texture', job: "The thread of dinner's cloth and the rim of the first plate; the second plate brings its own.", on: [{ on: 'bg', need: 3, as: 'mark', themes: ['night'] }] },
  'sky-night': { kind: 'texture', job: "The night behind every app, where the front door's sky is darkest: scenery, never a mark." },
  'sky-deep': { kind: 'texture', job: 'The dark blue green at the foot of a page at night: scenery, never a mark.' },
  'sky-teal': { kind: 'texture', job: "The water's edge at the very foot of a page at night: scenery, never a mark." },
  linen: { kind: 'texture', job: "What dinner's cloth is woven on." },
  'weave-soft': { kind: 'texture', job: "How strongly a square of dinner's cloth is dyed." },
  'weave-line': { kind: 'texture', job: "How strongly the thread at the edge of a square shows: a check by day, a fine line by night." },
  'font-num': { kind: 'font', job: 'Space Grotesk, for numbers, clocks and headings.' },
  'font-text': { kind: 'font', job: 'Manrope, for words: labels, sentences and buttons.' },
};

/** CSS with comments removed. */
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * Every custom property declared anywhere in a stylesheet, in order of first
 * appearance, names without the leading dashes.
 * @param {string} css
 * @returns {string[]}
 */
export function declaredNames(css) {
  return [...new Set([...bare(css).matchAll(/(?<![\w-])--([a-z0-9-]+)\s*:/gi)].map((m) => m[1]))];
}

/** The `--name: value` declarations of one block body. */
const decls = (body) => Object.fromEntries(body.split(';').map((d) => d.match(/^\s*--([a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/i)).filter(Boolean).map((m) => [m[1], m[2]]));

/** '#abc' or '#aabbcc' as '#aabbcc' (lower case); anything else as null. */
export function toHex(v) {
  const m = String(v).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? [...h].map((c) => c + c).join('') : h);
}

/** Follow var() references inside one theme's raw values. */
function resolve(raw) {
  const out = {};
  const seen = new Set();
  const get = (name) => {
    if (name in out) return out[name];
    if (!(name in raw) || seen.has(name)) return undefined;
    seen.add(name);
    const v = raw[name].replace(/var\(\s*--([a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/gi, (whole, n, fb) => get(n) ?? fb?.trim() ?? whole);
    seen.delete(name);
    return (out[name] = v);
  };
  for (const k of Object.keys(raw)) get(k);
  return out;
}

/**
 * theme.css as resolved values per theme. Night is the `:root` block (with or
 * without `[data-theme="night"]`); day is `:root[data-theme="day"]` laid over
 * night, so day inherits what it doesn't override. var() references resolve
 * inside each theme (`--z1-ink: var(--z1)` is the night z1 by night).
 * @param {string} css theme.css text
 * @returns {{night: Record<string,string>, day: Record<string,string>}} raw values, resolved
 */
export function parseTheme(css) {
  const night = {};
  const day = {};
  for (const m of bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].split(',').map((s) => s.trim());
    if (sel.every((s) => s === ':root' || s === ':root[data-theme="night"]')) Object.assign(night, decls(m[2]));
    else if (sel.length === 1 && sel[0] === ':root[data-theme="day"]') Object.assign(day, decls(m[2]));
  }
  return { night: resolve(night), day: resolve({ ...night, ...day }) };
}

/** One selector's own tokens, with their var()s resolved over night: what a page that asks for that block sees ({} when the sheet has no such block). */
export function resolveBlock(css, selector) {
  const at = bare(css).indexOf(`${selector} {`);
  if (at < 0) return {};
  const own = decls(bare(css).slice(at + selector.length + 2, bare(css).indexOf('}', at))), all = resolve({ ...parseTheme(css).night, ...own });
  return Object.fromEntries(Object.keys(own).map((k) => [k, all[k]]));
}

/** WCAG relative luminance of '#rrggbb'. */
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two '#rrggbb' colours, 1 to 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Each declared pair's contrast in each theme it applies to.
 * A pair whose colours aren't both plain hex gets ratio null and ok false.
 * @param {{night: object, day: object}} themes from parseTheme
 * @param {Record<string, object>} [registry] TOKENS
 * @returns {{token: string, on: string, theme: string, need: number, as: string, fg: string|null, bg: string|null, ratio: number|null, ok: boolean, known: string|null}[]}
 */
export function pairChecks(themes, registry = TOKENS) {
  const rows = [];
  for (const [token, t] of Object.entries(registry)) {
    for (const p of t.on ?? []) {
      for (const theme of p.themes ?? ['night', 'day']) {
        const fg = toHex(themes[theme]?.[token] ?? '');
        const bg = toHex(themes[theme]?.[p.on] ?? '');
        const ratio = fg && bg ? contrast(fg, bg) : null;
        rows.push({ token, on: p.on, theme, need: p.need, as: p.as, fg, bg, ratio, ok: ratio != null && ratio >= p.need, known: p.known?.[theme] ?? null });
      }
    }
  }
  return rows;
}

/**
 * The registry and theme.css side by side: tokens in the stylesheet with no
 * declaration (`undeclared`) and declarations with no token (`orphans`).
 * @param {string} css theme.css text
 * @param {Record<string, object>} [registry] TOKENS
 */
export function coverage(css, registry = TOKENS) {
  const names = declaredNames(css);
  return { undeclared: names.filter((n) => !(n in registry)), orphans: Object.keys(registry).filter((n) => !names.includes(n)) };
}

/**
 * Every token with its kind, job, value in each theme and its pairs, for the
 * agent twin and the gallery.
 * @param {string} css theme.css text
 * @param {Record<string, object>} [registry] TOKENS
 */
export function tokenTable(css, registry = TOKENS) {
  const themes = parseTheme(css);
  const pairs = pairChecks(themes, registry);
  return Object.entries(registry).map(([name, t]) => ({
    name,
    kind: t.kind,
    job: t.job,
    night: themes.night[name] ?? null,
    day: themes.day[name] ?? null,
    pairs: pairs.filter((p) => p.token === name).map(({ on, theme, need, as, ratio, ok, known }) => ({ on, theme, need, as, ratio: ratio == null ? null : Math.round(ratio * 100) / 100, ok, known })),
  }));
}
