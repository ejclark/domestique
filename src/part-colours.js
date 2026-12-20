/**
 * The "Colour jobs" section of the parts gallery (parts.html): every theme
 * token as a swatch with its name, its job in words and, for colours drawn as
 * text or a mark, a sample on each surface it must read on with the contrast
 * ratio, for the theme the page is in (?theme=day|night). The human twin of
 * `npm run parts:tokens`; both read src/tokens.js.
 *
 * colourJobsHtml is pure (test/parts/tokens.test.js); swatches paint with
 * var(--token) in inline custom properties, so the page shows the live colour
 * and parts.css stays tokens-only.
 */
import { KINDS } from './tokens.js';
import { esc } from './part-atoms.js';

const KIND_TITLES = {
  surface: 'Surfaces',
  ink: 'Ink',
  'on-fill': 'Ink on a fill',
  status: 'Status',
  line: 'Lines',
  zone: 'Zone fills',
  'zone-ink': 'Zone words',
  metric: 'Metrics',
  mark: 'Brand marks',
  mood: 'Product-line moods',
  effect: 'Effects',
  font: 'Fonts',
};

/** The swatch for one token: a font sample, a shadow or glow, or a colour block. */
function swatch(t) {
  if (t.kind === 'font') return `<span class="cj-sw cj-sw-font" style="--cj-font: var(--${esc(t.name)})" aria-hidden="true">Aa 123</span>`;
  if (t.name === 'shadow') return '<span class="cj-sw cj-sw-shadow" aria-hidden="true"></span>';
  if (t.name.startsWith('glow-')) return `<span class="cj-sw cj-sw-glow" style="--cj-sw: var(--${esc(t.name)})" aria-hidden="true"></span>`;
  return `<span class="cj-sw" style="--cj-sw: var(--${esc(t.name)})" aria-hidden="true"></span>`;
}

/** One pair line: a sample of the token on its surface, the ratio and the verdict in words. */
function pairLine(t, p) {
  const sample = p.as === 'text'
    ? `<span class="cj-sample" style="--cj-fg: var(--${esc(t.name)}); --cj-bg: var(--${esc(p.on)})" aria-hidden="true">Aa</span>`
    : `<span class="cj-sample cj-sample-mark" style="--cj-fg: var(--${esc(t.name)}); --cj-bg: var(--${esc(p.on)})" aria-hidden="true"><i></i></span>`;
  const verdict = p.ok ? 'reads' : p.known ? 'known gap' : 'too faint';
  const why = !p.ok && p.known ? `<span class="cj-known">${esc(p.known)}</span>` : '';
  return `<li data-ok="${p.ok}">${sample}<span>${p.as === 'text' ? 'Text' : 'Mark'} on <b>--${esc(p.on)}</b>: ${p.ratio == null ? 'n/a' : `${p.ratio.toFixed(2)}:1`}, needs ${p.need}:1, ${verdict}.${why}</span></li>`;
}

/**
 * The same query string with only `theme` swapped, so the other-theme link
 * keeps ?colours and any other option.
 * @param {string} search @param {'night'|'day'} theme @returns {string}
 */
export function withTheme(search, theme) {
  const q = new URLSearchParams(search);
  q.set('theme', theme);
  return `?${q.toString().replace(/=(&|$)/g, '$1')}`;
}

/**
 * The section's HTML for one theme.
 * @param {ReturnType<typeof import('./tokens.js').tokenTable>} rows tokenTable(theme.css)
 * @param {'night'|'day'} theme the theme the page is drawn in
 * @param {string} [search] the page's query string, kept by the other-theme link
 */
export function colourJobsHtml(rows, theme, search = '') {
  const other = theme === 'day' ? 'night' : 'day';
  const kinds = Object.keys(KINDS).filter((k) => rows.some((t) => t.kind === k));
  const gaps = rows.flatMap((t) => t.pairs.filter((p) => p.theme === theme && !p.ok)).length;
  const groups = kinds.map((k) => {
    const items = rows.filter((t) => t.kind === k).map((t) => {
      const pairs = t.pairs.filter((p) => p.theme === theme);
      return `<li class="cj-tok" id="tok-${esc(t.name)}" data-kind="${esc(k)}">${swatch(t)}<div class="cj-body"><p class="cj-head"><b>--${esc(t.name)}</b> <code>${esc(t[theme] ?? '')}</code></p><p class="cj-job">${esc(t.job)}</p>${pairs.length ? `<ul class="cj-pairs">${pairs.map((p) => pairLine(t, p)).join('')}</ul>` : ''}</div></li>`;
    }).join('');
    return `<section class="cj-kind"><h3>${esc(KIND_TITLES[k] ?? k)}</h3><p class="cj-kjob">${esc(KINDS[k])}</p><ul class="cj-list">${items}</ul></section>`;
  }).join('');
  return `<h2 class="gal-level" id="colour-jobs">Colour jobs</h2>
<p>Every colour in Domestique has one job. Pick a colour by what it is for, not by how it looks: each swatch says its job, and text colours show the surface they read on with their contrast (4.5:1 for text, 3:1 for a mark). Showing ${theme}; <a href="${esc(withTheme(search, other))}#colour-jobs">see ${other}</a>. ${rows.length} tokens, ${gaps ? `${gaps} known gap${gaps === 1 ? '' : 's'} by ${theme}` : `every pair reads by ${theme}`}. Agents: <code>npm run parts:tokens</code>.</p>
${groups}`;
}
