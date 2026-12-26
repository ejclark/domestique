/**
 * Lifts posed so they pass their technique sheets, on this figure's own limbs. Two uses: the test's proof
 * that a sheet can be met (a check nobody can pass is a broken check), and numbers to draw from. Not what the page shows:
 * the drawings belong to src/strength/moves/ and the ink look.
 */
import { MOVES } from '../../src/strength/technique.js';
import { arm, blend, dumbbell } from '../../src/strength/figure.js';
import { tween } from '../../src/strength/tween.js';
import { curlHand } from '../../src/strength/figure-arms.js';
import { onLegs } from '../../src/strength/figure-pulls.js';
import { backCard, farCard } from '../../src/strength/card.js';

/** An arm partly pointing at you: its elbow is given, because the picture alone can't place it. */
const out = (wrist, elbow, bend = -1) => ({ ...arm(wrist, bend), elbow, free: true });
const shift = (p, d) => [p[0] + d[0], p[1] + d[1]];
const across = (j) => ({ near: dumbbell(j.near.wrist, { yaw: 90 }), far: dumbbell(j.far.wrist, { yaw: 90, faint: true }) });

/** A press: the start pose keeps its body, the arms go to these points; the far arm sits a little up and back for depth. */
function press(id, { top, bottom, depth = [2, -1] }) {
  const m = MOVES[id];
  const put = (pose, [w, e]) => ({ ...pose, arms: { near: out(w, e), far: out(shift(w, depth), shift(e, depth)) } });
  const [start, far] = [put(m.cards.start.pose, top), put(m.cards.bottom.pose, bottom)];
  const mid = (a, b) => a.map((x, i) => x + (b[i] - x) * 0.45);
  const { inset, ...low } = m.cards.bottom;
  return { ...m, hold: across, cards: { ...m.cards,
    start: { ...m.cards.start, pose: start }, bottom: { ...low, pose: far },
    up: { ...m.cards.up, pose: put(m.cards.up.pose, [mid(top[0], bottom[0]), mid(top[1], bottom[1])]) },
    setup: undefined, finish: undefined } };
}

function squat() {
  const m = MOVES['bodyweight-squat'];
  const pose = (base, hip, lean, wrist) => ({ ...base, hip, lean, arms: { near: arm(wrist, 1), far: arm(shift(wrist, [-1, -1]), 1) } });
  const start = pose(m.cards.start.pose, [102, 97.3], 2, [157.6, 58.7]);
  const bottom = pose(m.cards.bottom.pose, [84, 142.4], 35, [165.5, 109]);
  return { ...m, cards: { ...m.cards, start: { ...m.cards.start, pose: start }, bottom: { ...m.cards.bottom, pose: bottom }, up: { ...m.cards.up, pose: blend(start, bottom, 0.45) } } };
}

function row() {
  const m = MOVES.row;
  const pose = (wrist) => ({ ...m.cards.start.pose, hip: [80, 99.5], lean: 68, arms: { near: arm(wrist, 1), far: arm([136.5, 134], 1) } });
  const [long, top] = [pose([125.5, 136]), pose([97, 112])];
  return { ...m, cards: { ...m.cards, start: { ...m.cards.start, pose: long }, top: { ...m.cards.top, pose: top }, down: { ...m.cards.down, pose: tween(top, long, 0.5) },
    mistake: { ...m.cards.mistake, pose: { ...pose([108, 100]), lean: 52 } } } };
}

function curl() {
  const m = MOVES.curl;
  const pose = (base, deg, far) => { const near = curlHand(deg, { upperDeg: 0 }); return { ...base, arms: { near: arm(near, 1), far: arm(shift(near, far), 1) } }; };
  return { ...m, cards: { ...m.cards, start: { ...m.cards.start, pose: pose(m.cards.start.pose, 84, [-2, 0]) }, top: { ...m.cards.top, pose: pose(m.cards.top.pose, -48, [-1, 0]) }, down: { ...m.cards.down, pose: pose(m.cards.down.pose, 22, [-2, 0]) } } };
}

/** The move with other body positions at the two ends of its rep; wrist(pose) says where the hands go. */
function posed(id, start, end, wrist, bend = 1) {
  const m = MOVES[id];
  const [out, back] = [farCard(m), backCard(m)];
  const put = (base, at) => { const p = { ...base, ...at }; const w = wrist(p); return { ...p, arms: { near: arm(w, bend), far: arm(shift(w, [-1, 0]), bend) } }; };
  const [a, b] = [put(m.cards.start.pose, start), put(m.cards[out].pose, end)];
  return { ...m, cards: { ...m.cards, start: { ...m.cards.start, pose: a }, [out]: { ...m.cards[out], pose: b }, [back]: { ...m.cards[back], pose: tween(a, b, 0.45) } } };
}
/** Where a leaning trunk's shoulder is, and a point at (ahead, below) of it. */
const shoulder = ({ hip, lean }) => [hip[0] + 48 * Math.sin((lean * Math.PI) / 180), hip[1] - 48 * Math.cos((lean * Math.PI) / 180)];
const hang = (p) => shift(shoulder(p), [0.5, 54.9]);
const chest = (p) => shift(shoulder(p), [15 * Math.cos((p.lean * Math.PI) / 180) - 7 * Math.sin((p.lean * Math.PI) / 180), 15 * Math.sin((p.lean * Math.PI) / 180) + 7 * Math.cos((p.lean * Math.PI) / 180)]);

/** By lift, a move whose rep passes its sheet. */
export const RIGHT = {
  'db-bench': press('db-bench', { top: [[126, 73.3], [126, 100.2]], bottom: [[112, 106.8], [112, 133.8]] }),
  'incline-press': press('incline-press', { top: [[125.6, 48.4], [125.6, 75.3]], bottom: [[112.1, 87.2], [112.1, 114.2]] }),
  'bodyweight-squat': squat(), row: row(), curl: curl(),
  rdl: posed('rdl', { hip: [96.9, 98.1], lean: 2 }, { hip: [83.6, 101.8], lean: 72 }, onLegs),
  'split-squat': posed('split-squat', { hip: [107, 101], lean: 4 }, { hip: [110, 133], lean: 15 }, hang),
  'goblet-squat': posed('goblet-squat', { hip: [102, 97.3], lean: 2 }, { hip: [87, 142], lean: 28 }, chest),
};
