/**
 * The shared pieces of a way in (leadin.ts): one person, standing the same
 * way at the start of every lift, and the weights where they wait.
 * Poses are figure.ts poses; nothing here says how anything looks. Whatever a
 * step shares with the lift itself (its feet, its hands, where the weight is) is
 * read off the lift, never written again: drawings get corrected.
 */
import { add, arm, leg, dumbbell, FLOOR } from '../figure.ts';

/** Standing tall with empty hands. x: over the feet. face: 1 looks right, -1 looks left (a bench behind on the right). feet: { near, far } ankles, when a later step needs them somewhere. */
export function stand(x, { face = 1, near = [x + 2 * face, 177], far = [x - 2 * face, 177] }: { face?: number; near?: any; far?: any } = {}) {
  const foot = face === 1 ? 0 : 180;
  return {
    face, hip: [x, 98], lean: 0, head: 0,
    legs: { near: leg(near, foot, -face), far: leg(far, foot, -face) },
    arms: { near: arm([x + face, 104.4], face), far: arm([x - 2 * face, 104], face) },
  };
}

/** The middle of a dumbbell standing on its end on the floor, and of one lying down. */
export const ON_END = FLOOR - 18;
export const FLAT = FLOOR - 9.5;

/** Two dumbbells waiting on the floor at x: the far hand's a little behind. deg 90: standing on end. */
export const pairAt = (at, { deg = 90, scale = 1, depth = [5, -2] }: { deg?: number; scale?: number; depth?: any } = {}) => [
  ...dumbbell(add(at, depth), { deg, scale, faint: true }),
  ...dumbbell(at, { deg, scale }),
];

/** Where the lift has its feet, read off the lift, so a way in follows when its drawing is corrected. key: the card to read. */
export const feetOf = (move, key = 'start') => { const { near, far } = move.cards[key].pose.legs; return { near: near.ankle, far: far.ankle }; };
