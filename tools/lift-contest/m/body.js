/**
 * What stands on the line: the figure in the smallest frame that holds the whole lift, the marks its guidelines ask for,
 * and the tally at the end. No lift is named here: a mark comes from a guideline's own words.
 */
import { figure } from '../core.js';
import { moveFor } from '../../../src/strength/technique.js';
import { jointsOf, toCard, setupCards } from '../../../src/strength/card.js';

/** A guideline's words to the mark that shows it. depth = the move's own line; ring = round a joint; plumb = straight up from a joint. */
const MARKS = [
  [/heels?\b/i, { ring: 'heel' }],
  [/level|\blower\b/i, { depth: true }],
  [/over your shoulders/i, { plumb: 'shoulder' }],
];
/** The marks of one or more guidelines, as one set. */
export const marksOf = (...says) => Object.assign({}, ...says.map((s) => MARKS.find(([re]) => re.test(s))?.[1]));

/** Where to draw a still: at the start of a rep the card's own arrow says "go down", which isn't what the still asks. */
export const placeOf = (still) => (still.hold?.t === 0 ? 0 : still.at);

/** The move's own pictures of getting into place, in order, or none when it has one set-up card. The last card is the start itself. */
export const wayIn = (ex) => setupCards(moveFor(ex)).slice(0, -1);

const r1 = (n) => Math.round(n * 10) / 10;
function overlay(ex, at, m) {
  const move = moveFor(ex);
  const j = jointsOf(move, at);
  const p = (name) => toCard(move, j.near?.[name] ?? j[name]).map(r1);
  let out = '';
  if (m.ring) { const [x, y] = p(m.ring); out += `<circle class="mk ring" cx="${x + 2}" cy="${y - 3}" r="12.5"/>`; }
  if (m.plumb) { const [x, y] = p(m.plumb); out += `<path class="mk" stroke-dasharray="5 3" d="M${x} ${y - 14}V${y - 76}"/>`; }
  return out;
}

/** The smallest frame that holds a lift in every place it can be. */
const frames = {};
export function frameOf(ex, stills) {
  if (frames[ex]) return frames[ex];
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:200px';
  document.body.append(probe);
  let [l, t, r, b] = [200, 200, 0, 0];
  for (const at of [0, 0.25, 0.5, 0.75, 1, ...wayIn(ex), ...stills.map((s) => s.at)]) {
    probe.innerHTML = figure(ex, at, { floor: false });
    for (const el of probe.querySelectorAll('svg > *')) {
      if (/--bg/.test(el.getAttribute('stroke') + el.getAttribute('fill'))) continue; // the dark edge round a limb is no part of the body
      const x = el.getBBox(); const w = el.tagName === 'circle' ? 0 : (parseFloat(el.getAttribute('stroke-width')) || 0) / 2;
      l = Math.min(l, x.x - w); t = Math.min(t, x.y - w); r = Math.max(r, x.x + x.width + w); b = Math.max(b, x.y + x.height + w);
    }
  }
  probe.remove();
  return (frames[ex] = { x: r1(l - 1), y: r1(t - 1), w: r1(r - l + 2), h: r1(b - t + 1) });
}

/** The figure at a place, with its marks or none. */
export function bodyAt(ex, at, f, marks = null) {
  return figure(ex, at, { floor: false, marks: Boolean(marks?.depth) })
    .replace(/viewBox="[^"]*"/, `viewBox="${f.x} ${f.y} ${f.w} ${f.h}"`)
    .replace('</svg>', `${marks ? overlay(ex, at, marks) : ''}</svg>`);
}

const PITCH = 24;
/** A set as chalk on a wall: a stroke a rep, one long stroke through it when every rep was done. */
export function tally(reps, of, seed) {
  const wob = (k, s) => Math.sin(k * 12.9898 + s * 78.233 + seed * 37.7) * 0.5;
  const w = of * PITCH;
  const stroke = (k) => {
    const x = PITCH / 2 + k * PITCH + wob(k, 1) * 4; const lean = 4 + wob(k, 2) * 5;
    const [a, b] = [6 + wob(k, 3) * 5, 56 + wob(k, 4) * 5];
    return `<path class="${k < reps ? 'did' : 'not'}" d="M${r1(x + lean / 2 - 2.4)} ${r1(a)}Q${r1(x + lean / 4 - 0.6)} ${r1((a + b) / 2 - 8)} ${r1(x - lean / 2 - 0.9)} ${r1(b)}L${r1(x - lean / 2 + 1.1)} ${r1(b - 1)}Q${r1(x + lean / 4 + 4.2)} ${r1((a + b) / 2 - 8)} ${r1(x + lean / 2 + 3)} ${r1(a + 1.5)}Z"/>`;
  };
  const cut = reps >= of ? `<path class="cut" d="M-7 ${r1(38 + wob(1, 5) * 6)}Q${w / 2} ${r1(26 + wob(2, 5) * 8)} ${w + 6} ${r1(24 + wob(3, 5) * 6)}L${w + 5} ${r1(26.4 + wob(3, 5) * 6)}Q${w / 2} ${r1(33 + wob(2, 5) * 8)} -6 ${r1(42 + wob(1, 5) * 6)}Z"/>` : '';
  return `<svg class="tally" viewBox="-8 0 ${w + 16} 62" style="--w:${w + 16}" role="img" aria-label="${reps} of ${of} reps">${Array.from({ length: of }, (_, k) => stroke(k)).join('')}${cut}</svg>`;
}
