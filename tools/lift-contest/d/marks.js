/** Small drawings round the figure: dumbbells, the ring of reps, the line that is the ground and the coach's voice. No lift is named here. */

const r1 = (n) => Math.round(n * 10) / 10;

/** One dumbbell from the side, 240 x 120 round (0, 0). dials: the pair whose weight you turn; its pointer is amber while you must. */
function dumbbell(pair, weight, act) {
  if (pair === 'dials') {
    const plates = (s) => [0, 1, 2].map((k) => `<rect class="db-plate" x="${s > 0 ? 40 + k * 17 : -54 - k * 17}" y="${-52 + k * 3}" width="14" height="${104 - k * 6}" rx="5"/>`).join('');
    const ticks = Array.from({ length: 9 }, (_, k) => { const a = (-210 + k * 30) * Math.PI / 180; return `<line x1="${r1(134 + 43 * Math.cos(a))}" y1="${r1(43 * Math.sin(a))}" x2="${r1(134 + 49 * Math.cos(a))}" y2="${r1(49 * Math.sin(a))}"/>`; }).join('');
    return `<rect class="db-bar" x="-44" y="-9" width="88" height="18" rx="6"/>${plates(-1)}${plates(1)}<circle class="db-dial" cx="134" r="55"/><g class="db-ticks">${ticks}</g><path class="db-point${act ? ' act' : ''}" d="M134 -58 l-9 -15 h18z"/><text class="db-num" x="134" y="17">${weight}</text>`;
  }
  const head = (s) => `<path class="db-head" d="M${s * 40} -34 L${s * 52} -46 H${s * 104} L${s * 116} -34 V34 L${s * 104} 46 H${s * 52} L${s * 40} 34Z"/>`;
  return `<rect class="db-bar" x="-44" y="-9" width="88" height="18" rx="6"/>${head(-1)}${head(1)}<text class="db-num small" x="78" y="15">${weight}</text>`;
}

/** The change of weight as one picture: what you had, small and leaving; the pair you want, big. */
export function gearPicture(from, to) {
  const pair = (s, x, y, k, act) => `<g transform="translate(${x - 46 * k} ${y - 134 * k}) scale(${k})" class="db-far">${dumbbell(s.pair, s.weight, act)}</g><g transform="translate(${x} ${y}) scale(${k})">${dumbbell(s.pair, s.weight, act)}</g>`;
  const big = { x: 510, y: 345, k: 1.5 };
  return `<svg class="gear" viewBox="0 0 800 440" role="img" aria-label="${to.weight} lb in each hand">${from?.weight ? `<g class="db-old">${pair(from, 120, 345, 0.62)}</g><path class="db-arrow" d="M222 318 h64 m-20 -18 l20 18 l-20 18"/>` : ''}${pair(to, big.x, big.y, big.k, true)}</svg>`;
}

/** The weight for the set as a small mark with its number: a dumbbell each side of it, or nothing for no weight. */
export const weightMark = (s) => (s.weight ? `<svg class="weight" viewBox="0 0 150 44" role="img" aria-label="${s.weight} lb in each hand"><path d="M4 14v16M11 8v28M18 22h16M41 8v28M48 14v16"/><text x="62" y="33">${s.weight} lb</text></svg>` : '');

/** n segments round the sun, open at the ground. */
export function ring(n, R = 268) {
  const from = -230; const sweep = 280; const gap = Math.min(5, sweep / n / 3);
  const p = (a) => `${r1(R * Math.cos(a * Math.PI / 180))} ${r1(R * Math.sin(a * Math.PI / 180))}`;
  return Array.from({ length: n }, (_, k) => { const a = from + (sweep / n) * k + gap / 2; const b = from + (sweep / n) * (k + 1) - gap / 2; return `<path d="M${p(a)}A${R} ${R} 0 0 1 ${p(b)}"/>`; }).join('');
}

/** How open the mouth is, letter by letter: the ripple follows the very words being said. */
const loud = (c) => (/[aeiou]/i.test(c) ? 1 : /[ .,:?!]/.test(c) ? 0.08 : 0.5);
/**
 * The ground line, w wide in a box h tall. Quiet: a straight line. Speaking: it ripples at the coach's end, with the words.
 * Asked: one swell runs along it from the lifter's end to the coach's, and stays there while the coach thinks.
 */
export function linePath(w, h, { ms = 0, saying = null, asked = null } = {}) {
  const y = h / 2;
  if (!saying && asked == null) return `M0 ${y}H${w}`;
  let amp = 0; let mid = w * 0.16; let wide = w * 0.13;
  if (asked != null) {
    const k = Math.min(1, asked / 900); const ease = 1 - (1 - k) ** 3;
    mid = w * (0.8 - 0.64 * ease); wide = w * 0.05; amp = 0.55 + 0.25 * Math.sin(ms / 260);
  } else {
    const t = saying.k * saying.text.length;
    for (let d = -1; d <= 1; d++) amp += loud(saying.text[Math.floor(t) + d] ?? ' ') * (d ? 0.25 : 0.5);
  }
  const pts = [];
  for (let k = 0; k <= 150; k++) {
    const x = (w * k) / 150;
    const hump = Math.exp(-(((x - mid) / wide) ** 2) * 1.6);
    const wave = asked != null ? 1 : Math.sin(x / (w * 0.011) - ms / 70) * 0.62 + Math.sin(x / (w * 0.0068) + ms / 95) * 0.38;
    pts.push(`${r1(x)} ${r1(y - hump * amp * wave * y * 0.9)}`);
  }
  return `M${pts.join('L')}`;
}

/** One microphone, on or off by its shape: open, or struck through. */
export const micIcon = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>${on ? '' : '<path class="cut" d="M4 4l16 16"/><path d="M4 4l16 16"/>'}</svg>`;

/** Pictures in a row, cropped to the same frame: as big as the widest pose allows, each in the middle of its own. */
export function fit(svgs) {
  const all = [...svgs].map((s) => [s, s.getBBox()]);
  const w = Math.max(...all.map(([, b]) => b.width)) + 10;
  const top = Math.min(...all.map(([, b]) => b.y)) - 6;
  for (const [s, b] of all) s.setAttribute('viewBox', `${r1(b.x + b.width / 2 - w / 2)} ${r1(top)} ${r1(w)} ${r1(182 - top)}`);
}
