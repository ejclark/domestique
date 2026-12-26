/**
 * The end in the workout's own frame, on a laptop or a TV (lift-frame.css): the lifter who was there stays there. His place (#stage) moves
 * into the finish page and home again with the next workout; the canvas goes along, so nothing is loaded, faded or cut.
 */
import { drawTrack } from '../live-ui.js';
import { lettersIn, standsTall } from '../frame.js';

const $ = (id) => document.getElementById(id);

/**
 * @param {{session: object, title: string, line: string, at: string}} o session: the one just ended; line: finish/line.js; at: "Done at 7:05"
 * @returns {object|null} the last set done, whose lift he stays at; null: nothing was done, and the page is the plain one
 */
export function openEnd({ session, title, line, at }) {
  const last = session.log.findLast((r) => r.reps > 0) ?? null, page = $('summary');
  page.dataset.scene = String(Boolean(last));
  $('sum-title').setAttribute('style', `--letters: ${lettersIn(title)}`);
  $('sum-line').textContent = last ? line : '';
  $('sum-at').textContent = last ? at : '';
  if (!last) return null;
  page.dataset.tall = String(standsTall(last));
  drawTrack($('sum-track'), session);
  page.append($('stage'));
  $('stage').hidden = false;
  return last;
}

/** The workout's page has him back. */
export function closeEnd() {
  $('stage').hidden = true;
  if ($('summary').dataset.scene === 'true') $('live').append($('stage'));
  $('summary').dataset.scene = 'false';
  $('summary').scrollTop = 0;
}
