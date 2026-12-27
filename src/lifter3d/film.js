/**
 * The film look, drawn live: what makes the prepared stills read as a real man, in the parts a laptop or phone can afford.
 * A look (looks.js) asks for each part by itself, so each can be judged alone:
 *   film: { exposure }   the stills' own film curve and color, in place of the plain one
 *   flesh: 0..1          light sinks into skin: it goes further round him in red than in blue, and he shines in two layers
 *   scan: a texture      skin tone, shine and relief from a scanned man (skin/CREDIT.txt), laid on him as he stands at rest
 * Without them every material is as it was. Proof and cost: tools/lifter3d/live-look.mjs.
 */

/** The film's finish (film-path/scene/grade.py), without what needs the neighboring dots: bright color goes pale, a soft toe and shoulder, cool shadows. */
const CURVE = (exposure) => `
{ vec3 a = max(gl_FragColor.rgb, 0.0) * ${exposure.toFixed(3)}; vec3 hot = max(a - 0.9, 0.0); a += 0.24 * hot / (1.0 + 0.12 * hot);
a = max(vec3(dot(a, vec3(0.84, 0.11, 0.05)), dot(a, vec3(0.06, 0.87, 0.07)), dot(a, vec3(0.05, 0.12, 0.83))), 1e-6);
vec3 t = clamp((log2(a / 0.18) + 8.5) / 14.0, 0.0, 1.0), y = 1.0 / (1.0 + exp(-11.6 * (t - 0.60))); const float lo = 0.000948, hi = 0.990433; y = (y - lo) / (hi - lo);
float l = dot(y, vec3(0.25, 0.65, 0.10)), s = clamp(1.0 - l * 2.4, 0.0, 1.0); y = clamp(vec3(l) + (y - l) * 1.18 + s * vec3(-0.016, 0.002, 0.026), 0.0, 1.0);
gl_FragColor.rgb = mix(y / 12.92, pow((y + 0.055) / 1.055, vec3(2.4)), step(0.04045, y)); }`; // back to linear: the renderer writes the screen's own curve after this

/** Puts the film curve on one material, once. What it already does to its program stays. */
export function filmed(m, { exposure = 1 } = {}) {
  if (m.userData.filmed || m.isShadowMaterial) return m;
  const before = m.onBeforeCompile; m.userData.filmed = true; m.toneMapped = false;
  m.onBeforeCompile = (sh, r) => { before?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', CURVE(exposure)); };
  const key = `${before}`; m.customProgramCacheKey = () => `film ${exposure} ${key}`; m.needsUpdate = true; return m;
}

/** Skin that light goes into. `fleshy` puts it on the skin's program after the lifter's own lines (lifter.js). */
export function fleshy(m, { flesh = 0, scan = null } = {}) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    before?.call(m, sh, r); if (scan) sh.uniforms.scan = { value: scan };
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
vec3 calm = vec3(0.0, 0.0, 1.0); float bareSkin = 1.0;
#undef RE_Direct
#define RE_Direct RE_Direct_Flesh
// red light travels about a centimeter in skin, blue a millimeter: red sees a smoother body and goes round the edge of the light
void RE_Direct_Flesh(const in IncidentLight lamp, const in vec3 P, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight r) {
  float into = ${flesh.toFixed(3)} * bareSkin; vec3 L = lamp.direction, wrap = into * vec3(0.30, 0.10, 0.05);
  vec3 d = vec3(dot(normalize(mix(n, calm, 0.75 * into)), L), dot(normalize(mix(n, calm, 0.35 * into)), L), dot(normalize(mix(n, calm, 0.15 * into)), L));
  vec3 lit = clamp((d + wrap) / ((1.0 + wrap) * (1.0 + wrap)), 0.0, 1.0) * lamp.color; float hard = saturate(dot(n, L));
  PhysicalMaterial oil = m; oil.roughness = m.roughness * 0.55; vec3 shine = mix(BRDF_GGX(L, v, n, m), 0.62 * BRDF_GGX(L, v, n, m) + 0.38 * BRDF_GGX(L, v, n, oil), into);
  r.directSpecular += hard * lamp.color * shine; r.directDiffuse += lit * BRDF_Lambert(m.diffuseContribution) * 0.97;
}`)
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${scan ? 'uniform sampler2D scan; vec3 scanned = vec3(0.0);' : ''}`);
    // the lifter's own lines set worn (0 on bare skin) and tilt the normal: keep the untouched one, then add the scan's relief
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ncalm = normal; bareSkin = 1.0 - clamp(worn, 0.0, 1.0);');
    if (!scan) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `
{ // the scan from three sides, twice: 30 cm across for the patches, 11.5 cm for the pores
  vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vRest / 0.30, q = vRest.zxy / 0.115 + 0.37;
  scanned = 0.72 * 8.0 * (w.x * texture2D(scan, p.zy).rgb + w.y * texture2D(scan, p.xz).rgb + w.z * texture2D(scan, p.xy).rgb - 0.5) + 0.55 * 8.0 * (w.x * texture2D(scan, q.xy).rgb + w.y * texture2D(scan, q.yz).rgb + w.z * texture2D(scan, q.xz).rgb - 0.5);
  float b = 1.0 - clamp(worn, 0.0, 1.0); scanned *= b; float redder = (noise(vRest * 13.0) - 0.5) * 2.2 + 0.16 * scanned.b;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 0.80, 0.78), 0.42 * b * smoothstep(0.0, 0.9, redder)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.05, 0.98), 0.34 * b * smoothstep(0.0, -0.9, redder));
  diffuseColor.rgb *= 1.0 + 0.055 * clamp(scanned.r, -3.2, 2.0); }
#include <roughnessmap_fragment>`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = clamp(material.roughness - 0.045 * scanned.g, 0.25, 1.0);')
      .replace('calm = normal;', `calm = normal;
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float up = 0.00011 * scanned.b, det = dot(px, a) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(up) * a + dFdy(up) * b)); }`);
  };
  const key = `${before}`; m.customProgramCacheKey = () => `flesh ${flesh} ${!!scan} ${key.length}`; m.needsUpdate = true; return m;
}
