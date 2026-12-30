/**
 * EZ-bar floor press: lying on the floor, knees bent and feet flat, hands
 * on the bar's straight part just wider than the shoulders; the floor
 * stops the elbows. No rack needed. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, blend, add, ezEnd, ezFront } from '../figure.js';
import { lyingFloor, overShoulder } from '../figure-presses.js';

const lying = (near) => lyingFloor(near, add(near, [3, -2]));
const top = overShoulder(lying([0, 0]));
const start = lyingFloor(top, add(top, [4, 0]));
const bottom = lying([91, 148.5]);
// front view of the grip: hands on the straight part, outside the angles
// (top-left panel on the Start card)
const grip = () => {
  const cx = 46;
  const p = ezFront(cx, 54, 80, { hands: false });
  for (const s of [-1, 1]) p.push({ k: 'rect', x: cx + s * 40 * 0.55 - 5, y: 48, w: 10, h: 12, rx: 4, c: 'body' });
  return [{ k: 'rect', x: 4, y: 32, w: 86, h: 60, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...p,
    { k: 'text', at: [cx, 81], s: 'straight part,', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
    { k: 'text', at: [cx, 89], s: 'past shoulders', size: 9, c: 'cyan', anchor: 'middle', weight: 800 }];
};
const onChest = lying([100, 140]);
// sitting on the floor, the bar across the thighs
const sitting = {
  face: -1, hip: [70, 169.5], lean: 28, head: -10,
  legs: { near: leg([24, 177], 180, 1), far: leg([30, 177], 180, 1) },
  arms: { near: arm([52, 136], 1), far: arm([57, 133], 1) },
};

export default {
  id: 'ez-floor-press',
  bail: 'bar',
  short: 'EZ floor press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  depth: 'upper arms rest on the floor; pause a beat there',
  up: 'press to straight arms, the bar over your shoulders, wrists straight.',
  mistake: { fault: 'Wrists bend back', fix: 'knuckles up, wrists straight', parts: ['hands'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => ({ near: ezEnd(card === 'mistake' ? add(j.near.wrist, [8, 6]) : j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: sitting,
      frames: [
        { pose: sitting, say: 'Sit, bar on thighs' },
        { pose: onChest, say: 'Lie back with it on chest' },
      ],
    },
    start: {
      pose: start,
      behind: () => grip(),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 68, x1: 114, y: 148.5 },
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
    },
    finish: {
      pose: onChest,
      title: 'Finish safely',
    },
    mistake: {
      // the bar sits behind the wrist, bending it back toward the head
      pose: blend(start, bottom, 0.3),
      extra: (j) => [{ k: 'cap', a: j.near.wrist, b: add(j.near.wrist, [8, 6]), w: 6, c: 'amber' }],
    },
  },
};
