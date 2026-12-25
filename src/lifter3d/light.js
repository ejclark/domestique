/** The room's light, floor and backdrop, from a look (looks.js). Everything here is plain enough for a phone to draw live. */
import * as T from './vendor/three.js';

/** A small random number maker, the same every time, so a picture never flickers between two films. */
function dice(seed = 7) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };
/** Fine grain over a dark picture, so soft fades don't show as rings once a clip is squeezed. */
function grain(x, w, h, much) { const d = x.getImageData(0, 0, w, h), roll = dice(); for (let i = 0; i < d.data.length; i += 4) { const n = (roll() - 0.5) * much; for (let k = 0; k < 3; k++) d.data[i + k] += n; } x.putImageData(d, 0, 0); }

/** What is behind him: a soft glow that stays behind the middle of the picture whatever the camera does. */
export function backdrop({ mid, edge, at }) {
  const t = new T.CanvasTexture(canvas(512, 288, (x, w, h) => { const g = x.createRadialGradient(w * at[0], h * at[1], 0, w * at[0], h * at[1], w * 0.62); g.addColorStop(0, css(mid)); g.addColorStop(1, css(edge)); x.fillStyle = g; x.fillRect(0, 0, w, h); grain(x, w, h, 5); }));
  t.colorSpace = T.SRGBColorSpace; return t;
}
/** Rubber flooring seen from standing height: flecks, and the joints between tiles. White is the floor's own color. */
function flooring({ fleck, tile }) {
  const n = 512, t = new T.CanvasTexture(canvas(n, n, (x) => {
    x.fillStyle = '#bdbdbd'; x.fillRect(0, 0, n, n); const roll = dice(11);
    for (let i = 0; i < 2600 * fleck; i++) { const s = 1 + roll() * 2.6, v = roll() < 0.35 ? 255 : 95 + roll() * 60; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(roll() * n, roll() * n, s, s * (0.5 + roll())); }
    grain(x, n, n, 26); if (tile) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(0, 0, n, 3); x.fillRect(0, 0, 3, n); }
  }));
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(9 / (tile || 1.3), 9 / (tile || 1.3)); return t;
}
/** The floor: lit and shadowed, melting into the backdrop, with a soft dark patch where something stands on it. */
export function makeFloor({ floor, under }) {
  const mat = new T.MeshLambertMaterial({ color: floor.color, map: flooring(floor), transparent: true, dithering: true }), touch = { value: Array.from({ length: SPOTS }, () => new T.Vector4(0, 0, 1, 0)) }, long = { value: Array.from({ length: SPOTS }, () => new T.Vector2(1, 0)) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { touch, lie: long, fade: { value: new T.Vector2(floor.near, floor.far) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vec2(position.x, -position.y);');
    // each spot is an ellipse: middle, half length, how dark; and which way it lies times how thin it is
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAt; uniform vec2 fade; uniform vec4 touch[${SPOTS}]; uniform vec2 lie[${SPOTS}];
float dark() { float k = 1.0; for (int i = 0; i < ${SPOTS}; i++) { vec4 s = touch[i]; if (s.w <= 0.0) continue; vec2 d = vAt - s.xy, u = normalize(lie[i]); float thin = length(lie[i]); vec2 q = vec2(dot(d, u), dot(d, vec2(-u.y, u.x)) / thin) / s.z; float r = dot(q, q); if (r < 4.0) k *= 1.0 - s.w * exp(-r * 1.6); } return k; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= dark(); diffuseColor.a *= 1.0 - smoothstep(fade.x, fade.y, length(vAt - vec2(0.2, 0.0)));\n#include <opaque_fragment>');
  };
  const m = new T.Mesh(new T.PlaneGeometry(9, 9), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  /** Where things touch: [{ at: [x, z], half: metres, thin: 0..1, way: [x, z], dark: 0..1 }]. */
  m.userData.touch = (spots) => { for (let i = 0; i < SPOTS; i++) { const s = spots[i]; if (!s) { touch.value[i].w = 0; continue; } touch.value[i].set(s.at[0], s.at[1], s.half, s.dark * under); const l = Math.hypot(...s.way) || 1; long.value[i].set((s.way[0] / l) * s.thin, (s.way[1] / l) * s.thin); } };
  return m;
}
const SPOTS = 6;

/** The lamps, and what the steel reflects. Answers { key, all }. */
export function makeLights(renderer, scene, look, { shadow = 2048 } = {}) {
  const lamp = ({ color, power, at }) => { const l = new T.DirectionalLight(color, power); l.position.set(...at); scene.add(l); return l; };
  const key = lamp(look.key); key.target.position.set(0.1, 0.4, 0); scene.add(key.target); key.castShadow = shadow > 0; key.shadow.mapSize.set(shadow || 1, shadow || 1); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  const all = [key, ...look.rims.map(lamp)], sky = new T.HemisphereLight(look.sky.above, look.sky.below, look.sky.power); scene.add(sky); all.push(sky);
  // a dark studio with soft boxes, seen only in the steel, the vinyl and the edges of the body
  const room = new T.Scene(), box = (x, y, z, w, h, d, k, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); }, { warm } = look.room, cool = new T.Color(0x8fb4ff).lerp(new T.Color(0xffd6a8), warm).getHex();
  room.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x0a1020, side: T.BackSide })));
  box(0, 5.5, 2, 6, 0.1, 4, 9, 0xffffff); box(-8, 2, -5, 0.1, 5, 6, 5, cool); box(8, 2, -5, 0.1, 5, 5, 6, cool); box(0, 1, 9, 6, 2, 0.1, 1.2, 0xffffff);
  const pm = new T.PMREMGenerator(renderer), reflect = pm.fromScene(room, 0.03).texture; pm.dispose();
  return { key, all, reflect };
}
