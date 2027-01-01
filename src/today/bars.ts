/** Numbers over time as bars, the newest at the right and lit: how does this one compare? '' with fewer than three to compare. */
export function barsSvg(values, label) {
  if (values.filter((v) => v > 0).length < 3) return '';
  const top = Math.max(...values);
  const w = 400 / values.length;
  const bars = values.map((v, i) => (v > 0 ? `<rect data-kind="${i === values.length - 1 ? 'work' : 'rest'}" x="${(i * w + 2).toFixed(1)}" y="${(200 - (v / top) * 196).toFixed(1)}" width="${(w - 4).toFixed(1)}" height="${((v / top) * 196).toFixed(1)}" rx="4"/>` : ''));
  return `<svg class="td-shape" viewBox="0 0 400 200" preserveAspectRatio="none" role="img" aria-label="${label}">${bars.join('')}</svg>`;
}
