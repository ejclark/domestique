/**
 * Part health: every piece, variant and mock state checked from its HTML
 * alone, so the owner sees the quality of the whole library at a glance (the
 * "Health" section of parts.html) and an agent reads the same facts
 * (`npm run parts:health`, `--json`). Absorbed from shadcn/ui's registry
 * health scores and its design-system pages with pinned states: the mechanic
 * only, a scored cell per variant and state with the reason in words.
 *
 * The checks are the parts contract (src/parts.js, ADR 0011) applied to one
 * cell, reusing its own tools (`tracked` for undeclared reads). Each check
 * has a stable id (ADR 0018): renders, non-empty, names, state-words,
 * no-inline-colour, declared-reads. A check is ok (true), failed (false) or
 * not applicable here (null, with words saying why); `sev` says whether a
 * failure makes the cell fail or warn.
 *
 * Not checked here, on purpose:
 * - Contrast: it depends on the theme and on which token a class paints, so
 *   it lives per token in the Colour jobs section (src/tokens.js).
 * - Text length against a space: no piece declares a text size yet, and this
 *   module doesn't invent one.
 * - Night and day: these checks read HTML, which is the same in both themes.
 *
 * Pure: catalogue and mock data in, plain records out.
 */
import { renderPiece, tracked } from './parts.js';
import { CATALOG } from './part-catalog.js';
import { mockData as defaultMock } from './part-mock.js';
import { esc } from './part-atoms.js';

/** Check ids in display order, with the severity of a failure. */
export const CHECKS = {
  renders: 'fail',
  'non-empty': 'fail',
  names: 'warn',
  'state-words': 'fail',
  'no-inline-colour': 'fail',
  'declared-reads': 'fail',
};

const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
const COLOUR_ATTRS = ['style', 'fill', 'stroke', 'color', 'stop-color', 'bgcolor'];

/** Attributes of one opening tag as a plain object. @param {string} attrs */
function attrsOf(attrs) {
  return Object.fromEntries([...attrs.matchAll(/([a-z][\w-]*)="([^"]*)"/gi)].map((m) => [m[1].toLowerCase(), m[2]]));
}

/** Visible text of an HTML fragment (tags dropped, entities left as written). */
const textOf = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * The state-word elements (class pt-state) with their state and words.
 * A state word holds no nested element of its own tag, so its content runs to
 * the first matching close tag.
 * @param {string} html @returns {{state: string, words: string}[]}
 */
export function stateWordsIn(html) {
  const out = [];
  for (const m of html.matchAll(/<([a-z][a-z0-9]*)(\s[^>]*)>/gi)) {
    const a = attrsOf(m[2]);
    if (!/(^|\s)pt-state(\s|$)/.test(a.class ?? '')) continue;
    const rest = html.slice(m.index + m[0].length);
    const end = rest.indexOf(`</${m[1]}>`);
    out.push({ state: a['data-state'] ?? '', words: textOf(end < 0 ? rest : rest.slice(0, end)) });
  }
  return out;
}

/** The first inline colour value in a colour-bearing attribute, or null. @param {string} html */
export function inlineColour(html) {
  for (const m of html.matchAll(/\s([a-z-]+)="([^"]*)"/gi)) {
    if (!COLOUR_ATTRS.includes(m[1].toLowerCase())) continue;
    const c = m[2].match(COLOUR);
    if (c) return `${c[0]} in ${m[1]}`;
  }
  return null;
}

const ok = (id, words) => ({ id, ok: true, words: `ok: ${words}` });
const bad = (id, words) => ({ id, ok: false, words: `${CHECKS[id]}: ${words}` });
const na = (id, words) => ({ id, ok: null, words: `n/a: ${words}` });

/** The input a cell draws: an atom's sample, or the mock data for a state. */
function inputFor(piece, state, mock) {
  return piece.level === 'atom' ? piece.samples?.[state] : mock(state);
}

/**
 * Keys a non-atom reads that it didn't declare, for one variant and state:
 * its render gets the whole data through `tracked`, as the contract test does.
 */
function undeclared(piece, variant, data, catalog) {
  const { data: watched, seen } = tracked(data);
  const ctx = {
    slot: (child, o = {}) => renderPiece(child, data, { catalog, opts: o }),
    atom: (a, args) => renderPiece(a, args, { catalog }),
  };
  piece.variants[variant].render(watched, ctx, {});
  return [...seen].filter((k) => !(piece.reads ?? []).includes(k)).sort();
}

/**
 * Health of one cell: a piece drawn in one variant and one state.
 * @param {string} id
 * @param {string} variant
 * @param {string|number} state a mock state name, or an atom's sample index
 * @param {{catalog?: Record<string, object>, mockData?: (s: string) => object}} [env]
 * @returns {{checks: {id: string, ok: boolean|null, words: string}[], score: number, status: 'ok'|'warn'|'fail', words: string}}
 *   score: share of applicable checks that pass, 0 to 100
 */
export function healthOf(id, variant, state, env = {}) {
  const catalog = env.catalog ?? CATALOG;
  const mock = env.mockData ?? defaultMock;
  const piece = catalog[id];
  const atom = piece.level === 'atom';
  const checks = [];
  let html = '';
  try {
    html = renderPiece(id, inputFor(piece, state, mock), { catalog, variant });
    checks.push(ok('renders', 'drew without an error'));
  } catch (e) {
    checks.push(bad('renders', `throws "${String(e?.message ?? e).slice(0, 80)}"`));
    for (const c of Object.keys(CHECKS).slice(1)) checks.push(na(c, 'did not render'));
    return summarise(checks);
  }

  const text = textOf(html);
  const drew = text.length > 0 || /<svg[\s>]/i.test(html);
  if (drew) checks.push(ok('non-empty', 'shows something'));
  else if (atom) checks.push(ok('non-empty', 'nothing shown, which an atom may do (hidden, or no reading)'));
  else checks.push(bad('non-empty', 'draws nothing'));

  const root = html.match(/^<[a-z][a-z0-9]*(\s[^>]*)?>/i);
  if (!root) checks.push(na('names', 'no element to name'));
  else {
    const a = attrsOf(root[1] ?? '');
    const miss = [];
    if (a['data-part'] !== id) miss.push(a['data-part'] ? `data-part says ${a['data-part']}` : 'no data-part');
    if (a['data-variant'] !== variant) miss.push(a['data-variant'] ? `data-variant says ${a['data-variant']}` : 'no data-variant');
    if (piece.level === 'molecule' && !a['data-state']) miss.push('no data-state');
    checks.push(miss.length ? bad('names', `root has ${miss.join(', ')}`) : ok('names', piece.level === 'molecule' ? 'root names its part, variant and state' : 'root names its part and variant'));
  }

  if (atom) checks.push(na('state-words', 'an atom is the words or the mark itself'));
  else {
    const words = stateWordsIn(html);
    const blank = words.filter((w) => !w.words);
    const rootState = root && attrsOf(root[1] ?? '')['data-state'];
    if (blank.length) checks.push(bad('state-words', `state ${blank.map((w) => w.state || '(unnamed)').join(', ')} shown without words`));
    else if (rootState && !words.length) checks.push(bad('state-words', `no state words for "${rootState}"`));
    else checks.push(ok('state-words', words.length ? `${words.length} state${words.length === 1 ? '' : 's'} in words` : 'no state shown'));
  }

  const colour = inlineColour(html);
  checks.push(colour ? bad('no-inline-colour', `inline colour ${colour}`) : ok('no-inline-colour', 'colour comes from classes'));

  if (atom) checks.push(na('declared-reads', 'an atom takes arguments, not data'));
  else {
    let extra;
    try { extra = undeclared(piece, variant, inputFor(piece, state, mock), catalog); } catch { extra = null; }
    if (extra === null) checks.push(na('declared-reads', 'could not watch its reads'));
    else checks.push(extra.length ? bad('declared-reads', `reads ${extra.join(', ')} without declaring ${extra.length === 1 ? 'it' : 'them'}`) : ok('declared-reads', 'reads only what it declares'));
  }
  return summarise(checks);
}

/** Score, status and one line of words from a cell's checks. */
function summarise(checks) {
  const live = checks.filter((c) => c.ok !== null);
  const score = Math.round((100 * live.filter((c) => c.ok).length) / live.length); // renders always applies
  const failed = live.filter((c) => !c.ok);
  const worst = failed.find((c) => CHECKS[c.id] === 'fail') ?? failed[0];
  const status = !worst ? 'ok' : CHECKS[worst.id];
  return { checks, score, status, words: worst ? worst.words : 'ok' };
}

/** The states a piece shows: mock states, or sample indexes for an atom. @param {object} p */
export const statesOf = (p) => (p.level === 'atom' ? (p.samples ?? []).map((_, i) => i) : p.states ?? []);

/**
 * Every cell of every piece, one row per piece in catalogue order.
 * @param {Record<string, object>} [catalog]
 * @param {{mockData?: (s: string) => object}} [env]
 * @returns {{id: string, level: string, title: string, cells: {variant: string, state: string|number, status: string, score: number, words: string, checks: object[]}[]}[]}
 */
export function healthAll(catalog = CATALOG, env = {}) {
  return Object.values(catalog).map((p) => ({
    id: p.id,
    level: p.level,
    title: p.title,
    cells: Object.keys(p.variants).flatMap((variant) => statesOf(p).map((state) => ({ variant, state, ...healthOf(p.id, variant, state, { ...env, catalog }) }))),
  }));
}

/** Cell counts by status. @param {ReturnType<typeof healthAll>} rows */
export function healthCounts(rows) {
  const n = { cells: 0, ok: 0, warn: 0, fail: 0 };
  for (const r of rows) for (const c of r.cells) { n.cells++; n[c.status]++; }
  return n;
}

/** A cell's state as people read it. */
const stateLabel = (state, labels) => (typeof state === 'number' ? `sample ${state + 1}` : labels[state] ?? state);

/**
 * One fact per line, for agents reading text: one line per cell, then the
 * counts. @param {ReturnType<typeof healthAll>} rows
 */
export function healthText(rows) {
  const lines = rows.flatMap((r) => r.cells.map((c) => `cell: ${r.id} ${c.variant} ${typeof c.state === 'number' ? `sample-${c.state + 1}` : c.state}: ${c.status} ${c.score}%${c.status === 'ok' ? '' : `; ${c.words}`}`));
  const n = healthCounts(rows);
  return [...lines, `cells: ${n.cells} (ok ${n.ok}, warn ${n.warn}, fail ${n.fail})`].join('\n');
}

/**
 * The gallery's Health section: one row per piece, one cell per variant and
 * state. Each cell shows its status in words (never colour alone) and opens
 * to every check's words. Status colours come from parts.css by job. Cells
 * carry data-cell ("id|variant|state"), not data-part, so an agent reading
 * the page never mistakes a health cell for the part itself.
 * @param {ReturnType<typeof healthAll>} rows
 * @param {Record<string, string>} [labels] state captions (MOCK_LABELS)
 */
export function healthHtml(rows, labels = {}) {
  const n = healthCounts(rows);
  const cell = (r, c) => `<li><details class="hl-cell" data-status="${c.status}" data-cell="${esc(`${r.id}|${c.variant}|${c.state}`)}"><summary><span class="hl-where">${esc(c.variant)} · ${esc(stateLabel(c.state, labels))}</span><span class="hl-word">${esc(c.words)}</span></summary><ul class="hl-checks">${c.checks.map((k) => `<li data-ok="${k.ok}"><b>${esc(k.id)}</b> ${esc(k.words)}</li>`).join('')}</ul></details></li>`;
  const row = (r) => {
    const m = healthCounts([r]);
    const tally = m.ok === m.cells ? `all ${m.cells} ok` : `${m.ok} of ${m.cells} ok${m.warn ? `, ${m.warn} warn` : ''}${m.fail ? `, ${m.fail} fail` : ''}`;
    return `<section class="hl-row" data-row="${esc(r.id)}"><h3><a href="?only=${esc(r.id)}">${esc(r.title)}</a> <span class="hl-tally">${esc(r.id)} · ${tally}</span></h3><ul class="hl-cells">${r.cells.map((c) => cell(r, c)).join('')}</ul></section>`;
  };
  return `<h2 class="gal-level" id="health">Health</h2>
<p>Every piece in every variant and state, checked from its drawing: it draws, shows something, names itself, says each state in words, writes no colour, and reads only the data it declares. ${n.cells} cells: ${n.ok} ok, ${n.warn} warn, ${n.fail} fail. Tap a cell for each check. Contrast is checked per colour in <a href="?colours#colour-jobs">Colour jobs</a>; these checks read the drawing, which is the same by day and night. Agents: <code>npm run parts:health</code>.</p>
${rows.map(row).join('')}`;
}
