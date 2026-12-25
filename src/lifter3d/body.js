/** The baked body, read into numbers. No three.js here, so a test can read it too. */
import { makeRig } from './rig.js';

/** Read the baked body. */
export async function loadBody(base = new URL('./body/', import.meta.url)) {
  const [info, bin] = await Promise.all([fetch(new URL('body.json', base)).then((r) => r.json()), fetch(new URL('body.bin', base)).then((r) => r.arrayBuffer())]);
  return unpack(info, bin);
}
/** The bytes as numbers: see tools/lifter3d/bake.mjs for the order. */
export function unpack(info, bin) {
  const n = info.points, total = Object.values(info.parts).reduce((a, b) => a + b, 0);
  const raw = new Uint16Array(bin, 0, n * 3), index = new Uint16Array(bin, n * 6, total);
  const at = n * 6 + total * 2, who = new Uint8Array(bin, at, n * 4), how = new Uint8Array(bin, at + n * 4, n * 4);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = info.lo[i % 3] + (raw[i] / 65535) * (info.hi[i % 3] - info.lo[i % 3]);
  return { info, rig: makeRig(info.bones), pos, index, who, how };
}
