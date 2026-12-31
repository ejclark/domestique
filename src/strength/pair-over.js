/**
 * Right beside wrong in a workout: while the line that says what to avoid is up (part-film.js), the lifter's own place shows the two of them (../lift-pair.js), and he is back the moment another line is.
 * He stays until their picture is there: with no signal and nothing kept he acts the mistake out, never two dark panes. It only lies over him: he goes on underneath, nothing else on the screen moves, and a hand still turns him. A lift without such a film keeps what it had: he acts the mistake out, or its picture.
 *
 *   pairOver(host, ex | null)      each picture of the screen: which lift's, or none
 *   pairReady(lifts)               when a workout begins: their first pictures and lines, so that a gym with no signal shows the moment that differs; the film comes when it is asked for (sw.js keeps it)
 */
import { file, hasLoop, loopKey } from '../lift-loop.js';

export const hasPair = (ex) => hasLoop(ex, { view: 'pair' });
let on = null;

export function pairOver(host, ex) {
  const want = ex && hasPair(ex) ? ex : null; if (want === on) return on; on = want; host.hidden = true; if (!want) { host.replaceChildren(); return null; }
  const node = document.createElement('lift-loop'); node.setAttribute('lift', want); node.setAttribute('view', 'pair'); node.setAttribute('lead', '');
  host.replaceChildren(node); const pic = node.still, show = () => { if (host.firstElementChild === node) host.hidden = false; };
  if (pic?.naturalWidth) show(); else pic?.addEventListener('load', show, { once: true }); return on;
}
export function pairReady(lifts, get = globalThis.fetch) {
  return Promise.all([...new Set(lifts)].filter(hasPair).flatMap((ex) => ['webp', 'json'].map((end) => Promise.resolve(get(file(loopKey({ lift: ex, view: 'pair' }), end))).catch(() => null))));
}
