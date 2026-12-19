/**
 * One vocabulary for where the rider is against the target and what to do,
 * shared by every screen: the live zone rows, the trace pills, the coach bar
 * and the parts gauges (parts inventory: 7 state vocabularies had drifted,
 * so one state read "on target", "In your band", "go harder" and "17 W
 * under: push" on different screens). These are the zone rows' words, the
 * most tested of them (F-21, F-35, F-40, held-out ho-11).
 */

/** The pill under a status: which way and how far. @param {'up'|'down'} dir @param {number} gap @param {string} unit */
export const pillWords = (dir, gap, unit) => (dir === 'up' ? `\u25B2 ${gap} ${unit} more` : `\u25BC ${gap} ${unit} less`);

/**
 * The coached row's words for where you are against the target: one plain
 * direction first, the zone second (F-40: "Z3 Tempo" over "target Z5" read
 * as an error to a beginner, not as "go harder").
 * @param {{dir: 'up'|'down'|'ok'|null, gap: number, unit: string, hot?: object|null, ceiling?: boolean}} s
 *   hot: heart-guard.js hotHeart; ceiling: a rest or cool-down, where easier is fine
 * @returns {{say: string, sayDir: string, pill: string|null, pillDir: string, act: boolean}|null}
 *   say: the status line; pill: the push cue under it (null when the status says it all)
 */
export function coachedWords({ dir, gap, unit, hot = null, ceiling = false }) {
  const hrRow = unit === 'bpm'; // the heart-rate row is already named, so "near max" alone
  if (hot?.kind === 'ease') {
    const to = hot.to;
    if (to?.eased) return { say: `${hrRow ? 'near max' : 'HR near max'}: stay easy`, sayDir: 'ok', pill: to.pill, pillDir: 'ok', act: false };
    return { say: `${hrRow ? 'near max' : 'HR near max'}: ease off`, sayDir: 'hot', pill: to?.pill ?? '\u25BC ease off', pillDir: 'down', act: true };
  }
  if (!dir) return null;
  if (dir === 'ok' || (dir === 'up' && ceiling)) return { say: 'on target: hold it', sayDir: 'ok', pill: null, pillDir: 'ok', act: false };
  if (dir === 'up') return { say: 'below target: go harder', sayDir: 'up', pill: pillWords('up', gap, unit), pillDir: 'up', act: true };
  return { say: 'above target: ease off', sayDir: 'down', pill: pillWords('down', gap, unit), pillDir: 'down', act: true };
}
