/**
 * EZ-bar reverse curl, standing, palms down (knuckles up), seen side-on: the
 * plate shows as a ring at the hands. The elbows stay by the ribs and only
 * the forearms move. Move file format: docs/strength-moves.md; arm parts:
 * figure-arms.js. Cues are standard coaching cues, not trial results (no
 * source in sources.js covers form).
 */
import { add, ghost, ezEnd, ezFront } from '../figure.js';
import { biceps, standSide, curlHand } from '../figure-arms.js';

const top = standSide(curlHand(-45), { farOff: [-2, 0] });
const bottom = standSide(curlHand(84), { farOff: [-2, 0] });
const lime = (j) => biceps(j);
const DROP = [2, 12]; // where the fist sags to when the wrist bends

export default {
  id: 'ez-reverse-curl',
  short: 'Reverse curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Feet hip-width. Hands shoulder-width on the bar, palms down. Lift the bar to your thighs.',
  depth: 'arms straight, the bar resting light at your thighs, wrists still straight',
  up: 'curl the bar to your upper chest, wrists straight, knuckles up. Elbows stay by your sides.',
  finish: 'Lower the bar to your thighs, then bend your knees and set it down with a flat back.',
  mistake: { fault: 'Wrists bend down', fix: 'knuckles up, wrists straight', parts: ['hands'] },
  supports: [],
  sources: [],
  kit: () => [],
  // on the Don't card the hand flexes: the bar sags below the line of the forearm
  hold: (j, card) => ({ near: ezEnd(add(j.near.wrist, card === 'mistake' ? DROP : [1, 1])), far: [] }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 70] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => [
        { k: 'rect', x: 118, y: 34, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...ezFront(157, 66, 68),
        { k: 'text', at: [157, 47], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [157, 90], s: 'palms down', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s; elbows stay by your sides.',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Knuckles\nup', part: 'hands', at: [6, 46] },
      ],
      arrows: [{ a: [152, 60], b: [140, 112], bow: -18, label: 'down\n2 s', at: [160, 92] }],
      extra: lime,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 124, x1: 158, y: 105 },
      cues: [
        { word: 'Arms\nstraight', part: 'elbow', at: [6, 84] },
        { word: 'Bar at\nthighs', part: 'hands', at: [140, 126] },
      ],
      extra: lime,
    },
    up: {
      pose: standSide(curlHand(22), { farOff: [-2, 0] }),
      ghost: 'bottom',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Wrists\nstraight', part: 'hands', at: [134, 150] },
      ],
      arrows: [{ a: [150, 120], b: [158, 64], bow: 16, label: 'up\n1 s', at: [168, 94] }],
      extra: lime,
    },
    mistake: {
      // halfway up, the knuckles drop: the wrist bends and the bar sags
      pose: standSide(curlHand(10), { farOff: [-2, 0] }),
      behind: (j) => ghost(ezEnd(add(j.near.wrist, [4, -1]))),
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
