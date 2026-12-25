/**
 * What every lift works, by head or part of the muscle: one table for the drawings, the 3D body and the words. Data only.
 * As JSON, and as a week's overview: node tools/strength/muscles.mjs --json | --week.
 *
 *   PARTS   the parts: parts.js
 *   LIFTS   lift -> { parts: { part: { level, how, src, effort?, at?, grew? } }, whole?, note }
 *     level   'main', 'helps' or 'braces' (holds still)
 *     how     what that rests on: 'seen' (a study of this lift), 'near' (of a close relative), 'does' (no study: it is what
 *             the muscle does) or 'unknown' (nobody has split this part out: it takes its whole muscle's level, src null)
 *     effort  0 to 1, share of that muscle's maximum, only where the source gives it. A mean over the rep unless at says;
 *             readings over the maximum (they happen: the maximum was a held push) are kept at 1
 *     grew    percent bigger after weeks of training, only where the source gives it
 *     whole   { muscle: { src, says } }: a finding on the whole muscle, no head told apart
 *   VERSUS  one lift or hold against another: which part gets more, and by how much. For "which curl for what?"
 *   RULES   how to show any of it
 *
 * The muscle names agree with each sheet's map (test/strength/muscle-parts.test.js).
 */
import { PARTS, partsOf } from './parts.js';
import { LIFTS } from './lifts.js';
import { VERSUS } from './versus.js';
import { PART_SOURCES } from './sources.js';
import { SOURCES as SHEET_SOURCES } from '../technique-sheets/index.js';

export { PARTS, LIFTS, VERSUS, partsOf };
export const SOURCES = { ...SHEET_SOURCES, ...PART_SOURCES };

export const RULES = [
  'More and less, never on and off: no lift switches a head on or off, it leans. Never draw a part of a working muscle as off.',
  'A part that is not listed is not proof of zero. We make no claim about it.',
  'Unknown means nobody has told the heads apart on that lift: draw it like the rest of its muscle.',
  'Effort (the electrical signal) is not growth. A part can work hard and not grow.',
  'Effort numbers compare parts and lifts inside one source only: each study has its own load and its own maximum.',
];

const STRENGTH = { main: 1, helps: 0.5, braces: 0.2 };
/** How strongly to color each part, 0 to 1: by level alone, so no number from one study outshines another's. */
export const shades = (id) => Object.fromEntries(Object.entries(LIFTS[id].parts).map(([p, l]) => [p, STRENGTH[l.level]]));

/** Sets a part gets from a list of { ex, sets }: { part: { main, helps, lifts } }, every part listed, so a gap shows. */
export function tally(items) {
  const sum = Object.fromEntries(Object.keys(PARTS).map((p) => [p, { main: 0, helps: 0, lifts: [] }]));
  for (const { ex, sets } of items) {
    for (const [p, { level }] of Object.entries(LIFTS[ex].parts)) {
      if (level === 'braces') continue;
      sum[p][level] += sets;
      if (!sum[p].lifts.includes(ex)) sum[p].lifts.push(ex);
    }
  }
  return sum;
}
