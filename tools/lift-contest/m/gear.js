/** The dumbbells: what you had, small and on its way out; the pair to fetch, big, each with its own dial showing the number to set. */
const DRAW = {
  fixed: (n) => `<rect x="-44" y="-9" width="88" height="18" rx="6"/>${[-1, 1].map((s) => `<path d="M${s * 40} -34L${s * 52} -46H${s * 104}L${s * 116} -34V34L${s * 104} 46H${s * 52}L${s * 40} 34Z"/>`).join('')}<text class="cut" x="78" y="17">${n}</text>`,
  dials: (n) => `<rect x="-44" y="-9" width="88" height="18" rx="6"/>${[-1, 1].map((s) => [0, 1, 2].map((k) => `<rect x="${s > 0 ? 40 + k * 17 : -54 - k * 17}" y="${-52 + k * 3}" width="14" height="${104 - k * 6}" rx="5"/>`).join('')).join('')}<circle class="dial" cx="134" r="55"/>${Array.from({ length: 24 }, (_, k) => `<path class="tick" transform="translate(134 0) rotate(${k * 15})" d="M0 -48v${k % 6 ? 5 : 9}"/>`).join('')}<path class="point" d="M134 -57l-10 -16h20z"/><text x="134" y="18">${n}</text>`,
};
const one = (s, x, y, k, cls = '') => `<g class="${cls}" transform="translate(${x} ${y}) scale(${k})">${(DRAW[s.pair] ?? DRAW.fixed)(s.weight)}</g>`;
export function swap(from, to) {
  const old = from?.weight ? `<g class="old">${one(from, 74, 296, 0.52)}${one(from, 74, 364, 0.52)}</g><path class="arrow" d="M166 330h62m-22 -20l22 20l-22 20"/>` : '';
  return `<svg class="kit" viewBox="${old ? 0 : 230} 0 ${old ? 640 : 410} 432" preserveAspectRatio="xMaxYMax meet" role="img" aria-label="Two dumbbells, ${to.weight} lb each">${old}${one(to, 380, 128, 1.36)}${one(to, 380, 352, 1.36)}</svg>`;
}
