/**
 * The last minute of each pillar as a small trace, its target lit behind
 * it, so a readout says where you are, where you should be and which way
 * you have been heading, in the space a number alone took before.
 *
 * Each pillar keeps a rolling minute of 1 Hz readings (pushSample). The
 * trace is drawn on the pillar's own scale (meters.js), newest at the
 * right edge, with a dot on the latest reading.
 *
 * pushSample and sparkPath are pure and tested; drawSpark fills an svg.
 */

const NS = 'http://www.w3.org/2000/svg';
export const SPAN_S = 60;
const W = 100;
const H = 28;

/**
 * Add a reading to a rolling window, dropping the oldest past `max`.
 * @param {(number|null)[]} buf
 * @param {number|null} v
 * @param {number} [max]
 */
export function pushSample(buf, v, max = SPAN_S) {
  buf.push(v || null);
  while (buf.length > max) buf.shift();
  return buf;
}

/**
 * The trace as an svg path, gaps (no reading) breaking the line.
 * @param {(number|null)[]} buf readings, oldest first
 * @param {[number, number]} scale
 * @param {number} [max] slots across the width
 * @returns {{d: string, last: [number, number]|null}}
 */
export function sparkPath(buf, [min, max], slots = SPAN_S) {
  const y = (v) => H - 2 - (Math.min(1, Math.max(0, (v - min) / (max - min))) * (H - 4));
  const off = slots - buf.length;
  let d = '';
  let pen = false;
  let last = null;
  buf.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    const x = ((off + i) / (slots - 1)) * W;
    d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y(v).toFixed(1)}`;
    pen = true;
    last = [x, y(v)];
  });
  return { d, last };
}

/**
 * Draw (once) and refresh a pillar's trace.
 * @param {SVGElement} svg
 * @param {(number|null)[]} buf
 * @param {[number, number]} scale
 * @param {[number, number]|null} band the target, in reading units
 */
export function drawSpark(svg, buf, scale, band) {
  if (!svg.spark) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren();
    const mk = (tag, cls) => {
      const n = document.createElementNS(NS, tag);
      n.setAttribute('class', cls);
      svg.appendChild(n);
      return n;
    };
    svg.spark = { band: mk('rect', 'sp-band'), line: mk('path', 'sp-line'), dot: mk('circle', 'sp-dot') };
    svg.spark.band.setAttribute('x', '0');
    svg.spark.band.setAttribute('width', String(W));
    svg.spark.dot.setAttribute('r', '2.4');
  }
  const { band: b, line, dot } = svg.spark;
  const [min, max] = scale;
  const y = (v) => H - 2 - (Math.min(1, Math.max(0, (v - min) / (max - min))) * (H - 4));
  if (band) {
    const top = y(band[1]);
    b.setAttribute('y', top.toFixed(1));
    b.setAttribute('height', Math.max(1.5, y(band[0]) - top).toFixed(1));
    b.style.display = '';
  } else b.style.display = 'none';
  const { d, last } = sparkPath(buf, scale);
  line.setAttribute('d', d);
  dot.style.display = last ? '' : 'none';
  if (last) {
    dot.setAttribute('cx', last[0].toFixed(1));
    dot.setAttribute('cy', last[1].toFixed(1));
  }
}
