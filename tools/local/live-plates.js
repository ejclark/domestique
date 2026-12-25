/**
 * The adjustable dumbbell in its stand, running on the big screen: down into the stand, the dials turn, and up with the plates that
 * weight needs while the rest stay behind; then back again (live.mjs puts it in the page, live-versions.js has the calls).
 *
 *   from: 25, to: 52.5     pace: 0.8     freeze: 'down' | 'up' | false     camera: { round, up, near }     light: 1.2
 */
import * as T from 'app/src/lifter3d/vendor/three.js';
import { LOOKS, LOOK } from 'app/src/lifter3d/looks.js';
import { backdrop, makeFloor, makeLights } from 'app/src/lifter3d/light.js';
import { makeDialBell, makeStand } from 'app/src/lifter3d/dial-bell.js';
import { DIAL, SETTINGS, setting } from 'app/src/lifter3d/dial-stack.js';
import { paint } from 'app/src/lifter3d/lifter.js';

const spec = window.liveSpec;
const born = performance.now();
const DOWN = 0.8, TURN = 1.1, UP = 0.9, HOLD = 1.6; // seconds
const ONE = DOWN + TURN + UP + HOLD;
const LIFT = 0.27; // metres it comes up out of the stand
const SEAT = { round: 31, up: 14, tall: 0.66 };
const KNOWN = { from: 'number', to: 'number', pace: 'number', freeze: null, camera: 'object', light: 'number' };

const look = LOOKS[LOOK];
const r = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, powerPreference: 'high-performance' });
r.shadowMap.enabled = true; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = look.exposure;
const scene = new T.Scene();
scene.background = backdrop(look.back);
const { reflect, front } = makeLights(r, scene, look, { shadow: 2048 });
const ground = makeFloor(look);
ground.userData.touch([{ at: [0, 0], half: 0.3, thin: 0.62, way: [0, 1], dark: 0.7 }]); // one soft patch under the stand; untold, all six lie there black
scene.add(ground);
const wear3d = Object.fromEntries(Object.entries(look.gear).map(([k, [c, a, m = 0]]) => [k, paint(c, a, m, { envMap: reflect, envMapIntensity: look.room.power })]));
const standWear = { ...wear3d, dark: paint(0x46546f, 0.55, 0.2, { envMap: reflect, envMapIntensity: look.room.power }) }; // lighter than in the gym: its edges have to show across a room
const cam = new T.PerspectiveCamera(24, 1, 0.05, 40);
const kept = new Map();
const one = (name, make) => { if (!kept.has(name)) { const g = make(); g.visible = false; scene.add(g); kept.set(name, g); } return kept.get(name); };
const floor = () => one('s5', () => makeStand(5, standWear)).userData.up;
const soft = (u) => { const x = Math.min(Math.max(u, 0), 1); return x * x * (3 - 2 * x); };

let now = {}, sec = 0, last = null;
const ends = () => [now.from ?? spec.at.from, now.to ?? spec.at.to].map((lb) => SETTINGS.indexOf(setting(lb)));
function draw() {
  const [a0, b0] = ends();
  const still = { up: ONE - 0.1, down: DOWN }[now.freeze];
  const at = still ?? sec % (2 * ONE);
  const back = at >= ONE;
  const t = back ? at - ONE : at;
  const [a, b] = back ? [b0, a0] : [a0, b0];
  const lb = SETTINGS[Math.round(a + (b - a) * soft((t - DOWN) / TURN))];
  const high = t < DOWN ? 1 - soft(t / DOWN) : soft((t - DOWN - TURN) / UP);
  for (const g of kept.values()) g.visible = false;
  const stand = one(`s${lb}`, () => makeStand(lb, standWear)), bell = one(`d${lb}`, () => { const g = makeDialBell(lb, wear3d); g.rotation.z = -Math.PI / 2; return g; });
  stand.visible = bell.visible = true;
  bell.position.set(0, floor() + 0.001 + LIFT * high, 0);
  const o = { ...SEAT, ...now.camera }, d = o.tall / (o.near ?? 1) / 2 / Math.tan((12 * Math.PI) / 180), [u, v] = [(o.round * Math.PI) / 180, (o.up * Math.PI) / 180];
  const from = [Math.sin(u) * Math.cos(v) * d, 0.23 + Math.sin(v) * d, Math.cos(u) * Math.cos(v) * d];
  cam.position.set(...from); cam.lookAt(0, 0.23, 0);
  front?.position.set(...from); front?.target.position.set(0, 0.23, 0);
  r.render(scene, cam);
}
function size() { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size);
function tick() {
  const n = performance.now();
  if (last !== null) sec += Math.min((n - last) / 1000, 0.25) * (now.pace ?? 1);
  last = n;
  draw();
  requestAnimationFrame(tick);
}

const V = window.liveVersions({
  first: spec.tweaks ?? {}, wear: (v) => { now = v; r.toneMappingExposure = look.exposure * 1.35 * (v.light ?? 1); }, look: () => [], fromStart: () => '',
  unknown: (o) => Object.entries(o).filter(([k, v]) => !(k in KNOWN) || (v !== null && KNOWN[k] && typeof v !== KNOWN[k])).map(([k]) => k),
  names: () => ({ names: Object.keys(KNOWN), weights: SETTINGS, camera: { ...SEAT, ...now.camera } }),
  more: () => ({ screen: 'plates' }),
});
V.wear();
size();
{ const [a, b] = ends(); for (let i = Math.min(a, b); i <= Math.max(a, b); i += 1) { const lb = SETTINGS[i]; one(`s${lb}`, () => makeStand(lb, standWear)); one(`d${lb}`, () => { const g = makeDialBell(lb, wear3d); g.rotation.z = -Math.PI / 2; return g; }); } }
draw();
document.documentElement.classList.remove('live-wait');
V.ready({ tookMs: Math.round(performance.now() - born) });
requestAnimationFrame(tick);
