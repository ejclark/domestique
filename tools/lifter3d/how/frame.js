/** Where the camera of a lift's how-to pictures stands: how.html films from here, and pair.js finds his joints in those same pictures. */
import { fit } from '../../../src/lifter3d/views.js';
import { camera } from '../../../src/lifter3d/swing.js';
import { edges } from '../../../src/lifter3d/lift.js';
import { whereIs, edges as ends } from '../../../src/lifter3d/lifts/where.js';
import { pads, BENCH } from '../../../src/lifter3d/bench.js';
import { SPOTS, PLAIN } from '../../../src/lifter3d/spots.js';
import { viewOf } from './scenes.js';

const ROOM = [0.04, 0.04, 0.05, 0.05];
/** Everything a picture has to have in it: him, what he holds and what lies there; the bench alone when he isn't there. */
const over = ({ joints: j }) => [...['L', 'R'].map((s) => j[s].wrist.map((v, i) => v + (v - j[s].elbow[i]) * 0.72)), ...[[j.crown, 0.11], [j.L.knee, 0.09], [j.R.knee, 0.09], [j.L.ankle, 0.12], [j.R.ankle, 0.12]].flatMap(([p, r]) => [[1, 0], [-1, 0], [0, 1]].map(([x, y]) => [p[0] + x * r, p[1] + y * r, p[2]]))]; // his fingers and hair, and knees and shoes in the air, reach past his joints
const keeps = (m) => [...(m.empty ? [] : [...edges(m.solved, false), ...over(m.solved)]), ...m.gear.filter((g) => g.kind !== 'toes').flatMap((g) => ends(g, whereIs(g, m.solved, m.k))), ...(m.empty && m.bench ? Object.values(pads(m.bench)).flatMap((p) => [p.from, p.from.map((v, i) => v + p.along[i] * p.long)]).flatMap(([x, y]) => [[x, y, BENCH.wide / 2], [x, 0, -0.2]]) : [])];
/** Everything of every step is in every camera, so he keeps his size on the whole page, and his place in the pictures seen from one side. @param {object} all momentsOf(id) @returns {(m: object) => object} the camera of a moment */
export function camerasOf(id, all, aspect = 1) {
  const main = (SPOTS[id] ?? PLAIN).main, points = Object.values(all).flatMap(keeps);
  return (m) => fit(camera({ at: [0, 0.8, 0], tall: 2, ...viewOf(m, main) }), points, aspect, ROOM);
}
