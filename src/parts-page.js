/**
 * The parts gallery (parts.html): every piece of the catalog, its variants
 * side by side in each mock state, a Pick button per variant, and the
 * rider's picks kept on the phone and copied out as one line.
 *
 * URL options, for screenshots and links:
 *   ?only=gauge.power,cluster.effort-now  just those pieces
 *   ?level=gauge                         one level
 *   ?states=on,missing                   fewer mock states
 *   ?picks=<json>                        start from these picks (not saved)
 *   ?theme=day|night                     (read by parts.html)
 *   ?bare                                pieces only, no intro (pictures)
 *   ?variants=bar,arc                    only those variant columns
 *   ?colours                             only the Colour jobs section
 *   ?health                              only the Health section (src/part-health.js)
 *
 * galleryHtml is pure (test/parts/page.test.js); the rest wires the DOM.
 */
import { CATALOG, draw } from './part-catalog.js';
import { LEVELS, DATA, readsOf, cleanView, fits } from './parts.js';
import { esc } from './part-atoms.js';
import { mockData, MOCK_LABELS } from './part-mock.js';
import { load, save, withPick, encode, decodeAll, loadViews, saveViews } from './part-picks.js';
import { tokenTable } from './tokens.js';
import { colourJobsHtml } from './part-colours.js';
import { usesAll, usedIn } from './part-tree.js';
import { healthAll, healthHtml } from './part-health.js';
import { phone } from './saved.js';
import { action } from './part-action.js';

let tree;
/**
 * What each piece draws and what draws it, worked out once (src/part-tree.js).
 * It draws every piece again, so the page works it out after first paint
 * (fillTrees) and the gallery leaves the rows empty until then.
 */
function composition() {
  if (!tree) { const uses = usesAll(CATALOG, mockData); tree = { uses, usedIn: usedIn(uses) }; }
  return tree;
}

/**
 * The "Built from" and "Used in" lines: each piece a link to its own
 * section, so a person walks the composition the way an agent reads it.
 * @param {string} id @returns {string}
 */
export function compositionHtml(id) {
  const { uses, usedIn: by } = composition();
  const row = (label, ids) => (ids?.length ? `<p class="gal-tree"><span>${label}</span>${ids.map((k) => `<a href="#${esc(k)}">${esc(CATALOG[k]?.title ?? k)}</a>`).join('')}</p>` : '');
  return row('Built from', uses[id]) + row('Used in', by[id]);
}

const LEVEL_NAMES = {
  atom: 'Atoms: single marks',
  molecule: 'Molecules: one metric and its band',
  organism: 'Organisms: one subsystem, from gauges or drawn whole',
  template: 'Templates: layouts with open spaces',
  page: 'Pages: curated screens, built from your picks',
};
const LINES = { ride: 'Ride', recovery: 'Recovery', strength: 'Strength', fuel: 'Fuel', team: 'Team', base: 'Shared' };

/**
 * The options from a query string.
 * @param {string} search location.search
 */
export function readOptions(search) {
  const q = new URLSearchParams(search);
  const list = (k) => (q.get(k) ? q.get(k).split(',').map((s) => s.trim()).filter(Boolean) : null);
  return { only: list('only'), level: q.get('level'), states: list('states'), picks: q.get('picks'), bare: q.has('bare'), variants: list('variants'), colours: q.has('colours'), health: q.has('health') };
}

/** The pieces to show, in level order. */
export function piecesFor({ only, level } = {}) {
  return LEVELS.flatMap((l) => Object.values(CATALOG).filter((p) => p.level === l))
    .filter((p) => (!only || only.includes(p.id)) && (!level || p.level === level));
}

/** One variant column: its head, Pick button and the piece in each state. */
function column(p, name, picks, states) {
  const chosen = (picks[p.id] ?? p.default) === name;
  const badge = [name === p.default ? 'default' : '', picks[p.id] === name ? 'your pick' : ''].filter(Boolean).join(' · ');
  const head = `<div class="gal-colhead"><span><b>${esc(p.variants[name].label)}</b><span class="gal-badge">${badge || '&nbsp;'}</span></span><button type="button" data-pick="${esc(p.id)}" data-variant="${esc(name)}" aria-pressed="${chosen}">${chosen ? 'Picked' : 'Pick'}</button></div>`;
  const body = p.level === 'atom'
    ? `<div class="gal-atom">${p.samples.map((s) => draw(p.id, s, { picks, variant: name })).join('')}</div>`
    : (states ? p.states.filter((s) => states.includes(s)) : p.states).map((s) => `<p class="gal-state">${esc(MOCK_LABELS[s] ?? s)}</p>${draw(p.id, mockData(s), { picks, variant: name })}`).join('');
  return `<div class="gal-col" data-chosen="${chosen}">${head}${body}</div>`;
}

/**
 * The gallery's HTML for some pieces and picks.
 * @param {{only?: string[]|null, level?: string|null, states?: string[]|null, variants?: string[]|null}} opts
 * @param {Record<string, string>} picks
 */
export function galleryHtml(opts, picks) {
  let lastLevel = '';
  return piecesFor(opts).map((p) => {
    const heading = p.level !== lastLevel ? `<h2 class="gal-level">${LEVEL_NAMES[p.level]}</h2>` : '';
    lastLevel = p.level;
    const reads = readsOf(p, CATALOG);
    const chips = reads.length ? `<ul class="gal-reads" aria-label="Data it reads">${reads.map((k) => `<li title="${esc(DATA[k].what)} (${esc(DATA[k].unit)}), from ${esc(DATA[k].from)}">${esc(k)}</li>`).join('')}</ul>` : '';
    const cols = Object.keys(p.variants).filter((v) => !opts.variants || opts.variants.includes(v)).map((name) => column(p, name, picks, opts.states)).join('');
    const tag = ` <span class="gal-tag" data-fidelity="${p.fidelity}">${p.fidelity}${p.fidelity === 'bespoke' ? ', drawn whole' : ''}</span>`;
    return `${heading}<section class="gal-piece" id="${esc(p.id)}"><h2>${esc(p.title)}${tag}</h2><p class="gal-q">${esc(p.question)}</p><div class="gal-treebox" data-tree="${esc(p.id)}">${tree ? compositionHtml(p.id) : ''}</div>${chips}<div class="gal-cols">${cols}</div></section>`;
  }).join('');
}

/**
 * The view builder: layout choice, a picker per open space, the preview in
 * one mock state, and the saved views.
 * @param {{name: string, layout: string, fill: (string|null)[]}} draft
 * @param {Record<string, string>} picks @param {string} state @param {object[]} views
 */
export function builderHtml(draft, picks, state, views) {
  const t = CATALOG['template.view'];
  const pieces = Object.values(CATALOG).filter((p) => fits(t, p));
  const sizes = t.sizes[draft.layout];
  const options = (sel, size) => `<option value=""${sel ? '' : ' selected'}>Empty</option>${Object.entries(LINES).map(([line, label]) => {
    const here = pieces.filter((p) => (p.line ?? 'ride') === line && fits(t, p, size));
    return here.length ? `<optgroup label="${label}">${here.map((p) => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(p.title)}${p.level === 'organism' ? ' (group)' : ''}</option>`).join('')}</optgroup>` : '';
  }).join('')}`;
  const layouts = Object.entries(t.variants).map(([k, v]) => `<button type="button" data-layout="${esc(k)}" aria-pressed="${k === draft.layout}">${esc(v.label)}</button>`).join('');
  const holes = draft.fill.map((id, i) => `<label class="gal-hole">Space ${i + 1}, ${sizes[i] === 'small' ? 'small tile' : 'full width'} <select data-hole="${i}">${options(id, sizes[i])}</select></label>`).join('');
  const states = Object.entries(MOCK_LABELS).map(([k, v]) => `<button type="button" data-preview="${k}" aria-pressed="${k === state}">${esc(v)}</button>`).join('');
  const reads = readsOf(t, CATALOG, draft.fill);
  const saved = views.length ? `<ul class="gal-views">${views.map((v, i) => `<li><b>${esc(v.name)}</b> <span class="gal-badge">${esc(t.variants[v.layout].label)}</span> ${action('Open', { does: 'open', type: 'button', 'data-open': i })} ${action('Delete', { does: 'delete', type: 'button', 'data-delete': i })}</li>`).join('')}</ul>` : '<p class="gal-badge">No saved views yet.</p>';
  return `<h2 class="gal-level">Build your own view</h2>
<p>Choose a layout, then put a part in each space: a single gauge fits any space, a whole group needs a full-width one. Parts come from any product line and keep their own data and your picks.</p>
<div class="gal-bar">${layouts}</div>
<div class="gal-holes">${holes}</div>
<div class="gal-bar"><span class="gal-badge">Preview</span>${states}</div>
<div class="gal-preview">${draw('template.view', mockData(state), { picks, variant: draft.layout, opts: { fill: draft.fill } })}</div>
${reads.length ? `<ul class="gal-reads" aria-label="Data this view reads">${reads.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}
<div class="gal-bar"><label class="gal-hole">Name <input id="view-name" maxlength="40" value="${esc(draft.name)}"></label>${action('Save view', { does: 'save', type: 'button', id: 'view-save' })}</div>
${saved}`;
}

/**
 * Fill the Colour jobs section from the theme.css this page loaded (its
 * stamped href, so a deploy reads its own sheet), for the page's theme.
 * Shown on the full gallery and alone with ?colours.
 */
async function colours(opts) {
  const el = document.getElementById('colours');
  el.hidden = !(opts.colours || (!opts.only && !opts.level));
  if (el.hidden) return;
  const theme = document.documentElement.dataset.theme === 'day' ? 'day' : 'night';
  try {
    const href = document.querySelector('link[href^="theme.css"]')?.href ?? 'theme.css';
    el.innerHTML = colourJobsHtml(tokenTable(await (await fetch(href)).text()), theme, location.search);
    if (location.hash === '#colour-jobs') el.scrollIntoView();
  } catch {
    el.innerHTML = '<h2 class="gal-level">Colour jobs</h2><p>Couldn\'t read theme.css; <code>npm run parts:tokens</code> shows the same list.</p>';
  }
}

/**
 * Fill the Health section: every piece, variant and state checked from its
 * drawing. It draws every cell again, so it runs in an idle callback after
 * first paint (LESSONS: derived views render after first paint). Shown on the
 * full gallery and alone with ?health; never in pictures (?bare).
 */
function health(opts) {
  const el = document.getElementById('parts-health');
  el.hidden = opts.bare || !(opts.health || (!opts.only && !opts.level && !opts.colours));
  if (el.hidden) return;
  (window.requestIdleCallback ?? setTimeout)(() => {
    el.innerHTML = healthHtml(healthAll(CATALOG), MOCK_LABELS);
    if (location.hash === '#health') el.scrollIntoView();
  });
}

/** Fill the Built from / Used in rows once the page has painted. */
function fillTrees() {
  composition();
  for (const el of document.querySelectorAll('.gal-treebox[data-tree]')) el.innerHTML = compositionHtml(el.dataset.tree);
}

/** Wire the page. */
function main() {
  const opts = readOptions(location.search);
  const fromUrl = opts.picks !== null;
  const fromLink = fromUrl ? decodeAll(opts.picks, CATALOG) : null;
  let picks = fromLink ? fromLink.picks : load(phone, CATALOG);
  let views = fromLink?.views.length ? fromLink.views : loadViews(phone, CATALOG);
  let draft = views[0] ?? cleanView({ name: 'My view', fill: CATALOG['template.view'].demo }, CATALOG);
  let previewState = 'on';
  const showBuilder = !opts.only && !opts.level && !opts.colours && !opts.health;
  const $ = (id) => document.getElementById(id);
  document.body.classList.toggle('gal-bare', opts.bare);
  if (!opts.health) colours(opts);
  health(opts);
  const bar = () => {
    const n = Object.keys(picks).length;
    $('bar').innerHTML = `${action(`Copy my picks (${n}${views.length ? ` and ${views.length} view${views.length === 1 ? '' : 's'}` : ''})`, { does: 'send', type: 'button', id: 'copy' })}${action('Back to defaults', { does: 'delete', type: 'button', id: 'reset', disabled: !n })}<span class="gal-copied" id="copied" aria-live="polite">${fromUrl ? 'Showing picks from the link; Pick saves them on this phone.' : ''}</span>`;
    $('copy').onclick = async () => {
      const text = encode(picks, views);
      $('line').textContent = text;
      $('line').hidden = false;
      try {
        await navigator.clipboard.writeText(text);
        $('copied').textContent = 'Copied. Paste it to Claude in the Domestique channel.';
      } catch {
        $('copied').textContent = 'Copy the line below and paste it to Claude.';
      }
    };
    $('reset').onclick = () => update({});
  };
  const build = () => {
    const el = $('builder');
    el.hidden = !showBuilder;
    if (showBuilder) el.innerHTML = builderHtml(draft, picks, previewState, views);
  };
  const paint = () => {
    if (opts.colours || opts.health) return;
    const y = scrollY;
    const xs = [...document.querySelectorAll('.gal-cols')].map((el) => [el.closest('.gal-piece').id, el.scrollLeft]);
    $('gallery').innerHTML = galleryHtml(opts, picks);
    for (const [id, x] of xs) {
      const el = document.getElementById(id)?.querySelector('.gal-cols');
      if (el) el.scrollLeft = x;
    }
    scrollTo(0, y);
    bar();
    build();
    if (!tree && !opts.bare) (window.requestIdleCallback ?? setTimeout)(fillTrees); // pictures (?bare) skip the links
  };
  const update = (next) => {
    picks = next;
    save(phone, picks);
    paint();
  };
  $('builder').addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-hole]');
    if (!sel) return;
    const fill = [...draft.fill];
    fill[Number(sel.dataset.hole)] = sel.value || null;
    draft = cleanView({ ...draft, fill }, CATALOG);
    build();
  });
  $('builder').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.layout) draft = cleanView({ ...draft, layout: b.dataset.layout }, CATALOG);
    if (b.dataset.preview) previewState = b.dataset.preview;
    if (b.dataset.open) draft = views[Number(b.dataset.open)];
    if (b.dataset.delete) {
      views = views.filter((_, i) => i !== Number(b.dataset.delete));
      saveViews(phone, views);
    }
    if (b.id === 'view-save') {
      draft = cleanView({ ...draft, name: $('view-name').value.trim() || 'My view' }, CATALOG);
      views = [...views.filter((v) => v.name !== draft.name), draft].slice(-8);
      saveViews(phone, views);
    }
    paint();
  });
  $('gallery').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pick]');
    if (b) update(withPick(picks, b.dataset.pick, b.dataset.variant, CATALOG));
  });
  paint();
}

if (typeof document !== 'undefined') main();
