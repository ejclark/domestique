/** The tank's baked file read into numbers, and which triangles are cloth. No three.js here. How it was made: tools/lifter3d/tank/README.md. */

/** Metres one step of the file means: how far off, and how far inside the edge. */
export const STEP = { off: 0.00025, edge: 0.0005 };
/** Skin deeper under the cloth than this isn't drawn at all, metres. Where skin folds over itself, in the armpit and on the shoulder's top with the arm overhead, almost none is kept. */
export const UNDER = 0.007, IN_FOLD = 0.0015;
export const under = (pos, i) => { const x = Math.abs(pos[i * 3]), y = pos[i * 3 + 1]; return (x > 0.175 && y < 1.36) || (x > 0.125 && y > 1.41) ? IN_FOLD : UNDER; };

/** The file's bytes as numbers, or null when there is no tank for this body. @param {ArrayBuffer|null} bin @param {number} points */
export function readTank(bin, points) {
  if (!bin || bin.byteLength !== points * 4) return null;
  const b = new Int8Array(bin), off = new Float32Array(points * 3), edge = new Float32Array(points);
  for (let i = 0; i < points; i++) { for (let k = 0; k < 3; k++) off[i * 3 + k] = b[k * points + i] * STEP.off; edge[i] = b[3 * points + i] * STEP.edge; }
  return { off, edge };
}
/** The triangles of the cloth, and those of the skin that are left to draw while he wears it. @param {Uint16Array} index the skin's triangles @param {Float32Array} edge @param {Float32Array} pos the body at rest */
export function layers(index, edge, pos) {
  const cloth = [], skin = [];
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]], e = t.map((p) => edge[p]);
    if (Math.max(...e) > 0 && Math.min(...e) > -0.06) cloth.push(...t);
    if (t.some((p) => edge[p] <= under(pos, p))) skin.push(...t);
  }
  return { cloth: new Uint16Array(cloth), skin: new Uint16Array(skin) };
}
