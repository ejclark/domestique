/**
 * Once a second, the small readouts that sit outside the trace: the watts
 * equation (output-map.js), the Lab's readouts (lab.js) and the live icons
 * (icons.js).
 *
 * This module used to put the workout on the big dial (step tag, gap pill,
 * time ring). The dial was retired on Dec 18 and its markup removed in the
 * rebuild (Dec 19); the trace now carries all of that.
 */

import { bandOf } from './plan.js';
import { renderOutputMap } from './output-map.js';
import { renderLab } from './lab.js';
import { renderIcons } from './icons.js';

/**
 * @param {{mode: 'hr'|'power', low: number, high: number, anchors: {hr: number, power: number}}} coach
 * @param {import('./plan.js').Plan|null} plan
 * @param {{hr: number|null, watts: number|null, rpm?: number|null}} live
 */
export function renderDialTarget(coach, plan, live) {
  renderOutputMap(coach, plan, live, bandOf);
  renderLab(live, coach);
  renderIcons(live);
}
