/**
 * What was lifted, in pictures, on the finish page: a tile for every lift of the day (lift-tile.js, the list of the day itself), done or
 * skipped. Eric, Dec 27, on the day's list: like a menu with a photo of every dish; he wanted the same of "all the lifts that you did or
 * skipped, which is fine". So a skipped one is only dimmed and named as skipped. A done one has its picture and its name, and a word when
 * there is news; its weight and reps come up in the same place on a tap, one lift at a time.
 */
import { liftTile, tileName } from '../lift-tile.js';

/** @param {HTMLElement} host @param {ReturnType<import('../render.js').summaryView>['menu']} menu @param {object} kit */
export function drawRecap(host, menu, kit) {
  host.hidden = !menu.length;
  host.dataset.rows = String(Math.ceil(menu.length / 2));
  host.setAttribute('style', `--longest: ${Math.max(1, ...menu.map((l) => tileName(l, menu).length))}`); // letters of the longest name: a sheet that wants every name on one line sizes them all by it
  const rows = [];
  const tap = (li) => () => rows.forEach((r) => { r.dataset.open = String(r === li && li.dataset.open !== 'true'); });
  host.replaceChildren(...menu.map((l) => {
    const li = document.createElement('li');
    li.dataset.did = String(l.did);
    li.dataset.open = 'false';
    rows.push(li);
    li.append(liftTile(l, kit, { day: menu, onTap: l.did ? tap(li) : null }));
    return li;
  }));
}
