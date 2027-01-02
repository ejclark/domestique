/** The room: the body, the bench, the dumbbells and the light, drawn with three.js (vendor/three.js, loaded only when a lift is shown in 3D). */
import * as T from './vendor/three.js';
import { SIDES, sign } from './rig.ts';
import { turn, add, sub, mul, unit, cross, fromAxes } from './maths.ts';
import { BENCH } from './bench.ts';
import { slab } from './shapes.ts';
import { upright } from './dial-bell.ts';
import { oneWeight } from './weight.ts';
import { makeBell, makeMat, makeStep, bellSize } from './gear.ts';
import { makeBench } from './bench-frame.ts';
import { backdrop, makeFloor, makeLights, onSkin, PLAINLY } from './light.ts';
import { LOOKS, LOOK } from './looks.ts';
import { BASE, COLOR, makeBody, paint } from './lifter.ts';
import { FILM, outfit as dress } from './outfits.ts';



/** The same body as a flat blue shadow of where he was. Its nearest skin only, so it never shows its own insides. */
function makeGhost(body, pictures) {
  const g: ReturnType<typeof makeBody> & {flat?: object} = makeBody(body, { pictures }), flat = new T.MeshBasicMaterial({ color: 0x4f74c4, transparent: true, opacity: 0, depthWrite: false }), first = new T.MeshBasicMaterial({ colorWrite: false });
  for (const m of [flat, first]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 600 }); // where the two bodies share a place, the real one is in front
  const twins = [];
  g.group.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = false; m.material = flat; m.renderOrder = 6; twins.push(m); });
  for (const m of twins) { const t = m.clone(); t.material = first; t.renderOrder = 5; if (m.isSkinnedMesh) { t.bind(m.skeleton, m.bindMatrix); t.frustumCulled = false; } m.parent.add(t); }
  flat.depthFunc = T.LessEqualDepth; g.flat = flat; g.group.visible = false; return g;
}
/** Marks for a lesson: an arrow under the bench where he sat, and strips that light where the body should be held up. */
function makeMarks() {
  const g = new T.Group(), glow = (c) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false });
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(-0.055, -0.1); tri.lineTo(0.055, -0.1); tri.closePath();
  const seat = new T.Mesh(new T.ExtrudeGeometry(tri, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), glow(COLOR.work)); g.add(seat);
  const strip = (long) => { const m = new T.Mesh(slab(long, BENCH.wide + 0.02, 0.012, { r: 0.03, soft: 0.005 }), glow(COLOR.work)); g.add(m); return m; };
  const under = { head: strip(0.2), hips: strip(0.24) }, soles = SIDES.map(() => { const m = new T.Mesh(slab(0.32, 0.14, 0.012, { r: 0.05, soft: 0.005 }), glow(COLOR.work)); g.add(m); return m; });
  // the angle between the ribs and the upper arm, as a slice of light on each side
  const fans = SIDES.map(() => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; g.add(m); return m; });
  const fan = (i, S, along, arm, r) => { const v = [...S], t = [], n = 24, a = unit(along), b = unit(arm), w = Math.acos(Math.min(Math.max(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1), 1)); for (let k = 0; k <= n; k++) { const u = k / n, d = add(mul(a, Math.sin((1 - u) * w) / Math.sin(w)), mul(b, Math.sin(u * w) / Math.sin(w))); v.push(...add(S, mul(d, r)), ...add(S, mul(d, r + 0.022))); if (k) { const p = 1 + (k - 1) * 2; t.push(0, p, p + 2); } } const rim = []; for (let k = 0; k < n; k++) { const p = 1 + k * 2; rim.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } const q = fans[i].geometry; q.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); q.setIndex([...t, ...rim]); };
  return { group: g, seat, under, soles, fans, fan };
}

/** How hard the picture works, by machine: shadow map size, smoothed edges, dots a point of screen. */
export const QUALITY = { film: { shadow: 2048, smooth: true, dots: 1, bend: 'own' }, laptop: { shadow: 2048, smooth: true, dots: 1.5 }, phone: { shadow: 1024, smooth: true, dots: 1.5, floor: 1024 }, draft: { shadow: 512, smooth: false, dots: 1, bend: 'own' } };
/**
 * A whole stage in a canvas: draw(solved, camera). look: a name in looks.ts or a look itself. quality: a name in QUALITY. pictures: his skin's, if painting.ts has them ready.
 * outfit: what he wears from the start, a name in outfits.ts (`tank`, `bare`) or data like it; the app passes what they chose (strength/wears.ts).
 * set({ bench: { incline, seat, at: [x, z], turn } or false, mat, step: [x, z] or true or false, lb, bells: 'round' or 'dial' }) puts the gear out.
 */
export function makeStage(canvas, body, { width, height, look = LOOK, quality = 'film', ratio = QUALITY[quality].dots, pictures = null, outfit = 'plain', keep = quality === 'film' || quality === 'draft' }: { width?: any; height?: any; look?: any; quality?: string; ratio?: any; pictures?: any; outfit?: string; keep?: any } = {}) {
  const q = QUALITY[quality], L = typeof look === 'string' ? LOOKS[look] : look; Object.assign(COLOR, BASE, L.body);
  const r = new T.WebGLRenderer({ canvas, antialias: q.smooth, preserveDrawingBuffer: keep, powerPreference: 'high-performance' }); r.setPixelRatio(ratio); r.setSize(width, height, false);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = L.exposure;
  const scene = new T.Scene(); scene.background = backdrop(L.back);
  const { key, all, reflect, front } = makeLights(r, scene, L, q), floor = makeFloor(L, { fine: q.smooth, dots: q.floor }); scene.add(floor);
  const own = all.map((l) => [l.color.clone(), l.groundColor?.clone()]), usual = onSkin(L, PLAINLY); // one skin tone from every side (light.ts onSkin)
  const wear = Object.fromEntries(Object.entries<[number, number, number?]>(L.gear).map(([k, [color, rough, metal = 0]]) => [k, paint(color, rough, metal, { envMap: reflect, envMapIntensity: L.room.power })]));
  const lifter = makeBody(body, { bend: q.bend, pictures, outfit }), bench = makeBench(wear), mat = makeMat(wear), step = makeStep(wear), weight = oneWeight((lb, kind) => makeBell(lb, wear, kind)), bells = { L: weight.bell(), R: weight.bell() }; scene.add(lifter.group, bench, mat, step, bells.L, bells.R); mat.visible = step.visible = false;
  let man = null, worn = outfit; const wearAsDrawn = lifter.wear; lifter.wear = (want) => { worn = want; wearAsDrawn(man ? { ...dress(want), ...FILM } : want); };
  /** The film man takes the drawn one's place, on the same bones (film-man.ts): files from loadMan(). null: the drawn one again, and so it is where he can't be made. @returns the film man or null */
  const be = (files) => { if (man) { man.off(); man = null; } if (files) try { man = files.make(files, lifter, body, { lamps: all }); scene.add(man.group); } catch { lifter.meshes.skin.visible = true; } lifter.wear(worn); return man; };
  const marks = makeMarks(); scene.add(marks.group); let ghost = null; // the shadow of where he was is a whole second body: made when a lesson first shows one
  const cam = new T.PerspectiveCamera(30, width / height, 0.05, 40); let still = [];
  const set = (want: {bench?: {at?: number[], turn?: number}|null, mat?: number[]|boolean|null, step?: number[]|boolean|null, lb?: number|null, bells?: string, [more: string]: unknown} = {}) => {
    if (want.bench !== undefined) { bench.visible = !!want.bench; if (want.bench) { const { at = [0, 0], turn: way = 0 } = want.bench; bench.userData.set(want.bench); bench.position.set(at[0], 0, at[1]); bench.rotation.y = (way * Math.PI) / 180; } }
    if (want.mat !== undefined) { mat.visible = !!want.mat; if (Array.isArray(want.mat)) mat.position.set(want.mat[0], 0, want.mat[1]); }
    if (want.step !== undefined) { step.visible = !!want.step; if (Array.isArray(want.step)) step.position.set(want.step[0], 0, want.step[1]); }
    weight.set(want);
    // what always stands in the same place: the ends of the bench
    const out = (x, z) => { const t = bench.rotation.y, c = Math.cos(t), n = Math.sin(t); return [bench.position.x + x * c + z * n, bench.position.z - x * n + z * c]; }, across = [Math.sin(bench.rotation.y), Math.cos(bench.rotation.y)];
    still = bench.visible ? [{ at: out(BENCH.feet.seat[0], 0), half: 0.15, thin: 0.5, way: across, dark: 0.8 }, { at: out(BENCH.feet.back[0], 0), half: 0.36, thin: 0.2, way: across, dark: 0.8 }] : [];
  };
  set({ bench: {} });
  /** Where a dumbbell is: in his hand, or where it still lies on the way into a lift (way-in/lie-back.ts). */
  const bellAt = (solved, s) => { const b = solved.bells?.[s]; if (b?.palm) return b; const g = solved.grip[s]; return { at: g.at, axis: g.axis, palm: turn(g.q, body.rig[s].hand.palm) }; };
  /** Dark patches under what stands on the floor now: the shoes, and a dumbbell near the floor. */
  const touching = (solved, held) => [...still, ...SIDES.map((s) => { const b = solved.bones[foot[s]], w = turn(b.q, [0, 0, 1]), lift = Math.max(b.p[1] - 0.085, 0); return { at: [b.p[0] + w[0] * 0.05, b.p[2] + w[2] * 0.05], half: 0.17 + lift, thin: 0.42, way: [w[0], w[2]], dark: 0.85 * Math.max(1 - lift * 5, 0) }; }),
    ...SIDES.filter((s) => held && bells[s].visible).map((s) => { const g = bellAt(solved, s), up = Math.max(g.at[1] - bellSize(weight.lb()).r, 0); return { at: [g.at[0], g.at[2]], half: 0.17, thin: 0.45, way: [g.axis[0], g.axis[2]], dark: 0.8 * Math.max(1 - up * 4, 0) }; })];
  const foot = Object.fromEntries(SIDES.map((s) => [s, body.info.bones.findIndex((b) => b.name === `foot.${s}`)]));
  /**
   * Lesson marks for the next picture. seat: { x, tone, show }, touch: 0..1 the green where head, hips and feet are held,
   * shade: { solved, show } the shadow of where he was, sore: { at, show } the red spot. Nothing given: nothing shown.
   */
  const mark = ({ seat = null, touch = 0, shade = null, sore = null, fan = null, solved = null }: { seat?: any; touch?: number; shade?: any; sore?: any; fan?: any; solved?: any } = {}) => {
    SIDES.forEach((s, i) => { const m = marks.fans[i]; m.visible = (fan?.show ?? 0) > 0.01; if (!m.visible) return; const j = solved.joints[s], ribs = sub(solved.joints.hips, solved.joints.neck), over = [0, -0.02, 0]; marks.fan(i, add(j.shoulder, over), ribs, sub(j.elbow, j.shoulder), 0.25); m.material.color.set(fan.tone); m.material.opacity = fan.show * 0.5; });
    marks.seat.material.opacity = seat?.show ?? 0; if (seat) { marks.seat.material.color.set(seat.tone); marks.seat.position.set(seat.x, BENCH.top - 0.11, BENCH.wide / 2 + 0.05); }
    for (const m of [marks.under.head, marks.under.hips, ...marks.soles]) m.material.opacity = touch * 0.95;
    if (touch && solved) { const j = solved.joints; marks.under.head.position.set(j.crown[0] - 0.1, BENCH.top + 0.006, 0); marks.under.hips.position.set(j.hips[0] + 0.01, BENCH.top + 0.006, 0); SIDES.forEach((s, i) => { const a = j[s].ankle; marks.soles[i].position.set(a[0] - 0.066, 0.006, a[2] + sign(s) * 0.017); marks.soles[i].rotation.y = sign(s) * 0.24; }); }
    for (const m of [marks.seat, marks.under.head, marks.under.hips, ...marks.soles]) m.visible = m.material.opacity > 0.01;
    const back = (shade?.show ?? 0) > 0.01; if (back && !ghost) { ghost = makeGhost(body, pictures); scene.add(ghost.group); }
    if (ghost) ghost.group.visible = back; if (back) { ghost.pose(shade.solved); ghost.flat.opacity = shade.show * 0.42; }
    lifter.hurt.value = sore?.show ?? 0; if (sore) lifter.sore.value.set(...sore.at);
  };
  let turned = false;
  /** The picture will be shown the other way round (the other arm's set): the numbers on the weights are drawn so that they read right in it. */
  const mirrored = (yes) => { if (turned !== yes) bench.userData.mirrored?.(yes); turned = yes; };
  /** The canvas has another size from now on. */
  const size = (w, h) => { width = w; height = h; r.setSize(w, h, false); };
  /** One picture. held: true, false, or the one side that holds a dumbbell. load: how hard the muscles work, light: how much of a map's color to show at all, both 0..1. breath: 1 full, 0 let go. view: [left, bottom, width, height] of the canvas. lens: { full, from }, px: the picture is a part of a wider one this many px across, from this one on (live.ts lensOf). */
  const draw = (solved, { from, to, fov = 30, up = [0, 1, 0] }, { held = true, view = null, load = 0, light = 1, breath = null, lens = null }: { held?: boolean|string; view?: any; load?: number; light?: number; breath?: any; lens?: any } = {}) => {
    lifter.load.value = load; lifter.light.value = light; lifter.air.value = breath === null ? 0 : breath * 2 - 1;
    lifter.pose(solved); man?.pose();
    for (const s of SIDES) { const g = bellAt(solved, s); bells[s].visible = held === true || held === s; bells[s].position.set(...g.at); const z = unit(g.axis), y = unit(cross(z, g.palm)), x = cross(y, z); bells[s].quaternion.set(...fromAxes(x, y, z)); }
    floor.userData.touch(touching(solved, held));
    const [vx, vy, vw, vh] = view ?? [0, 0, width, height];
    cam.fov = fov; if (lens) cam.setViewOffset(lens.full, vh, lens.from, 0, vw, vh); else { cam.view = null; cam.aspect = vw / vh; } cam.updateProjectionMatrix(); cam.up.set(...up); cam.position.set(...from); cam.lookAt(...to); front?.position.set(from[0], from[1] + 0.6, from[2]); front?.target.position.set(...to);
    { const now = onSkin(L, sub(from, to)), even = usual.map((v, i) => v / now[i]); all.forEach((l, i) => { const [c, ground] = own[i]; l.color.setRGB(c.r * even[0], c.g * even[1], c.b * even[2]); if (ground) l.groundColor.setRGB(ground.r * even[0], ground.g * even[1], ground.b * even[2]); }); }
    cam.updateMatrixWorld(); const high = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).toArray(); for (const b of weight.all) upright(b.children[0], high, turned);
    man?.look(cam, vh * ratio); r.setScissorTest(!!view); r.setViewport(vx, vy, vw, vh); r.setScissor(vx, vy, vw, vh); r.render(scene, cam);
  };
  /** Where a point in the room is on the canvas of the last picture, in shares of its width and height from the top left. */
  const spot = new T.Vector3(), project = (p) => { spot.set(...p).project(cam); return [(spot.x + 1) / 2, (1 - spot.y) / 2]; };
  /** Everything's programs made ready for the graphics card, off the page's own thread where the card can: the first picture would stand still for it. */
  const warm = () => Promise.race([r.compileAsync(scene, cam), new Promise((ok) => setTimeout(ok, 6000))]).catch(() => {});
  return { renderer: r, warm, be, scene, lifter, bench, bells, wear, bell: weight.bell, words: weight.words, side: weight.side, project, floor, draw, size, mirrored, mark, set, key, lights: all };
}
