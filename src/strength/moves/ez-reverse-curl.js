/**
 * EZ-bar reverse curl, standing, palms down (knuckles up), seen side-on: the
 * light plate shows as a small ring at the hands. Set up picks the bar up
 * off the end of the bench with a flat back (figure-arms.js pickupPose),
 * the rep starts at the bottom (arms straight, bar at the thighs), and the
 * Finish card sets it back down the same way. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add, ghost, bench, ezFront } from '../figure.js';
import { biceps, standSide, curlHand, ezLight, pickupPose, PICK_BENCH } from '../figure-arms.js';

const bottom = standSide(curlHand(84), { farOff: [-2, 0] });
const top = standSide(curlHand(-45, { upperDeg: 10 }), { farOff: [-2, 0] });
const pick = pickupPose();
const lime = (j) => biceps(j);
const DROP = [2, 12]; // where the fist sags to when the wrist bends
const onBench = (card) => card === 'setup' || card === 'finish';
const gripPanel = () => [
  { k: 'rect', x: 118, y: 34, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
  ...ezFront(157, 66, 68),
  { k: 'text', at: [157, 47], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
  { k: 'text', at: [157, 90], s: 'palms down', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
];

export default {
  id: 'ez-reverse-curl',
  short: 'Reverse curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Light plates, bar across the bench end. Back flat, knees soft: grab it palms down, hands shoulder-width, stand up.',
  depth: 'curl the bar up to your upper chest',
  up: 'curl the bar to your upper chest, knuckles up, wrists straight. Elbows close to your sides.',
  down: 'lower slowly until your arms are straight, the bar back at your thighs.',
  finish: 'Bar to your thighs. Then soft knees, back flat, and set it back on the bench. No rounding to the floor.',
  mistake: { fault: 'Wrists bend down', fix: 'knuckles up, wrists straight', parts: ['hands'] },
  supports: [],
  sources: [],
  kit: (j, card) => (onBench(card) ? bench(PICK_BENCH) : []),
  // on the Don't card the hand flexes: the bar sags below the line of the forearm
  hold: (j, card) => ({ near: ezLight(add(j.near.wrist, card === 'mistake' ? DROP : [1, 1])), far: [] }),
  cards: {
    setup: {
      pose: pick,
      cues: [
        { word: 'Back\nflat', part: 'back', at: [6, 60] },
        { word: 'Knees\nsoft', part: 'knee', at: [6, 130] },
        { word: 'Bar on the\nbench end', part: 'hands', at: [118, 100] },
      ],
    },
    start: {
      pose: bottom,
      say: 'Arms straight, bar resting at your thighs, palms down, wrists straight, elbows close to your ribs.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [138, 126] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
      ],
      extra: (j) => [...lime(j), ...gripPanel()],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 134, x1: 166, y: 64 },
      cues: [
        { word: 'Elbows close\nto your sides', part: 'elbow', at: [6, 92] },
        { word: 'Wrists\nstraight', part: 'hands', at: [128, 148] },
      ],
      arrows: [{ a: [152, 124], b: [164, 78], bow: 16, label: 'up\n1 s', at: [170, 104] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22), { farOff: [-2, 0] }),
      ghost: 'top',
      cues: [
        { word: 'Slow, all\nthe way', part: 'hands', at: [130, 142] },
        { word: 'No lean\nback', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [146, 60], b: [140, 106], bow: -14, label: 'down\n2 s', at: [160, 82] }],
      extra: lime,
    },
    finish: {
      title: 'Set it down',
      pose: pick,
      cues: [
        { word: 'Back\nflat', part: 'back', at: [6, 60] },
        { word: 'Bend the\nknees', part: 'knee', at: [6, 130] },
        { word: 'Bar back on\nthe bench', part: 'hands', at: [112, 100] },
      ],
    },
    mistake: {
      // halfway up, the knuckles drop: the wrist bends and the bar sags
      pose: standSide(curlHand(10), { farOff: [-2, 0] }),
      behind: (j) => ghost(ezLight(add(j.near.wrist, [4, -1]))),
      // the bent wrist: the fist hangs below the line of the forearm
      extra: (j) => [
        { k: 'cap', a: j.near.wrist, b: add(j.near.wrist, DROP), w: 10.5, c: 'bg' },
        { k: 'cap', a: j.near.wrist, b: add(j.near.wrist, DROP), w: 7, c: 'body' },
        // close-up: the wrist bent (wrong) beside the wrist straight (right)
        { k: 'rect', x: 116, y: 120, w: 80, h: 56, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        { k: 'cap', a: [122, 140], b: [141, 140], w: 8, c: 'body' }, { k: 'cap', a: [143, 141], b: [148, 151], w: 8, c: 'amber' },
        { k: 'cap', a: [160, 140], b: [180, 140], w: 8, c: 'body' }, { k: 'cap', a: [182, 140], b: [189, 140], w: 8, c: 'cyan' },
        { k: 'text', at: [136, 168], s: 'bent', size: 9, c: 'amber', anchor: 'middle', weight: 800 },
        { k: 'text', at: [175, 168], s: 'straight', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
  },
};
