/**
 * What a workout needs within reach, and what its weights are, before Start (he met a band he hadn't got out, mid-workout). Four kinds of
 * piece at most, each once, in the order they are set up; the weights of the adjustable pair in the order the dials are turned.
 */
import { BANDS, type DEFAULT_KIT, EXERCISES, isFixed } from './library.ts';

export type Piece = {id: 'bench'|'dials'|'fixed'|'bar'|'band'|'other', name: string, weights: number[]};
export type Kit = Partial<typeof DEFAULT_KIT>;
type Step = {ex: string, kind: string, load: string, weight: number};

/** What is set up before the first set, by the name on it. */
const STANDS = { bench: 'Bench', pullupbar: 'Pull-up bar', preacher: 'Preacher pad', legext: 'Leg attachment', legcurl: 'Leg attachment', anchor: 'Door anchor' };

/** What is taken in the hands for a set; null: nothing. */
function inHand(s: Step, kit: Kit): [Piece['id'], string]|null {
  if (s.load === 'band') return ['band', word(BANDS[s.weight] ?? 'band')];
  if (s.load === 'ez') return ['bar', 'EZ bar'];
  if (!['each', 'one'].includes(s.load) || !s.weight) return null;
  return isFixed(kit, s.weight) ? ['fixed', 'Fixed'] : ['dials', 'Dials'];
}

/** The pieces of a workout. @param steps its sets in order (planner.ts) */
export function needs(steps: Step[], kit: Kit): Piece[] {
  const out = new Map<string, Piece>();
  const put = (key: string, id: Piece['id'], name: string, weight?: number) => {
    const p = out.get(key) ?? { id, name, weights: [] };
    if (weight && p.weights.at(-1) !== weight) p.weights.push(weight);
    out.set(key, p);
  };
  for (const name of new Set(steps.flatMap((s) => EXERCISES[s.ex]?.kit ?? []).map((k) => STANDS[k]).filter(Boolean))) put(name, name === 'Bench' ? 'bench' : 'other', name);
  for (const s of steps) {
    const [id, name] = inHand(s, kit) ?? [];
    if (id) put(name, id, name, id === 'band' ? 0 : s.weight);
  }
  const order = ['bench', 'other', 'bar', 'dials', 'fixed', 'band'];
  return [...out.values()].map((p) => ({ ...p, weights: p.id === 'fixed' ? [...new Set(p.weights)].sort((a, b) => a - b) : inTurn(p.weights) })).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

const word = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Each weight once, where it first comes: a pair of lifts goes back and forth between two, and that is no step. */
const inTurn = (list: number[]) => [...new Set(list)];

/** The weights one lift goes through, its warm-ups first: [17.5, 25, 35]. One weight alone is no ladder: []. */
export function ladder(steps: Step[], ex: string): number[] {
  const all = inTurn(steps.filter((s) => s.ex === ex && !['body', 'band'].includes(s.load)).map((s) => s.weight));
  return all.length > 1 ? all : [];
}

/** The same for an ear: "Bench. Dials: 17.5, 25, 35 pounds. Medium band." */
export const needsSaid = (list: Piece[]) => list.map((p) => `${p.name}${p.weights.length ? `: ${p.weights.join(', ')} pounds` : ''}.`).join(' ');
