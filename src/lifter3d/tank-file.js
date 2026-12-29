/** The tank's baked file read into numbers, and which triangles are cloth. No three.js here. How it was made: tools/lifter3d/tank/README.md. */

/** Metres one step of the file means: how far off, and how far inside the edge. */
export const STEP = { off: 0.00025, edge: 0.0005 };
/** Skin deeper under the cloth than this isn't drawn at all, metres. Round the armholes and straps far more is kept: there skin slides under the cloth as the arm goes up, and what was covered comes into the open. */
export const UNDER = 0.007, SLIDES = 0.024;
export const under = (pos, i) => (Math.abs(pos[i * 3]) > 0.04 && pos[i * 3 + 1] > 1.18 ? SLIDES : UNDER);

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

/** Bones that turn or swell with the arm. A strap that followed them would fold into the shoulder as the arm goes up (seen in the overhead press, Dec 29), so the cloth goes with the collarbone in their place, and with the chest where the skin goes with the neck. */
const ARM = /^(cap|shoulder01|upperarm01|upperarm02|delt|trap|elbow)\.([LR])$/;
/** Where the cloth follows its own bones, metres high at rest: from the lower ribs up. */
const FROM = 1.15;
/**
 * Which bones carry each point of the cloth, and how much: the skin's own shares with the arm's given to the collarbone, then evened out along the cloth, so a strap stays one smooth band from chest to back.
 * @param {{ pos: Float32Array, who: Uint8Array, how: Uint8Array, info: { bones: { name: string }[] } }} body @param {Uint16Array} cloth its triangles @param {number} [rounds] how far it is evened out
 * @returns {{ who: Uint8Array, how: Uint8Array }} four bones a point, as the skin has them; points that are not cloth keep the skin's
 */
export function shares({ pos, who, how, info: { bones } }, cloth, rounds = 14) {
  const name = bones.map((b) => b.name), to = name.map((n, i) => { const m = n.match(ARM); return m ? name.indexOf(`clavicle.${m[2]}`) : n.startsWith('neck') ? name.indexOf('spine01') : i; }), mine = [...new Set(cloth)].filter((i) => pos[i * 3 + 1] > FROM), at = new Map(mine.map((i, k) => [i, k])), used = [...new Set(mine.flatMap((i) => [0, 1, 2, 3].map((k) => to[who[i * 4 + k]])))], slot = new Map(used.map((b, k) => [b, k])), wide = used.length;
  let W = new Float32Array(mine.length * wide), next = W.slice(); const beside = mine.map(() => new Set());
  mine.forEach((i, m) => { for (let k = 0; k < 4; k++) W[m * wide + slot.get(to[who[i * 4 + k]])] += how[i * 4 + k] / 255; });
  for (let t = 0; t < cloth.length; t += 3) for (let k = 0; k < 3; k++) { const a = at.get(cloth[t + k]), b = at.get(cloth[t + ((k + 1) % 3)]); if (a !== undefined && b !== undefined) { beside[a].add(b); beside[b].add(a); } }
  const near = beside.map((s) => [...s]), much = mine.map((i) => Math.min((pos[i * 3 + 1] - FROM) / 0.05, 1) * 0.8); // none at its lower end, where it goes with the skin again
  for (let r = 0; r < rounds; r++) { near.forEach((list, m) => { for (let c = 0; c < wide; c++) { let sum = 0; for (const o of list) sum += W[o * wide + c]; const own = W[m * wide + c]; next[m * wide + c] = list.length ? own + (sum / list.length - own) * much[m] : own; } }); [W, next] = [next, W]; }
  const whoC = Uint8Array.from(who), howC = Uint8Array.from(how);
  mine.forEach((i, m) => {
    const top = used.map((b, c) => [W[m * wide + c], b]).sort((x, y) => y[0] - x[0]).slice(0, 4), all = top.reduce((a, [w]) => a + w, 0); let left = 255;
    for (let k = 3; k >= 0; k--) { const [w, b] = top[k] ?? [0, 0], v = k ? Math.round((w / all) * 255) : left; left -= v; whoC[i * 4 + k] = b; howC[i * 4 + k] = v; }
  });
  return { who: whoC, how: howC };
}
