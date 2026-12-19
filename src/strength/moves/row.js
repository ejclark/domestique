/**
 * One-arm dumbbell row: one knee and the same-side hand on the flat bench,
 * the other foot on the floor, back flat; the dumbbell rows to the hip.
 * Cards start at the top of the row (like the bench press), so the rep
 * reads down (lower, 2 s) then up (row, 1 s). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { paint, dbEnd } from '../figure-pulls.js';

const BENCH = { x0: 6, x1: 150, y: 140 };
const LEGS = { near: leg([98, 177], 0, -1), far: leg([24, 134], 180, -1) }; // near foot on the floor, far knee on the bench
const FAR_HAND = arm([138, 134], -1); // far hand flat on the bench, under the shoulder
const pose = (wrist, more = {}) => ({ hip: [80, 102], lean: 78, head: -10, legs: LEGS, arms: { near: arm(wrist, 1), far: FAR_HAND }, ...more });

const top = pose([105, 108]);
const long = pose([128, 145]);
const bell = (at) => dbEnd(at);

export default {
  id: 'row',
  short: 'One-arm row',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Knee and same-side hand on the bench, other foot flat on the floor. Back flat. Pick up the dumbbell, palm facing the bench.',
  depth: 'arm long, a stretch across your back, back still flat',
  up: 'pull your elbow back toward your hip. Stop when the elbow passes your back.',
  perSide: 'Do all the reps on one arm, then switch knee, hand and arm.',
  mistake: { fault: 'Torso twists to heave it', fix: 'shoulders square, lighter dumbbell', parts: ['shoulder'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bell(j.near.wrist)], far: [] }),
  cards: {
    setup: {
      pose: long,
      cues: [
        { word: 'Knee + hand\non bench', part: 'knee', side: 'far', at: [8, 54] },
        { word: 'Foot flat\non floor', part: 'foot', at: [116, 160] },
        { word: 'Flat\nback', part: 'back', at: [96, 44] },
      ],
    },
    start: {
      pose: top,
      say: 'Row it to your hip first. Then lower over 2 s until your arm is long.',
      cues: [{ word: 'Elbow by\nyour hip', part: 'elbow', at: [8, 50] }, { word: 'Back flat', part: 'back', at: [96, 44] }],
      arrows: [{ a: [186, 96], b: [186, 144], label: 'down\n2 s', at: [178, 126], anchor: 'end' }],
    },
    bottom: {
      pose: long,
      depthAt: { x0: 110, x1: 150, y: 156 },
      cues: [
        { word: 'Arm long', part: 'hands', at: [140, 172] },
        { word: 'Back still\nflat', part: 'back', at: [96, 44] },
        { word: 'Hips stay\nsquare', part: 'hips', at: [8, 54] },
      ],
    },
    up: {
      pose: blend(top, long, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Pull the\nelbow back', part: 'elbow', at: [8, 50] }, { word: 'Chest\nstays down', part: 'chest', at: [122, 172] }],
      arrows: [{ a: [186, 146], b: [186, 98], label: 'up\n1 s', at: [178, 112], anchor: 'end' }],
    },
    mistake: {
      // the chest swings up and open to heave the weight; ghost: where the back should stay
      pose: pose([108, 92], { lean: 74, upper: 56, head: 0, arms: { near: arm([108, 92], 1), far: arm([136, 134], -1) } }),
      behind: () => ghost([{ k: 'cap', a: [80, 102], b: add([80, 102], [47, -10]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([150, 116], [150, 78], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
