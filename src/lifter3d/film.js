/**
 * The film look, drawn live: what makes the prepared stills read as a real man, in the parts a laptop or phone can afford.
 * A look (looks.js) asks for each part by itself, so each can be judged alone:
 *   film: { exposure }   the stills' own film curve and color, in place of the plain one
 *   flesh: 0..1          light sinks into skin: it goes further round him in red than in blue, and he shines in two layers
 *   scan: a texture      skin tone, shine and relief from a scanned man (skin/CREDIT.txt), laid on him as he stands at rest
 * Without them every material is as it was. Proof and cost: tools/lifter3d/live-look.mjs.
 */

import * as T from './vendor/three.js';

/** The film's finish (film-path/scene/grade.py), without what needs the neighboring dots: bright color goes pale, a soft toe and shoulder, cool shadows. */
const CURVE = (exposure) => `
{ vec3 a = max(gl_FragColor.rgb, 0.0) * ${exposure.toFixed(3)}; vec3 hot = max(a - 0.9, 0.0); a += 0.24 * hot / (1.0 + 0.12 * hot);
a = max(vec3(dot(a, vec3(0.84, 0.11, 0.05)), dot(a, vec3(0.06, 0.87, 0.07)), dot(a, vec3(0.05, 0.12, 0.83))), 1e-6);
vec3 t = clamp((log2(a / 0.18) + 8.5) / 14.0, 0.0, 1.0), y = 1.0 / (1.0 + exp(-11.6 * (t - 0.60))); const float lo = 0.000948, hi = 0.990433; y = (y - lo) / (hi - lo);
float l = dot(y, vec3(0.25, 0.65, 0.10)), s = clamp(1.0 - l * 2.4, 0.0, 1.0); y = clamp(vec3(l) + (y - l) * mix(1.0, 1.12, smoothstep(0.25, 0.6, l)) + s * vec3(-0.016, 0.002, 0.026), 0.0, 1.0);
gl_FragColor.rgb = mix(y / 12.92, pow((y + 0.055) / 1.055, vec3(2.4)), step(0.04045, y)); }`; // back to linear: the renderer writes the screen's own curve after this

/** Puts the film curve on one material, once. What it already does to its program stays. */
export function filmed(m, { exposure = 1 } = {}) {
  if (m.userData.filmed || m.isShadowMaterial) return m;
  const before = m.onBeforeCompile; m.userData.filmed = true; m.toneMapped = false;
  m.onBeforeCompile = (sh, r) => { before?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', CURVE(exposure)); };
  const key = `${before}`; m.customProgramCacheKey = () => `film ${exposure} ${key}`; m.needsUpdate = true; return m;
}

/**
 * The lamp over him is more than a meter wide, so an arm's shadow on the thigh has no edge. Close shadows (an armpit, a finger on a handle) keep
 * theirs on skin; on cloth only the wide one is left. 1 and 6 cm, in the shadow picture's own share of 3.2 m.
 */
const SOFT = `
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF )
float softShadow(sampler2DShadow map, vec2 size, float strong, float bias, float radius, vec4 at) {
  at.xyz /= at.w; at.z += bias; if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0) return 1.0;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2, near = 0.0, wide = 0.0;
  for (int i = 0; i < 4; i++) near += 0.25 * texture(map, vec3(at.xy + vogelDiskSample(i, 4, phi) * 0.0031, at.z));
  for (int i = 0; i < 10; i++) wide += 0.1 * texture(map, vec3(at.xy + vogelDiskSample(i, 10, phi) * 0.019, at.z));
  return mix(1.0, mix(near, wide, mix(0.55, 1.0, clamp(worn, 0.0, 1.0))), strong * mix(1.0, 0.72, clamp(worn, 0.0, 1.0)));
}
#define getShadow softShadow
#endif`;
/** Cloth over a thigh: long soft folds that run down the leg, closer together at the hip, a few millimeters high. */
const FOLDS = `
{ float legs = clamp(worn, 0.0, 1.0) * smoothstep(0.55, 0.62, vRest.y); if (legs > 0.01) { float side = vRest.x > 0.0 ? 1.0 : -1.0; vec3 q = vRest; q.x -= 0.10 * side;
  float round1 = atan(q.x * side, q.z), low = clamp((0.95 - vRest.y) / 0.3, 0.0, 1.0), lean = round1 * mix(5.0, 3.2, low) + vRest.y * mix(9.0, 4.0, low);
  float up = legs * 0.0016 * (noise(vec3(lean, vRest.y * 6.0, side * 7.0)) + 0.5 * noise(vec3(lean * 2.3, vRest.y * 11.0, side * 3.0)) - 0.75);
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float det = dot(px, a) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(up) * a + dFdy(up) * b)); } }`;

/** Skin that light goes into. `fleshy` puts it on the skin's program after the lifter's own lines (lifter.js). */
export function fleshy(m, { flesh = 0, scan = null } = {}) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    before?.call(m, sh, r); if (scan) sh.uniforms.scan = { value: scan };
    // his own shade was tinted for the plain light; under a warm lamp and the film curve it read as sunburn, so here a crease is darker and hardly redder
    sh.fragmentShader = sh.fragmentShader.replace('vec3(0.56, 0.42, 0.39)', 'vec3(0.47, 0.43, 0.41)').replace('vec3(1.0 + 0.22 * vTone)', 'vec3(1.0 + 0.09 * vTone)').replace('vec3(0.115, 0.066, 0.058)', 'vec3(0.052, 0.044, 0.040)')
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${SOFT}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
vec3 calm = vec3(0.0, 0.0, 1.0); float bareSkin = 1.0;
#undef RE_Direct
#define RE_Direct RE_Direct_Flesh
// red light travels about a centimeter in skin, blue a millimeter: red sees a smoother body and goes round the edge of the light
void RE_Direct_Flesh(const in IncidentLight lamp, const in vec3 P, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight r) {
  float into = ${flesh.toFixed(3)} * bareSkin; vec3 L = lamp.direction, wrap = into * vec3(0.13, 0.09, 0.075);
  vec3 d = vec3(dot(normalize(mix(n, calm, 0.75 * into)), L), dot(normalize(mix(n, calm, 0.35 * into)), L), dot(normalize(mix(n, calm, 0.15 * into)), L));
  vec3 lit = clamp((d + wrap) / ((1.0 + wrap) * (1.0 + wrap)), 0.0, 1.0) * lamp.color; float hard = saturate(dot(n, L));
  PhysicalMaterial oil = m; oil.roughness = m.roughness * 0.68; vec3 even = normalize(mix(n, calm, 0.6)), shine = mix(BRDF_GGX(L, v, n, m), 0.7 * BRDF_GGX(L, v, n, m) + 0.3 * BRDF_GGX(L, v, even, oil), into);
  r.directSpecular += hard * lamp.color * shine; r.directDiffuse += lit * BRDF_Lambert(m.diffuseContribution) * 0.97;
}`)
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${scan ? 'uniform sampler2D scan; vec3 scanned = vec3(0.0);' : ''}`);
    // the lifter's own lines set worn (0 on bare skin) and tilt the normal: keep the untouched one, then add the scan's relief
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ncalm = normal; bareSkin = 1.0 - clamp(worn, 0.0, 1.0);' + FOLDS);
    if (!scan) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `
{ // the scan from three sides, twice: 30 cm across for the patches, 11.5 cm for the pores
  vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vRest / 0.30, q = vRest.zxy / 0.115 + 0.37;
  scanned = 0.72 * 8.0 * (w.x * texture2D(scan, p.zy).rgb + w.y * texture2D(scan, p.xz).rgb + w.z * texture2D(scan, p.xy).rgb - 0.5) + 0.55 * 8.0 * (w.x * texture2D(scan, q.xy).rgb + w.y * texture2D(scan, q.yz).rgb + w.z * texture2D(scan, q.xz).rgb - 0.5);
  float b = 1.0 - clamp(worn, 0.0, 1.0); scanned *= b; float redder = (noise(vRest * 13.0) - 0.5) * 2.2 + 0.16 * scanned.b;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, 0.88, 0.85), 0.42 * b * smoothstep(0.0, 0.9, redder)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.05, 0.98), 0.34 * b * smoothstep(0.0, -0.9, redder));
  diffuseColor.rgb *= 1.0 + 0.055 * clamp(scanned.r, -3.2, 2.0); }
#include <roughnessmap_fragment>`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = clamp(material.roughness - 0.03 * scanned.g, 0.42, 1.0);')
      .replace('calm = normal;', `calm = normal;
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float up = 0.00008 * scanned.b, det = dot(px, a) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(up) * a + dFdy(up) * b)); }`);
  };
  const key = `${before}`; m.customProgramCacheKey = () => `flesh ${flesh} ${!!scan} ${key.length}`; m.needsUpdate = true; return m;
}

/**
 * The garage behind him, out of focus: a wall all round him with shelves, boxes and two warm lamps, painted once and never sharp, so it says
 * "a place" and pulls no eye. It stands in the room, so it goes past as the camera swings round him. warm, power: how much of it to see.
 */
export function blurredRoom({ power = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), roll = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(23);
  const fill = (color, ...box) => { x.fillStyle = color; x.fillRect(...box); }, glow = (cx, cy, r, color) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  fill('#25272b', 0, 0, 2048, 512); glow(1024, 250, 700, 'rgba(120,100,82,0.4)'); x.filter = 'blur(9px)';
  for (const at of [130, 1150]) { // two walls of shelves
    glow(at + 250, 170, 420, 'rgba(178,140,104,0.42)');
    for (let row = 0; row < 3; row += 1) { const y = 120 + row * 95; fill('#6a5644', at, y + 70, 520, 12); for (let k = at + 8; k < at + 500;) { const w = 26 + roll() * 56, h = 28 + roll() * 38; fill(['#5c4a40', '#484b50', '#66584a', '#4a4844', '#54463c', '#3f4245'][Math.floor(roll() * 6)], k, y + 70 - h, w, h); k += w + 6 + roll() * 18; } }
  }
  fill('#30343a', 760, 90, 300, 330); for (let k = 0; k < 5; k += 1) fill('#1d2024', 760, 90 + k * 66, 300, 7); fill('#7f93ad', 790, 104, 240, 34); // the door, shut, the night in its windows
  glow(1850, 110, 230, 'rgba(255,190,120,0.35)'); glow(700, 90, 180, 'rgba(255,190,120,0.22)');
  x.filter = 'none'; const low = x.createLinearGradient(0, 330, 0, 512); low.addColorStop(0, 'rgba(5,7,12,0)'); low.addColorStop(1, 'rgba(5,7,12,1)'); x.fillStyle = low; x.fillRect(0, 330, 2048, 182);
  const high = x.createLinearGradient(0, 0, 0, 110); high.addColorStop(0, 'rgba(4,7,13,1)'); high.addColorStop(1, 'rgba(4,7,13,0)'); x.fillStyle = high; x.fillRect(0, 0, 2048, 110);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.CylinderGeometry(4.2, 4.2, 4.2, 48, 1, true), new T.MeshBasicMaterial({ map: t, side: T.BackSide, depthWrite: false })); m.material.userData.filmed = true; m.material.color.setScalar(power); m.position.y = 1.75; m.renderOrder = -4; return m;
}
