/**
 * What was lifted, in pictures, on the finish page: a tile for every lift of the day (lift-tile.ts, the list of the day itself), done or
 * skipped. Eric, Dec 27, on the day's list: like a menu with a photo of every dish; he wanted the same of "all the lifts that you did or
 * skipped, which is fine". So a skipped one is only dimmed and named as skipped. A done one has its picture and its name, and a word when
 * there is news; its weight and reps come up in the same place on a tap, one lift at a time.
 */
import { liftTile, tileName } from '../lift-tile.ts';

export function drawRecap(host: HTMLElement, menu: ReturnType<typeof import('../render.ts').summaryView>['menu'], kit: Loose) {
  host.hidden = !menu.length;
  host.dataset.rows = String(Math.ceil(menu.length / 2));
  host.setAttribute('style', `--longest: ${Math.max(1, ...menu.map((l) => tileName(l, menu).length))}`); // letters of the longest name: a sheet that wants every name on one line sizes them all by it
  const across = menu.length > 4 ? 3 : 2; // on a laptop or a TV (lift-recap.css): as large as the day's lifts leave room for
  host.dataset.across = String(across);
  host.dataset.deep = String(Math.ceil(menu.length / across));
  const rows = [], open = host.querySelector?.('li[data-open="true"] [data-ex]')?.getAttribute?.('data-ex'); // drawn again with another number in it: the one they have open stays open
  const tap = (li) => () => rows.forEach((r) => { r.dataset.open = String(r === li && li.dataset.open !== 'true'); });
  host.replaceChildren(...menu.map((l) => {
    const li = document.createElement('li');
    li.dataset.did = String(l.did);
    li.dataset.open = String(l.did && l.id === open);
    rows.push(li);
    li.append(liftTile(l, kit, { day: menu, near: true, onTap: l.did ? tap(li) : null }));
    return li;
  }));
}
