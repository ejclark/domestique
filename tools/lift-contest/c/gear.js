/** The dumbbells themselves, drawn like the figure: a small fixed one, or a big one with a dial that shows the number to set. */
const DRAW = {
  fixed: () => `
    <rect x="30" y="22" width="30" height="7" rx="3.5"/>
    <path d="M14 13l5-4h9l5 4v25l-5 4h-9l-5-4zM57 13l5-4h9l5 4v25l-5 4h-9l-5-4z"/>`,
  dials: (n) => `
    <rect x="42" y="30" width="36" height="8" rx="4"/>
    ${[[10, 12, 44], [18, 7, 54], [26, 3, 62], [34, 3, 62]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="6.5" height="${h}" rx="3"/><rect x="${113.5 - x}" y="${y}" width="6.5" height="${h}" rx="3"/>`).join('')}
    ${n == null ? '' : `<g transform="translate(60 34)"><circle r="19" class="dial"/>${Array.from({ length: 24 }, (_, k) => `<path class="tick" transform="rotate(${k * 15})" d="M0 -16.5v${k % 6 ? 2 : 3.5}"/>`).join('')}<text y="6" text-anchor="middle">${n}</text></g>`}`,
};
export function gear(pair, weight) {
  const one = DRAW[pair] ?? DRAW.fixed;
  return `<svg class="kit" viewBox="0 0 150 80" role="img" aria-label="Two dumbbells, ${weight} lb each"><g class="far" transform="translate(30 0)">${one(null)}</g><g transform="translate(0 14)">${one(weight)}</g></svg>`;
}
