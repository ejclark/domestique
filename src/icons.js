/**
 * Metric icons: a picture beside each pillar so you know which number is
 * which without reading its unit.
 *
 *   heart  heart rate; beats at your actual heart rate
 *   bolt   power; still, because watts change too fast to animate honestly
 *   crank  cadence; turns at your actual cadence
 *
 * Motion carries the reading itself: a fast beat means a high heart rate,
 * a fast spin a high cadence, so the icon is a second, glanceable gauge,
 * not decoration. Both stop when the sensor has no reading, and when the
 * phone asks for reduced motion (icons.css).
 *
 * One drawing per icon, used two ways: as CSS masks (--i-heart and so on,
 * set on <html> by setupIcons) for icons beside HTML text, and as SVG
 * paths (svgIcon) inside the dial. renderIcons runs once a second from the
 * dial's render, puts the masks on <html> the first time, and sets the
 * beat and spin on <body>.
 */

/** Each icon as SVG paths on a 24 by 24 grid. */
export const ICONS = {
  heart: ['M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 5.3 3 1.7-1.9 3.2-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z'],
  bolt: ['M13.5 1.5 4 13.5h6.5L9 22.5l10.5-12.5H13z'],
  crank: ['M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12zm0 3.4a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 1 1 0-5.2z', 'M10.9 2.6h2.2v4h-2.2z', 'M8 .8h8v2.4H8z'],
  wheel: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zm0 2.4a7.6 7.6 0 1 1 0 15.2a7.6 7.6 0 1 1 0-15.2z', 'M10.9 4h2.2v16h-2.2z', 'M4 10.9h16v2.2H4z'],
};

/** The icon for each pillar. */
export const ICON_OF = { hr: 'heart', power: 'bolt', cadence: 'crank' };

const NS = 'http://www.w3.org/2000/svg';

/** An icon as a data URL, for CSS masks. */
export function iconUrl(name) {
  const paths = ICONS[name].map((d) => `<path fill-rule='evenodd' d='${d}'/>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='${NS}' viewBox='0 0 24 24'>${paths}</svg>`)}")`;
}

/**
 * Seconds per beat and per pedal turn, or null with no reading. Readings
 * are rounded to 2 so the animation isn't restarted every second by a
 * one-beat wobble.
 * @param {number|null} hr bpm
 * @param {number|null} rpm
 */
export function tempo(hr, rpm) {
  const per = (v, lo, hi) => (v >= lo && v <= hi ? (60 / (Math.round(v / 2) * 2)).toFixed(3) : null);
  return { beat: per(hr, 30, 230), spin: per(rpm, 20, 200) };
}

/**
 * Draw an icon into an SVG, centred on (x, y), size units across.
 * @returns {SVGGElement|null}
 */
export function svgIcon(parent, name, x, y, size, cls) {
  const doc = globalThis.document;
  if (!doc?.createElementNS || !parent) return null;
  const g = doc.createElementNS(NS, 'g');
  g.setAttribute('class', `mi ${cls ?? ''}`.trim());
  g.setAttribute('transform', `translate(${(x - size / 2).toFixed(1)} ${(y - size / 2).toFixed(1)}) scale(${(size / 24).toFixed(3)})`);
  const inner = doc.createElementNS(NS, 'g');
  inner.setAttribute('class', 'mi-in');
  g.appendChild(inner);
  setIcon(g, name);
  parent.appendChild(g);
  return g;
}

/** Change which icon an svgIcon group shows. */
export function setIcon(g, name) {
  const inner = g?.firstChild;
  if (!inner || g.dataset?.icon === name) return;
  if (g.dataset) g.dataset.icon = name;
  inner.textContent = '';
  for (const d of ICONS[name]) {
    const p = globalThis.document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill-rule', 'evenodd');
    inner.appendChild(p);
  }
}

/** Put the icon masks on <html>, once. */
export function setupIcons() {
  const root = globalThis.document?.documentElement;
  if (!root?.style?.setProperty) return;
  for (const name of Object.keys(ICONS)) root.style.setProperty(`--i-${name}`, iconUrl(name));
}

let last = null;

/**
 * Once a second: the heart beats at your heart rate, the crank turns at
 * your cadence, or each stops when its sensor has no reading.
 * @param {{hr: number|null, rpm?: number|null}} live
 */
export function renderIcons(live) {
  const body = globalThis.document?.body;
  if (!body?.style?.setProperty) return;
  if (last === null) setupIcons();
  const t = tempo(live.hr, live.rpm ?? null);
  const sig = `${t.beat}|${t.spin}`;
  if (sig === last) return;
  last = sig;
  body.dataset.beat = t.beat ? 'on' : 'off';
  body.dataset.spin = t.spin ? 'on' : 'off';
  if (t.beat) body.style.setProperty('--beat', `${t.beat}s`);
  if (t.spin) body.style.setProperty('--spin', `${t.spin}s`);
}
