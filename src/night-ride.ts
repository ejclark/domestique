/**
 * On a wide screen the night riders move once when the bike coach opens: two turns of a short loop, under five seconds, then they rest on the still they began with.
 * A phone keeps the still: cards stand in front of most of it there. Longer would need a pause button (WCAG 2.2.2) and would pull the eye off Start. The still is the page's own picture (ride.html, night-ride.css);
 * this file only adds the motion, after everything else has loaded, and takes it away the moment a ride, a demo or another page opens.
 */
export const TURNS = 2;

/** May the picture move? Not for someone who asked for less motion, saves data or has a slow line; a browser that doesn't say is taken at its best. */
export const mayMove = ({ reduce = false, saveData = false, line = '4g' }: { reduce?: boolean; saveData?: boolean; line?: string } = {}) => !reduce && !saveData && line === '4g';

export const FILM = 'icons/night-ride/wide.mp4';

/** What happens when a turn ends: go round again, or rest. @param done turns finished so far */
export const afterTurn = (done: number) => (done < TURNS ? 'again' : 'rest');

/** The scene's element, once the page has loaded. */
export function move(win: Window = globalThis.window) {
  const doc = win.document, scene = doc.querySelector('.night-ride'), net = win.navigator.connection;
  const asks = (q) => Boolean(win.matchMedia?.(q).matches);
  if (!scene || win.getComputedStyle(scene).display === 'none') return null;
  if (!asks('(min-width: 700px)')) return null;
  if (!mayMove({ reduce: asks('(prefers-reduced-motion: reduce)'), saveData: net?.saveData, line: net?.effectiveType })) return null;
  const film = doc.createElement('video');
  let turns = 0;
  Object.assign(film, { muted: true, playsInline: true, disableRemotePlayback: true, src: FILM });
  film.addEventListener('playing', () => { film.dataset.on = 'true'; }, { once: true });
  film.addEventListener('ended', () => { if (afterTurn(++turns) === 'again') film.play().catch(() => {}); });
  const away = new win.MutationObserver(() => {
    if (win.getComputedStyle(scene).display !== 'none') return;
    away.disconnect();
    film.pause();
    film.removeAttribute('src'); // lets go of the file and the decoder: a ride has the phone to itself
    film.load();
    film.remove();
  });
  away.observe(doc.body, { attributes: true, attributeFilter: ['data-riding', 'data-page', 'data-finish'] });
  scene.append(film);
  film.play().catch(() => {}); // refused (a phone saving power): the still stays
  return film;
}

if (globalThis.document) {
  const go = () => (globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 200)))(() => move());
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}
