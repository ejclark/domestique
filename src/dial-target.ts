/**
 * Once a second, the small readouts that sit outside the trace: the watts
 * equation (output-map.ts), the Lab's readouts (lab.ts) and the live icons
 * (icons.ts).
 *
 * This module used to put the workout on the big dial (step tag, gap pill,
 * time ring). The dial was retired on Dec 18 and its markup removed in the
 * rebuild (Dec 19); the trace now carries all of that.
 */

import { bandOf } from './plan.ts';
import { renderOutputMap } from './output-map.ts';
import { renderLab } from './lab.ts';
import { renderIcons } from './icons.ts';

export function renderDialTarget(coach: {mode: 'hr'|'power', low: number, high: number, anchors: {hr: number, power: number}}, plan: import('./plan.ts').Plan|null, live: {hr: number|null, watts: number|null, rpm?: number|null}) {
  renderOutputMap(coach, plan, live, bandOf);
  renderLab(live, coach);
  renderIcons(live);
}
