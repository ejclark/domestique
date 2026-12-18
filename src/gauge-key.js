/**
 * The gauge key: a "?" on the Focus dial that opens a plain-words map of
 * every part of it, each beside a small picture of that part in its real
 * colors. Built when opened, so it always describes the dial as it stands
 * (power leading, or heart rate leading after a tap or in a rest).
 *
 * keyRows is pure and tested; setupGaugeKey wires the button.
 */

import { ZONE_COLORS, HR_COLORS } from './ring.js';

const NAME = { hr: 'Heart rate', power: 'Power' };
const UNIT = { hr: 'bpm', power: 'watts' };

/**
 * The key's rows for the dial as it stands.
 * @param {'hr'|'power'} lead the metric on the big dial
 * @returns {{pic: string, title: string, text: string}[]}
 *   pic names the picture to draw (zones-outer, target, zones-inner,
 *   cadence, next, gap); title and text are what it means.
 */
export function keyRows(lead) {
  const second = lead === 'power' ? 'hr' : 'power';
  const n = { hr: 5, power: 7 };
  return [
    { pic: 'zones-outer', title: `${NAME[lead]} now`, text: `The big number and the needle. The outer ring is ${NAME[lead].toLowerCase()} zones 1 to ${n[lead]}; the figures around it are ${UNIT[lead]}.` },
    { pic: 'target', title: 'Your target', text: 'The lime brackets on the ring, with the range written under the number.' },
    { pic: 'gap', title: 'On target?', text: 'A check when you are in range; otherwise an arrow and how far to go.' },
    { pic: 'zones-inner', title: NAME[second], text: `The inner ring is ${NAME[second].toLowerCase()} zones 1 to ${n[second]}. Its number sits at the ring's left end.` },
    { pic: 'cadence', title: 'Cadence', text: 'At the right end, in rpm. It turns green from 80 to 95.' },
    { pic: 'next', title: 'Coming up', text: "A dotted arc shows the next step's target just before it starts. The time left is on the workout strip above." },
  ];
}

/** A small picture of one part of the dial, in the dial's own colors. */
function pic(kind, lead) {
  const outer = lead === 'power' ? ZONE_COLORS : HR_COLORS;
  const inner = lead === 'power' ? HR_COLORS : ZONE_COLORS;
  const strip = (colors, h) => colors.map((c, i) => `<rect x="${2 + (i * 36) / colors.length}" y="${12 - h / 2}" width="${36 / colors.length - 1}" height="${h}" fill="${c}"/>`).join('');
  const art = {
    'zones-outer': `${strip(outer, 5)}<path d="M24 3v18" stroke="var(--strong)" stroke-width="2.4" stroke-linecap="round"/>`,
    target: '<rect x="2" y="9" width="36" height="6" fill="var(--track)"/><rect x="14" y="9" width="12" height="6" fill="var(--ok)" opacity=".35"/><path d="M14 4v16M26 4v16" stroke="var(--ok)" stroke-width="2.4" stroke-linecap="round"/>',
    gap: '<rect x="4" y="5" width="32" height="14" rx="7" fill="var(--ok)"/><path d="M15 12l4 4 7-8" stroke="var(--bg)" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    'zones-inner': strip(inner, 3),
    cadence: '<text x="20" y="16" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ok)">rpm</text>',
    next: '<path d="M3 16 Q20 2 37 16" stroke="var(--text)" stroke-width="2.4" fill="none" stroke-dasharray="2 4" stroke-linecap="round"/>',
  };
  return `<svg viewBox="0 0 40 24" aria-hidden="true">${art[kind]}</svg>`;
}

/** Fill the key for the dial as it stands. */
function fill(box) {
  const lead = document.querySelector('.tile.is-hero')?.id === 'tile-hr' ? 'hr' : 'power';
  box.innerHTML = `<ul>${keyRows(lead)
    .map((r) => `<li>${pic(r.pic, lead)}<p><b>${r.title}</b> ${r.text}</p></li>`)
    .join('')}</ul><p class="gk-tip">Tap the dial to swap heart rate and power. Tap here to close.</p>`;
}

/** Wire the "?" button and the key (tap anywhere on the key to close it). */
export function setupGaugeKey() {
  const btn = document.getElementById('key-btn');
  const box = document.getElementById('gauge-key');
  if (!btn || !box) return;
  const show = (on) => {
    if (on) fill(box);
    box.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
  };
  btn.addEventListener('click', () => show(box.hidden));
  box.addEventListener('click', () => show(false));
}

if (globalThis.document?.getElementById('key-btn')) setupGaugeKey();
