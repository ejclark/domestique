/**
 * The one weight of the lift on screen. The number on the ends, the plates on the handle and the words under the name all ask here,
 * so they can't tell different stories. What is set counts; with nothing set, the lift's own light weight; with neither, USUAL.
 */
import { Group } from './vendor/three.js';
import { setting, weightWords } from './dial-stack.ts';
import { platesFor } from './leg-piece.ts';

export const USUAL = 25;
/**
 * make(lb, kind): one dumbbell. Answers { set({ lb, bells }), bell(own), lb(own), words(gear), all }.
 * set: a new weight, or null for the lift's own; every dumbbell handed out so far is loaded again. bell(own): a dumbbell that keeps up; own: the lift's own weight.
 */
export function oneWeight(make, bells = 'round') {
  const all = []; let asked = null, kind = bells; const lb = (own?) => asked ?? own ?? USUAL, load = (b) => { b.clear(); b.add(make(lb(b.userData.own), kind)); };
  return {
    all, lb, bell: (own?) => { const b = new Group(); b.userData.own = own; load(b); all.push(b); return b; },
    set({ lb: next, bells: other }: {lb?: number|null, bells?: string}) { const was = [asked, kind]; if (next !== undefined) asked = next; if (other !== undefined) kind = other; if (was[0] !== asked || was[1] !== kind) all.forEach(load); },
    /** Pounds on each horn of the leg attachment. */
    side: (own) => asked ?? own ?? 10,
    /** gear: the lift's own list. Dumbbells first; for the leg attachment, what the iron on each horn really adds up to. */
    words: (gear) => { const legs = gear?.find((g) => g.kind === 'legs'); if (legs) return `${platesFor(asked ?? legs.side ?? 10).on.reduce((a, [p]) => a + p, 0)} lb each side`; const own = gear?.find((g) => g.kind === 'bell')?.lb; return weightWords(gear, setting(lb(own))); },
  };
}
