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
const grip = () => {
  const p = ezFront(150, 74, 80, { hands: false });
  for (const s of [-1, 1]) p.push({ k: 'rect', x: 150 + s * 40 * 0.55 - 5, y: 68, w: 10, h: 12, rx: 4, c: 'body' });
  return [{ k: 'rect', x: 104, y: 40, w: 92, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...p,
    { k: 'text', at: [150, 54], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
    { k: 'text', at: [150, 97], s: 'straight part', size: 9, c: 'cyan', anchor: 'middle', weight: 800 }];
};

export default {
  id: 'ez-floor-press',
  bail: 'press',
  short: 'EZ floor press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit behind the bar; roll it up your shins to your thighs. Hands just wider than shoulders. Lie back, bar at chest.',
  depth: 'upper arms rest on the floor; pause a beat there',
  up: 'press to straight arms, the bar over your shoulders, wrists straight.',
  finish: 'Lower the bar to your chest, then roll up to sitting with it on your thighs, and roll it down your shins.',
  mistake: { fault: 'Wrists bend back', fix: 'knuckles up, wrists straight', parts: ['hands'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => ({ near: ezEnd(card === 'mistake' ? add(j.near.wrist, [8, 6]) : j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: {
        face: -1, hip: [70, 169.5], lean: 28, head: -10,
        legs: { near: leg([16, 177], 0, 1), far: leg([22, 177], 0, 1) },
        arms: { near: arm([52, 136], 1), far: arm([57, 133], 1) },
      },
      cues: [{ word: 'Bar on\nthighs', part: 'hands', at: [6, 70] }, { word: 'Knees\nbent', part: 'knee', at: [6, 112] }],
      extra: () => grip(),
    },
    start: {
      pose: start,
      say: 'Arms straight, bar over your shoulders. Lower it over 2 s to your lower chest, elbows about 45° from your body.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [156, 98], b: [156, 144], label: 'down\n2 s', at: [162, 114] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 68, x1: 114, y: 148.5 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Upper arm\non the floor', part: 'elbow', at: [6, 96] }, { word: 'Wrist over\nelbow', part: 'hands', at: [6, 50] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Press to\nstraight arms', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [156, 146], b: [156, 100], label: 'up\n1 s', at: [162, 116] }],
    },
    finish: {
      pose: lying([100, 140]),
      title: 'Finish safely',
      cues: [{ word: 'Bar to\nchest', part: 'hands', at: [6, 50] }, { word: 'Knees\nbent', part: 'knee', at: [6, 104] }],
      arrows: [{ a: [150, 140], b: [100, 92], bow: 14, label: 'roll up\nto sit', at: [128, 70] }],
    },
    mistake: {
      // the bar sits behind the wrist, bending it back toward the head
      pose: blend(start, bottom, 0.3),
      extra: (j) => [{ k: 'cap', a: j.near.wrist, b: add(j.near.wrist, [8, 6]), w: 6, c: 'amber' }],
    },
  },
};
