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
 *
 * galleryHtml is pure (test/parts/page.test.js); the rest wires the DOM.
 */
import { CATALOG, draw } from './part-catalog.js';
import { LEVELS, DATA, readsOf } from './parts.js';
import { esc } from './part-atoms.js';
import { mockData, MOCK_LABELS } from './part-mock.js';
import { load, save, withPick, encode, decode } from './part-picks.js';

const LEVEL_NAMES = { atom: 'Atoms: single marks', gauge: 'Gauges: one metric and its band', cluster: 'Clusters: one subsystem', screen: 'Screens: assembled from your picks' };

/**
 * The options from a query string.
 * @param {string} search location.search
 */
export function readOptions(search) {
  const q = new URLSearchParams(search);
  const list = (k) => (q.get(k) ? q.get(k).split(',').map((s) => s.trim()).filter(Boolean) : null);
  return { only: list('only'), level: q.get('level'), states: list('states'), picks: q.get('picks'), bare: q.has('bare'), variants: list('variants') };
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
    return `${heading}<section class="gal-piece" id="${esc(p.id)}"><h2>${esc(p.title)}</h2><p class="gal-q">${esc(p.question)}</p>${chips}<div class="gal-cols">${cols}</div></section>`;
  }).join('');
}

/** Wire the page. */
function main() {
  const opts = readOptions(location.search);
  const fromUrl = opts.picks !== null;
  let picks = fromUrl ? decode(opts.picks, CATALOG) : load(localStorage, CATALOG);
  const $ = (id) => document.getElementById(id);
  document.body.classList.toggle('gal-bare', opts.bare);
  const bar = () => {
    const n = Object.keys(picks).length;
    $('bar').innerHTML = `<button type="button" id="copy">Copy my picks (${n})</button><button type="button" id="reset"${n ? '' : ' disabled'}>Back to defaults</button><span class="gal-copied" id="copied" aria-live="polite">${fromUrl ? 'Showing picks from the link; Pick saves them on this phone.' : ''}</span>`;
    $('copy').onclick = async () => {
      const text = encode(picks);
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
  const paint = () => {
    const y = scrollY;
    const xs = [...document.querySelectorAll('.gal-cols')].map((el) => [el.closest('.gal-piece').id, el.scrollLeft]);
    $('gallery').innerHTML = galleryHtml(opts, picks);
    for (const [id, x] of xs) {
      const el = document.getElementById(id)?.querySelector('.gal-cols');
      if (el) el.scrollLeft = x;
    }
    scrollTo(0, y);
    bar();
  };
  const update = (next) => {
    picks = next;
    save(localStorage, picks);
    paint();
  };
  $('gallery').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pick]');
    if (b) update(withPick(picks, b.dataset.pick, b.dataset.variant, CATALOG));
  });
  paint();
}

if (typeof document !== 'undefined') main();
