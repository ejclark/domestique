/** The room's light, floor and backdrop, from a look (looks.ts). Everything here is plain enough for a phone to draw live. */
import * as T from './vendor/three.js';

/** A small random number maker, the same every time, so a picture never flickers between two films. */
function dice(seed = 7) { let s = seed; return () => (s = next(s)) / 2147483647; }
/** s * 16807 % 2147483647, in whole numbers of 32 bits: a phone rolls it four million times for one floor. */
function next(s) { const hi = 16807 * (s >>> 16); let lo = 16807 * (s & 0xffff) + ((hi & 0x7fff) << 16) + (hi >>> 15); if (lo > 2147483647) lo -= 2147483647; return lo; }
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d', READ), w, h); return c; };
/** These are painted, read back for their grain and then only laid down once: kept out of the graphics card, which would stand still to give them back. */
const READ: CanvasRenderingContext2DSettings = { willReadFrequently: true };
/** Fine grain over a dark picture, so soft fades don't show as rings once a clip is squeezed. */
function grain(x, w, h, much) { const all = x.getImageData(0, 0, w, h), d = all.data; let s = 7; for (let i = 0; i < d.length; i += 4) { s = next(s); const n = (s / 2147483647 - 0.5) * much; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(all, 0, 0); }

/** What is behind him: a soft glow that stays behind the middle of the picture whatever the camera does. */
export function backdrop({ mid, edge, at }) {
  const t = new T.CanvasTexture(canvas(512, 288, (x, w, h) => { const g = x.createRadialGradient(w * at[0], h * at[1], 0, w * at[0], h * at[1], w * 0.62); g.addColorStop(0, css(mid)); g.addColorStop(1, css(edge)); x.fillStyle = g; x.fillRect(0, 0, w, h); grain(x, w, h, 5); }));
  t.colorSpace = T.SRGBColorSpace; return t;
}
/**
 * The floor's picture, light and all: flecked rubber, the joints between tiles, and a pool of light that dies into the
 * backdrop. Its light is painted in, so a phone (or this machine, with no graphics card) only has to lay it down.
 */
function flooring({ color, mat, fleck, tile, near, far }, n = 2048) {
  const size = FLOOR, a = document.createElement('canvas'); a.width = a.height = n; const x = a.getContext('2d', READ), roll = dice(11), m = n / size, fine = n / 2048;
  x.fillStyle = css(color); x.fillRect(0, 0, n, n);
  for (let i = 0; i < 26000 * fleck; i++) { const v = roll() < 0.4; x.fillStyle = v ? `rgba(255,255,255,${0.1 + roll() * 0.25})` : `rgba(0,0,0,${0.15 + roll() * 0.3})`; const s = (1 + roll() * 2.2) * fine; x.fillRect(roll() * n, roll() * n, s, s); }
  if (tile) { x.fillStyle = 'rgba(0,0,0,0.55)'; for (let k = 0; k <= size / tile; k++) { x.fillRect(k * tile * m, 0, 2 * fine, n); x.fillRect(0, k * tile * m, n, 2 * fine); } }
  if (mat) { // 2.6 by 1.9 m, soft corners, a thin worn edge, and light that falls off a little toward its ends
    const [w, d, r] = [2.6 * m, 1.9 * m, 0.05 * m], [a0, b0] = [n / 2 - w / 2, n / 2 - d / 2]; x.beginPath(); x.roundRect(a0, b0, w, d, r); x.fillStyle = css(mat); x.fill();
    x.save(); x.clip(); const g = x.createRadialGradient(n / 2, n / 2, 0.3 * m, n / 2, n / 2, 1.5 * m); g.addColorStop(0, 'rgba(255,255,255,0.055)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.fillRect(a0, b0, w, d); x.restore();
    x.lineWidth = 3 * fine; x.strokeStyle = 'rgba(190,205,235,0.2)'; x.stroke();
  }
  grain(x, n, n, 6);
  x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(n / 2, n / 2, near * m, n / 2, n / 2, far * m); for (let i = 0; i <= 10; i++) { const u = i / 10; g.addColorStop(u, `rgba(0,0,0,${(1 - u * u * (3 - 2 * u)).toFixed(3)})`); } x.fillStyle = g; x.fillRect(0, 0, n, n);
  const t = new T.CanvasTexture(a); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const FLOOR = 9, SPOTS = 6;
/** The floor: its picture, the lamp's shadow on it, and a soft dark patch under whatever stands there. */
export function makeFloor({ floor, under, shade = 0.62 }, { fine = true, dots }: { fine?: boolean; dots?: any } = {}) {
  const g = new T.Group(), flat = (w, h, mat, y, order) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = order; return m; };
  const map = flooring(floor, dots); if (!fine) map.anisotropy = 1;
  const ground = flat(FLOOR, FLOOR, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 0, -3); ground.position.x = 0.2;
  const shadow = flat(4.4, 4.4, new T.ShadowMaterial({ opacity: shade, depthWrite: false }), 0.0005, -2); shadow.receiveShadow = true; g.add(ground, shadow);
  const blob = new T.CanvasTexture(canvas(128, 128, (x) => { const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) { const u = i / 12; r.addColorStop(u, `rgba(0,0,0,${(Math.exp(-u * u * 5) * (1 - u ** 4)).toFixed(3)})`); } x.fillStyle = r; x.fillRect(0, 0, 128, 128); }));
  const patches = Array.from({ length: SPOTS }, () => { const h = new T.Group(), m = flat(4, 4, new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), 0.001, -1); h.add(m); g.add(h); return h; });
  /** Where things touch: [{ at: [x, z], half: metres, thin: 0..1, way: [x, z], dark: 0..1 }]. */
  g.userData.touch = (spots) => patches.forEach((p, i) => { const s = spots[i], dark = (s?.dark ?? 0) * under; p.visible = dark > 0.01; if (!p.visible) return; p.position.set(s.at[0], 0, s.at[1]); p.rotation.y = -Math.atan2(s.way[1], s.way[0]); p.scale.set(s.half, 1, s.half * s.thin); p.children[0].material.opacity = dark; });
  return g;
}

/** A lamp's color as the renderer counts it: [red, green, blue], 0..1 each. */
const linear = (c) => [16, 8, 0].map((k) => { const v = ((c >> k) & 255) / 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; });
/**
 * How much red, green and blue light falls on skin that faces the camera, for a camera in direction d (a line from him to it). The lamp hangs
 * over him and the lights behind him are blue, so from above he was a much paler man than from the side, and from behind a grayer one. stage.ts
 * evens the lamps out by this, as a camera sets its white, and his skin keeps one tone.
 */
export function onSkin(look, d) {
  const len = Math.hypot(...d) || 1, u = d.map((v) => v / len);
  // a body is round: the side to the camera and what is turned half away from it, up, down, left and right
  const flat = Math.hypot(u[0], u[2]), side = flat > 0.05 ? [u[2] / flat, 0, -u[0] / flat] : [1, 0, 0], high = [u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]];
  const faces = [u, u, ...([[high, 1], [high, -1], [side, 1], [side, -1]] as [number[], number][]).map(([v, s]) => u.map((x, i) => (x + s * v[i]) * Math.SQRT1_2))];
  const lamps = [look.key, ...look.rims].map(({ color, power, at }) => ({ color: linear(color), power, at: at.map((v) => v / Math.hypot(...at)) }));
  if (look.front) lamps.push({ color: linear(FRONT), power: look.front, at: u });
  const above = linear(look.sky.above), below = linear(look.sky.below), sum = [0, 0, 0];
  for (const n of faces) for (let c = 0; c < 3; c += 1) {
    sum[c] += look.sky.power * (below[c] + (above[c] - below[c]) * (0.5 + 0.5 * n[1]));
    for (const l of lamps) sum[c] += l.power * l.color[c] * Math.max(n[0] * l.at[0] + n[1] * l.at[1] + n[2] * l.at[2], 0);
  }
  return sum.map((v) => v / faces.length);
}
/** The view every other is matched to: a man standing, seen from his front, a little to the side. */
export const PLAINLY = [-0.905, 0.052, 0.422];
/** The light that stands by the camera. */
const FRONT = 0xfff3e6;

/** The lamps, and what the steel reflects. Answers { key, all, reflect, front }. */
export function makeLights(renderer, scene, look, { shadow = 2048 }: { shadow?: number } = {}) {
  const lamp = ({ color, power, at }) => { const l = new T.DirectionalLight(color, power); l.position.set(...at); scene.add(l); return l; };
  const key = lamp(look.key); key.target.position.set(0.1, 0.4, 0); scene.add(key.target); key.castShadow = shadow > 0; key.shadow.mapSize.set(shadow || 1, shadow || 1); key.shadow.bias = -0.0015; key.shadow.normalBias = 0.03; key.shadow.radius = 5; key.shadow.intensity = 0.62; // a shadow on him is a shade, never a hole
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  const all = [key, ...look.rims.map(lamp)], sky = new T.HemisphereLight(look.sky.above, look.sky.below, look.sky.power); scene.add(sky); all.push(sky);
  const front = look.front ? lamp({ color: FRONT, power: look.front, at: [0, 1, 4] }) : null; if (front) { all.push(front); scene.add(front.target); }
  // a dark studio with soft boxes, seen only in the steel, the vinyl and the edges of the body
  const room = new T.Scene(), box = (x, y, z, w, h, d, k, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); }, { warm } = look.room, cool = new T.Color(0x8fb4ff).lerp(new T.Color(0xffd6a8), warm).getHex();
  room.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x0a1020, side: T.BackSide })));
  box(0, 5.5, 2, 6, 0.1, 4, 9, 0xffffff); box(-8, 2, -5, 0.1, 5, 6, 5, cool); box(8, 2, -5, 0.1, 5, 5, 6, cool); box(0, 1, 9, 6, 2, 0.1, 1.2, 0xffffff);
  const pm = new T.PMREMGenerator(renderer), reflect = pm.fromScene(room, 0.03).texture; pm.dispose();
  return { key, all, reflect, front };
}
