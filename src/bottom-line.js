/**
 * The after-ride bottom line (F-62, P-340): one big block above the
 * summary's questions that answers what an older rider without glasses
 * reads first. How hard, the load and where it came from on the big line;
 * whether to trust it and whether they'll be recovered tomorrow on the
 * line under it. The questions below keep the working (scales, zones,
 * sources), so this block says each thing once, short.
 *
 * Round 10 (held-out hv3-sum-01, riders without glasses): 3 of 3 asked for
 * "one big line at the top"; the F-43 re-test (sum-06) found the load but
 * skipped "can I trust it", which sat in a paragraph of its own.
 *
 * Pure: values in, HTML out (summary.js summaryParts calls it).
 */

const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/**
 * The bottom line, as text: the big line, then one short line each for trust and tomorrow.
 * @param {{word?: string|null, load?: number|null, fromHr?: boolean, trust?: string|null, recovery?: string|null, check?: boolean}} o
 *   word: the effort word ("Moderate ride"); load: the ride's load (TSS, or from heart rate when fromHr);
 *   trust: what a heart-rate load is good for (summary.js HR_LOAD_CAVEAT), said when fromHr; recovery:
 *   TrainingPeaks' expectation for that load (summary.js recoveryLine); check: a trust problem is named
 *   below ("Check the numbers"), so nothing here may read as sound
 * @returns {{big: string, lines: string[]}|null} null when there's nothing to say (no effort word, no load)
 */
export function bottomLineText({ word = null, load = null, fromHr = false, trust = null, recovery = null, check = false } = {}) {
  const loadPart = Number.isFinite(load) ? `load ${Math.round(load)}${fromHr ? ' from heart rate' : ''}` : '';
  const big = [word, loadPart].filter(Boolean).join(' \u00B7 ');
  if (!big) return null;
  // trust first (the question a strap-only rider asks next), then tomorrow; a named problem outranks the reassurance
  const said = check ? 'Check the numbers below first.' : fromHr && loadPart ? trust : null;
  const lines = [said, recovery && `${cap(recovery)}.`].filter(Boolean);
  return { big: cap(big), lines };
}

/**
 * The bottom line as HTML for the top of the summary; '' when bottomLineText has nothing.
 * @param {Parameters<typeof bottomLineText>[0]} o
 */
export function bottomLineHtml(o) {
  const t = bottomLineText(o);
  if (!t) return '';
  return `<div class="sm-bottom"${o?.check ? ' data-check="true"' : ''}><p class="sm-bottom-big">${t.big}</p>${t.lines.map((l) => `<p class="sm-bottom-small">${l}</p>`).join('')}</div>`;
}
