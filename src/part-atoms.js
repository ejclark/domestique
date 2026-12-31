/**
 * Atoms: the smallest marks, drawn from explicit arguments (no data reads).
 * Gauges draw them through ctx.atom, so a pick of one shows on every gauge at
 * once. Parts contract and levels: src/parts.js. Colour: classes in parts.css, theme tokens only.
 *
 * Shared helpers (esc, fmt) are exported for the other part modules.
 */

/** Escape text for HTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * A number for display: a dash when there is no reading (a zero would
 * claim the rider made no power; LESSONS "Missing read as zero").
 * @param {number|null|undefined} v @returns {string}
 */
export function fmt(v) {
  if (!Number.isFinite(v)) return '–';
  return Math.abs(v) < 10 && !Number.isInteger(v) ? v.toFixed(1) : String(Math.round(v));
}

/** How much, and in what unit. */
export const NUMBER = {
  id: 'atom.number',
  level: 'atom',
  title: 'Number',
  question: 'How much, and in what unit?',
  default: 'inline',
  variants: {
    inline: {
      render: ({ value, unit, m = 'plain', size = 'big', text }) => `<span class="pt-number pt-${size}" data-m="${esc(m)}"><b>${text != null ? esc(text) : fmt(value)}</b><small>${esc(unit)}</small></span>`,
    },
    stacked: {
      render: ({ value, unit, m = 'plain', size = 'big', text }) => `<span class="pt-number pt-stacked pt-${size}" data-m="${esc(m)}"><b>${text != null ? esc(text) : fmt(value)}</b><small>${esc(unit)}</small></span>`,
    },
  },
};

/** Where it stands, in a word. */
export const STATE = {
  id: 'atom.state',
  level: 'atom',
  title: 'State word',
  question: 'Am I where I should be?',
  default: 'chip',
  variants: {
    chip: { render: ({ state, words }) => (words ? `<span class="pt-state pt-chip" data-state="${esc(state)}">${esc(words)}</span>` : '') },
    text: { render: ({ state, words }) => (words ? `<span class="pt-state pt-text" data-state="${esc(state)}">${esc(words)}</span>` : '') },
    dot: { render: ({ state, words }) => (words ? `<span class="pt-state pt-dot" data-state="${esc(state)}"><i aria-hidden="true"></i>${esc(words)}</span>` : '') },
  },
};
