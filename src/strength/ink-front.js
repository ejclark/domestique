/** The ink figure seen from the front (figure-views.js frontJoints), in frontBody()'s groups. */
import { headParts } from './anatomy.js';
import { path } from './ink-brush.js';

export function frontInk(j, { tone = 'body' } = {}) {
  return { farArm: [], farLeg: [], trunk: [path(headParts(j).skull, tone)], nearLeg: [], nearArm: [] };
}
