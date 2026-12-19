/**
 * Target corridors: workout bands drawn as one flowing shape, not blocks
 * (Eric, Dec 19: "the workout bands feel inorganic"). Neighbouring steps
 * join with an eased S-curve instead of a hard step, the ends are rounded,
 * and the fill is soft with no hard outline. Your line rides through it.
 *
 * Used by Focus's trace and Data's ride chart, so both speak the same way.
 */

const f = (n) => n.toFixed(1);

/**
 * Group segments that touch into runs.
 * @param {{x0: number, x1: number, top: number, bottom: number}[]} segs in pixels, sorted by x0
 * @param {number} [gap] pixels apart that still count as touching
 */
export function runs(segs, gap = 2) {
  const out = [];
  for (const s of segs) {
    if (s.x1 - s.x0 < 0.5) continue;
    const run = out[out.length - 1];
    if (run && s.x0 - run[run.length - 1].x1 <= gap) run.push(s);
    else out.push([s]);
  }
  return out;
}

/**
 * One closed path per run: the upper edge left to right, the lower edge back,
 * each change between steps eased over `ease` pixels either side.
 * @param {{x0: number, x1: number, top: number, bottom: number}[]} segs
 * @param {number} [ease]
 * @returns {string} SVG path data
 */
export function corridorPath(segs, ease = 6) {
  return runs(segs).map((run) => {
    const e = (i) => Math.min(ease, (run[i].x1 - run[i].x0) / 2, (run[i + 1].x1 - run[i + 1].x0) / 2);
    let d = `M${f(run[0].x0)},${f(run[0].top)}`;
    for (let i = 0; i < run.length - 1; i++) {
      const xb = run[i + 1].x0;
      const k = e(i);
      d += ` L${f(xb - k)},${f(run[i].top)} C${f(xb)},${f(run[i].top)} ${f(xb)},${f(run[i + 1].top)} ${f(xb + k)},${f(run[i + 1].top)}`;
    }
    const last = run[run.length - 1];
    d += ` L${f(last.x1)},${f(last.top)} L${f(last.x1)},${f(last.bottom)}`;
    for (let i = run.length - 2; i >= 0; i--) {
      const xb = run[i + 1].x0;
      const k = e(i);
      d += ` L${f(xb + k)},${f(run[i + 1].bottom)} C${f(xb)},${f(run[i + 1].bottom)} ${f(xb)},${f(run[i].bottom)} ${f(xb - k)},${f(run[i].bottom)}`;
    }
    return `${d} L${f(run[0].x0)},${f(run[0].bottom)} Z`;
  }).join(' ');
}
