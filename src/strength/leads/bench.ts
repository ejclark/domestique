/**
 * Getting onto a bench with the weights (leadin.ts): stand in front of it,
 * sit, take the dumbbells off the floor, then the lift's own Get in steps.
 * The dumbbells wait standing on end beside the feet: the handle is then a
 * hand's height nearer, so a seated reach keeps the back flat.
 */
import { add, arm, dumbbell, FLOOR } from '../figure.ts';
import { ezEndEmpty, cupped } from '../figure-presses.ts';
import { stand, pairAt, feetOf, ON_END } from './stand.ts';

const legsAt = (feet) => ({ near: { ankle: feet.near, foot: 180, bend: 1 }, far: { ankle: feet.far, foot: 180, bend: 1 } });
const UP = 'Sit up, the dumbbells on end on your thighs';
const KICK = 'Lie back, one knee at a time kicking its dumbbell up to your chest';
const CHEST = 'Feet flat, both dumbbells at your chest, palms toward your feet';
const PRESS = 'Press them up to straight arms over your shoulders';
const SLIDE = 'Slide back to the pad, the dumbbells on end on your thighs';
const WAIT = [27, ON_END];
const waiting = () => pairAt(WAIT);
const none = () => ({ near: [], far: [] });
/** Sitting on the end of a flat bench (x 60), on the lift's own feet. */
const sit = (feet, more = {}) => ({ face: -1, hip: [76, 130], lean: -4, head: 0, legs: legsAt(feet), arms: { near: arm([47, 118], 1), far: arm([53, 116], 1) }, ...more });
/** Seated, tipped forward from the hips with a flat back, both hands on the handles. */
const take = (feet) => sit(feet, { lean: -63, head: -22, arms: { near: arm(WAIT, 1), far: arm(add(WAIT, [5, -2]), 1) } });

const flat = (move) => { const feet = feetOf(move); return {
  steps: [
    { pose: stand(42, { face: -1, ...feet }), say: 'Back to the bench end, a dumbbell on end by each foot', hold: none, kit: waiting },
    { pose: sit(feet, { nod: 34 }), say: 'Sit down on the end', hold: none, kit: waiting },
    { pose: take(feet), say: 'Lean forward, back flat, and take one in each hand', hold: none, kit: waiting },
  ],
  says: { 'setup-1': UP, 'setup-2': KICK, setup: CHEST, start: PRESS },
}; };

/** The bar lies in front of the toes: lower than a dumbbell on end, so the chest comes right down to the thighs. */
const BAR = [24, FLOOR - 9];
const barOn = (at) => ezEndEmpty(at);
const skull = (move) => { const feet = feetOf(move); return {
  round: true,
  then: ['setup', 'start'],
  says: { setup: 'Lie back, the bar still on your chest', start: 'Press the bar up to straight arms over your shoulders' },
  steps: [
    { pose: stand(42, { face: -1, ...feet }), say: 'Back to the bench end, the bar on the floor by your toes', hold: none, kit: () => barOn(BAR) },
    { pose: sit(feet, { nod: 34 }), say: 'Sit down on the end', hold: none, kit: () => barOn(BAR) },
    { pose: sit(feet, { lean: -79, head: -30, arms: { near: arm(BAR, 1), far: arm(add(BAR, [3, -2]), 1) } }), say: 'Lean forward, back flat, both hands on top of the bar', hold: none, kit: () => barOn(BAR) },
    { pose: sit(feet, { lean: 10, arms: { near: arm([66, 92], -1), far: arm([69, 90], -1) } }), say: 'Sit up and bring the bar to your chest', hold: none, extra: (j) => barOn(j.near.wrist) },
  ],
}; };

/** How somebody gets seated with the weights: where the hips, hands and feet are, and what each step says. */
type Seated = {feet?: {near: number[], far: number[]}, hip: number[], at: number[], lean: number, x?: number, nod?: number, rest: number[], say: string[], one?: boolean, scale?: number, says?: Record<string, string>, supports?: object[], then?: string[], back?: {hip: number[], hands: number[]}};

/**
 * A bench with its back pad up: the feet stand either side of the seat
 * (read off the lift), so you stand over it, sit near the front,
 * take the weights there, and the lift's own first step slides the hips
 * back to the pad. seat: { hip } sitting near the front; lean: how far to
 * tip for the handles; at: where the near dumbbell waits.
 */
const seatLead = (move, { feet = feetOf(move), hip, at, lean, x = (feet.near[0] + feet.far[0]) / 2, nod = 34, rest, say, one = false, scale = 1, says = { 'setup-1': UP }, supports, then, back }: Seated) => {
  const legs = legsAt(feet);
  // one: a single light dumbbell, taken from the start the way it will be held, both palms under its top end
  const gearAt = () => (one ? cupped(at, { scale }) : pairAt(at, { scale }));
  const both = one ? [3, -2] : [5, -2];
  const seated = (m) => ({ face: -1, hip, lean: -4, head: 0, legs, arms: { near: arm(rest, 1), far: arm(add(rest, [6, -2]), 1) }, ...m });
  return { says, supports, then, steps: [
    { pose: stand(x, { face: -1, ...feet }), say: say[0], hold: none, kit: gearAt },
    { pose: seated({ nod }), say: say[1], hold: none, kit: gearAt },
    { pose: seated({ lean, head: -26, arms: { near: arm(at, 1), far: arm(add(at, both), 1) } }), say: say[2], hold: none, kit: gearAt },
    // a lift whose own next step draws the dumbbells another way: on end on the thighs, as every other bench lift has them
    ...(back ? [{ pose: seated({ hip: back.hip, lean: 4, arms: { near: arm(back.hands, 1), far: arm(add(back.hands, [6, -4]), 1) } }), say: UP, hold: none,
      kit: (j) => dumbbell(j.far.wrist, { deg: 90, faint: true }), extra: (j) => dumbbell(j.near.wrist, { deg: 90 }) }] : []),
  ] };
};
const OVER = 'Back to the pad, feet either side of the seat, a dumbbell by each';

export const BENCH_LEADS = {
  'db-bench': flat,
  'close-press': (move) => ({ ...flat(move), says: { 'setup-1': UP, setup: KICK, start: 'Feet flat, press them up together, palms facing each other' } }),
  'skull-crusher': skull,
  'incline-press': (move) => seatLead(move, { says: { 'setup-1': SLIDE, 'setup-2': KICK, setup: CHEST, start: PRESS }, hip: [70, 124], at: [32, ON_END], lean: -76, rest: [44, 116], say: [OVER, 'Sit down on the front of the seat', 'Lean forward, back flat, and take one in each hand'] }),
  'seated-ohp': (move) => seatLead(move, { says: { 'setup-1': SLIDE, 'setup-2': 'Kick one knee up: its dumbbell rides to that shoulder', setup: 'Now the other knee and the other dumbbell', start: 'Both feet flat, dumbbells at your shoulders, palms forward' }, hip: [84, 135], at: [40, ON_END], lean: -62, rest: [57, 126], say: [OVER, 'Sit down on the front of the seat', 'Lean forward, back flat, and take one in each hand'] }),
  'incline-curl': (move) => seatLead(move, { hip: [70, 122], at: [27, ON_END], lean: -76, rest: [44, 114], back: { hip: [79, 124], hands: [51, 109] }, then: ['start'], says: { start: 'Lie back on the pad, arms hanging, palms turned forward' }, supports: [{ x0: 30, x1: 92, y: 132 }], say: [OVER, 'Sit down on the front of the seat', 'Lean forward, back flat, and take one in each hand'] }),
  triceps: (move) => seatLead(move, { hip: [84, 135], at: [40, FLOOR - 12 - 10.6], lean: -58, rest: [57, 126], one: true, scale: 0.6, then: ['setup-2', 'setup', 'start'],
    say: ['Back to the pad, feet either side of the seat, dumbbell between them', 'Sit down on the front of the seat', 'Lean forward, back flat, both palms under its top end'],
    says: { 'setup-2': 'Slide back to the pad and bring it to your chest', setup: 'Press it up in front of your face', start: 'Straighten your arms, the dumbbell over your head' } }),
};
