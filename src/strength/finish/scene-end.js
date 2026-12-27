/**
 * The end in the workout's own frame, on a laptop or a TV (lift-frame.css). The words stay on the left, where they were all along; the
 * lifter's side goes to the recap, a picture of him in every lift of the day (recap.js), because by then the question is what was done.
 */
import { drawMarks } from '../still-ui.js';

const $ = (id) => document.getElementById(id);

/** How long the longer of a title's lines is when it is put on one line or two, for the sheet to size it by. */
export function lettersInTwo(title) {
  const gaps = [...title].flatMap((c, i) => (c === ' ' ? [i] : []));
  return title.length <= 14 ? title.length : Math.min(title.length, ...gaps.map((i) => Math.max(i, title.length - i - 1)));
}

/**
 * @param {{steps: object[], log: object[], title: string, line: string, at: string}} o steps, log: the workout just ended, also after a refresh (done-again.js); line: finish/line.js; at: "Done at 7:05"
 * @param {boolean} framed the window has the frame (frame.js); elsewhere the page is the plain one, with the same line of result
 * @returns {boolean} whether it is open in it: only with something done
 */
export function openEnd({ steps, log, title, line, at }, framed) {
  const last = log.findLast((r) => r.reps > 0) ?? null, page = $('summary');
  page.dataset.scene = String(Boolean(last && framed));
  $('sum-title').setAttribute('style', `--letters: ${lettersInTwo(title)}`);
  $('sum-line').textContent = last ? line : '';
  $('sum-at').textContent = last ? at : '';
  if (!last || !framed) return false;
  drawMarks($('sum-track'), { steps, i: steps.findLastIndex((s) => s.ex === last.ex && s.set === last.set && s.kind === last.kind), phase: 'rest' });
  return true;
}

export function closeEnd() {
  $('summary').dataset.scene = 'false';
  $('summary').scrollTop = 0;
}
