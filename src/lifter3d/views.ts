/** Where the camera stands. */
import * as T from './vendor/three.js';

/**
 * Bring a camera nearer or farther along its own line, and slide it, until these points just fill the picture.
 * room: what to leave free, as shares of the picture [left, right, bottom, top].
 * Where the width decides there is height to spare: it is over him, so his feet stay by the line he stands on (strength-set.css).
 */
export function fit(cam, points, aspect, room = [0.05, 0.05, 0.06, 0.06]) {
  const c = new T.PerspectiveCamera(cam.fov, aspect, 0.05, 40), from = new T.Vector3(...cam.from), to = new T.Vector3(...cam.to), v = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), way = new T.Vector3();
  const want = { x: [-1 + 2 * room[0], 1 - 2 * room[1]], y: [-1 + 2 * room[2], 1 - 2 * room[3]] };
  for (let n = 0; n < 24; n++) {
    c.position.copy(from); c.lookAt(to); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const b = { x: [9, -9], y: [9, -9] }; for (const p of points) { v.set(...p).project(c); for (const a of ['x', 'y']) { b[a][0] = Math.min(b[a][0], v[a]); b[a][1] = Math.max(b[a][1], v[a]); } }
    const across = (b.x[1] - b.x[0]) / (want.x[1] - want.x[0]), tall = (b.y[1] - b.y[0]) / (want.y[1] - want.y[0]), k = Math.max(across, tall), low = across > tall, far = from.distanceTo(to), half = Math.tan((cam.fov * Math.PI) / 360) * far;
    side.setFromMatrixColumn(c.matrixWorld, 0); up.setFromMatrixColumn(c.matrixWorld, 1); way.subVectors(from, to).normalize();
    const dx = ((b.x[0] + b.x[1]) / 2 - (want.x[0] + want.x[1]) / 2) * half * aspect, dy = (low ? b.y[0] - want.y[0] : (b.y[0] + b.y[1]) / 2 - (want.y[0] + want.y[1]) / 2) * half;
    for (const p of [from, to]) p.addScaledVector(side, dx * 0.8).addScaledVector(up, dy * 0.8);
    from.addScaledVector(way, far * (k - 1) * 0.8);
  }
  return { ...cam, from: from.toArray(), to: to.toArray() };
}

