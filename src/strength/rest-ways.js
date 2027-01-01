/**
 * The two ways out of a rest on a phone held upright, Back and End workout, behind one button in the corner: the rest has the lift, the weight, the
 * reps and the time to say, and these are wanted once a workout. They come up in its bar and are put away again by themselves. Both have words that
 * always work ("back", "end workout"), and everywhere else both stand in the bar as before (lift-phone-rest.css).
 */
/** How long they stay up when nothing is touched, ms: our own number. */
export const WAYS_MS = 8000;

/** @param live the workout's own section */
export function wireWays(button             , live             , { later = (fn, ms) => setTimeout(fn, ms), never = (id) => clearTimeout(id) }                               = {}) {
  let timer = null;
  const set = (open) => {
    never(timer);
    live.dataset.ways = String(open);
    button.setAttribute('aria-expanded', String(open));
    if (open) timer = later(() => set(false), WAYS_MS);
  };
  set(false);
  button.addEventListener('click', () => set(live.dataset.ways !== 'true'));
}
