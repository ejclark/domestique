/**
 * The weight of a lift, changed on its tile of the day's list: tap the weight, then a step lighter or heavier with what the kit can set.
 * Eric, Dec 27: on that list the weight matters more than the reps, "because I might actually be adjusting that". One tile at a time.
 * A big step is named before it is taken (ADR 0081): the first tap says so, the second takes it.
 */
import { EXERCISES, nextWeight, prevWeight } from './library.js';
import { typedLimit } from './limits.js';

/** @param {{save: (ex: string, lb: number) => void, draw: () => void}} o save keeps the weight, and draws */
export function tileWeight({ save, draw }) {
  let open = null; // { ex, was, asked }: was: the lift as it stood when its weight was tapped, so many small steps are still one big one
  const close = () => { if (open) { open = null; draw(); } };
  return {
    close,
    get open() { return open?.ex ?? null; },
    /** @param {object} it the day's item @param {{kit: object, history: () => object}} o @returns {object|null} what liftTile takes as aim; null: nothing to set */
    of(it, { kit, history }) {
      const ex = EXERCISES[it.ex];
      if (['body', 'band'].includes(ex.load) || it.swappedFrom) return null; // a stand-in's weight comes from the lift it stands in for (library.js fitKit)
      const on = open?.ex === it.ex;
      const step = (lb) => {
        if (lb == null || lb === it.weight) return;
        if (lb > it.weight && lb !== open.asked && typedLimit(it.ex, lb, { was: open.was, history: history(), kit })) { open.asked = lb; return draw(); }
        open.asked = null;
        save(it.ex, lb);
      };
      return {
        open: on,
        toggle: () => { open = on ? null : { ex: it.ex, was: { ...it }, asked: null }; draw(); },
        up: () => step(nextWeight(ex, kit, it.weight)),
        down: () => step(prevWeight(ex, kit, it.weight)),
        ask: on && open.asked ? `${open.asked} is a big step: + again` : '',
      };
    },
  };
}
