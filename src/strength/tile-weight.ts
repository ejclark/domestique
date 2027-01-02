/**
 * The weight of a lift, changed where it stands on the day's list: − and + a step with what the kit can set, or a tap on the number for
 * all of them. Eric, Dec 27: on that list the weight matters more than the reps, "because I might actually be adjusting that"; Dec 29:
 * "The option to change weights is not apparent in the ui". So the control always stands there; nothing has to be opened first.
 * What it was stays beside it until Start: a tap by mistake is seen, and undone. A big step is named before it is taken (ADR 0081).
 */
import { EXERCISES, nextWeight, prevWeight, weightsFor } from './library.ts';
import { typedLimit } from './limits.ts';
import { onlyToday, ownWeight } from './progression.ts';

/**
 * What to keep for a lift set to lb. Back where it stood, it is what it was: a guess again, if it was one, with the weight from before still kept (program.ts withNumbers).
 * Lighter than a weight of their own is for the next workout (`day`), and that weight stays beside it (progression.ts onlyToday).
 * @param stood the lift as it stood
 */
function keptAs(stood: Parameters<typeof onlyToday>[0], lb: number, kit) {
  if (onlyToday(stood, lb, kit)) return { weight: ownWeight(stood, kit), guess: false, own: true, day: lb, last: 'hold' };
  const back = lb === stood.weight;
  if (back && stood.had) return { weight: stood.had, guess: false, own: false, start: lb };
  const guess = back && Boolean(stood.guess);
  return { weight: lb, guess, own: !guess, last: back ? stood.last : lb === ownWeight(stood, kit) ? 'hold' : 'set' };
}

/** @param o save keeps the weight (kept: what to keep for the lift), and draws */
export function tileWeight({ save, draw }: {save: (ex: string, lb: number, kept: ReturnType<typeof keptAs>) => void, draw: () => void}) {
  const first = new Map(); // ex: the lift as it stood before its first change, so many small steps are still one big one
  const agreed = new Map(); // ex: the big step they said yes to, which the next one is measured from
  let asked = null; // { ex, lb }
  return {
    /** A workout begins: what stood here before is over. */
    forget() { first.clear(); agreed.clear(); asked = null; },
    /** @param it the day's item @returns what liftTile takes as aim; null: nothing to set */
    of(it: Loose, { kit, history }: {kit: Loose, history?: () => Loose}): Loose|null {
      const ex = EXERCISES[it.ex];
      if (['body', 'band'].includes(ex.load)) return null;
      const was = first.get(it.ex), big = asked?.ex === it.ex ? asked.lb : null;
      const to = (lb) => {
        if (lb === it.weight && big == null) return;
        asked = null;
        if (lb === it.weight) return draw(); // they left it as it is
        const from = was ?? { ...it };
        if (lb > it.weight && lb !== big && typedLimit(it.ex, lb, { was: agreed.get(it.ex) ?? from, history: history(), kit })) { asked = { ex: it.ex, lb }; return draw(); }
        if (lb === big) agreed.set(it.ex, { ...from, weight: lb });
        first.set(it.ex, from);
        save(it.ex, lb, keptAs(from, lb, kit));
      };
      const [up, down] = [nextWeight(ex, kit, it.weight), prevWeight(ex, kit, it.weight)];
      return {
        id: it.ex,
        weights: [...new Set([...weightsFor(ex, kit), it.weight])].sort((a, b) => a - b),
        unit: ex.load === 'each' ? 'lb each' : 'lb',
        set: to,
        up: up == null ? null : () => to(up),
        down: down < it.weight ? () => to(down) : null,
        was: was && was.weight !== it.weight ? `was ${was.weight}` : '',
        ask: big == null ? null : { line: `${big} is a big step`, yes: `Use ${big}`, take: () => to(big) },
      };
    },
  };
}
