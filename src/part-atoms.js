/**
 * Atoms: the smallest marks, drawn from explicit arguments (no data reads).
 * Gauges draw them through ctx.atom, so the rider's pick of, say, a state
 * chip over a state dot shows on every gauge at once. Parts contract and
 * levels: src/parts.js. Colour: classes in parts.css, theme tokens only.
 *
 * Shared helpers (esc, fmt) are exported for the other part modules.
 */

import { action } from './part-action.js';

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

/** Sample arguments the gallery draws each atom with. */
const STATES = [
  { state: 'on', words: 'on target' },
  { state: 'under', words: '18 W under' },
  { state: 'over', words: '12 W over' },
  { state: 'missing', words: 'no reading' },
  { state: 'lost', words: 'no power reading' },
];

/** @type {Record<string, object>} */
export const ATOMS = {
  'atom.number': {
    id: 'atom.number',
    level: 'atom',
    fidelity: 'standard',
    title: 'Number',
    question: 'How much, and in what unit?',
    default: 'inline',
    samples: [{ value: 192, unit: 'W', m: 'power' }, { value: 148, unit: 'bpm', m: 'hr' }, { value: 7.4, unit: 'h', m: 'plain' }, { value: null, unit: 'W', m: 'power' }],
    variants: {
      inline: {
        label: 'Unit beside',
        render: ({ value, unit, m = 'plain', size = 'big', text }) => `<span class="pt-number pt-${size}" data-m="${esc(m)}"><b>${text != null ? esc(text) : fmt(value)}</b><small>${esc(unit)}</small></span>`,
      },
      stacked: {
        label: 'Unit under',
        render: ({ value, unit, m = 'plain', size = 'big', text }) => `<span class="pt-number pt-stacked pt-${size}" data-m="${esc(m)}"><b>${text != null ? esc(text) : fmt(value)}</b><small>${esc(unit)}</small></span>`,
      },
    },
  },
  'atom.state': {
    id: 'atom.state',
    level: 'atom',
    fidelity: 'standard',
    title: 'State word',
    question: 'Am I where I should be?',
    default: 'chip',
    samples: STATES,
    variants: {
      chip: { label: 'Filled chip', render: ({ state, words }) => (words ? `<span class="pt-state pt-chip" data-state="${esc(state)}">${esc(words)}</span>` : '') },
      text: { label: 'Coloured words', render: ({ state, words }) => (words ? `<span class="pt-state pt-text" data-state="${esc(state)}">${esc(words)}</span>` : '') },
      dot: { label: 'Dot and words', render: ({ state, words }) => (words ? `<span class="pt-state pt-dot" data-state="${esc(state)}"><i aria-hidden="true"></i>${esc(words)}</span>` : '') },
    },
  },
  'atom.trend': {
    id: 'atom.trend',
    level: 'atom',
    fidelity: 'standard',
    title: 'Trend',
    question: 'Which way is it going?',
    default: 'none',
    samples: [{ delta: 14, unit: 'W', over: '10 s' }, { delta: -6, unit: 'bpm', over: '30 s' }, { delta: 0, unit: 'W', over: '10 s' }, { delta: null, unit: 'W', over: '10 s' }],
    variants: {
      none: {
        // Blind round 1 (Dec 19): 4 of 4 riders read "▲ 4 W" as an order or a
        // second gap ("add 4?", "9 or 17?"). Off by default; a pick brings it back.
        label: 'Hidden',
        render: () => '',
      },
      arrow: {
        label: 'Arrow and amount',
        render: ({ delta, unit }) => (Number.isFinite(delta) ? `<span class="pt-trend">${delta > 0 ? '▲' : delta < 0 ? '▼' : '▶'} ${fmt(Math.abs(delta))} ${esc(unit)}</span>` : ''),
      },
      words: {
        label: 'Words',
        render: ({ delta, unit, over }) => (Number.isFinite(delta) ? `<span class="pt-trend">${delta > 0 ? `up ${fmt(delta)} ${esc(unit)}` : delta < 0 ? `down ${fmt(-delta)} ${esc(unit)}` : 'steady'} in ${esc(over)}</span>` : ''),
      },
    },
  },
  'atom.source': {
    id: 'atom.source',
    level: 'atom',
    fidelity: 'standard',
    title: 'Source',
    question: 'Where did this number come from?',
    default: 'tag',
    samples: [{ name: 'Garmin' }, { name: 'intervals.icu' }, { name: null }],
    variants: {
      tag: { label: 'Tag', render: ({ name }) => (name ? `<span class="pt-source">from ${esc(name)}</span>` : '<span class="pt-source">source unknown</span>') },
      line: { label: 'Footnote', render: ({ name }) => `<span class="pt-source pt-line">${name ? `Source: ${esc(name)}` : 'Source unknown'}</span>` },
    },
  },
  'atom.action': {
    id: 'atom.action',
    level: 'atom',
    fidelity: 'standard',
    title: 'Button with words',
    question: 'What happens when I press this?',
    default: 'words',
    samples: [{ words: 'Try again', does: 'run' }, { words: 'Back', does: 'open', disabled: true }],
    variants: {
      words: { label: 'Words', render: ({ words, does, disabled = false }) => action(esc(words), { does, type: 'button', disabled }) },
    },
  },
};
