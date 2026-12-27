/**
 * What was lifted, in pictures, on the finish page: a tile for every lift of the day (lift-tile.js, the list of the day itself), done or
 * skipped. Eric, Dec 27, on the day's list: like a menu with a photo of every dish; he wanted the same of "all the lifts that you did or
 * skipped, which is fine". So a skipped one is only dimmed and named as skipped: no weight it should have had, no count of what is missing.
 */
import { liftTile } from '../lift-tile.js';

/** @param {HTMLElement} host @param {ReturnType<import('../render.js').summaryView>['menu']} menu @param {object} kit */
export function drawRecap(host, menu, kit) {
  host.hidden = !menu.length;
  host.dataset.rows = String(Math.ceil(menu.length / 2));
  host.replaceChildren(...menu.map((l) => {
    const li = document.createElement('li');
    li.dataset.did = String(l.did);
    if (l.later) li.dataset.later = 'true'; // comes with another workout (visits-ui.js)
    li.append(liftTile(l, kit));
    return li;
  }));
}
