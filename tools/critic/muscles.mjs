#!/usr/bin/env node
/**
 * Does the working muscle sit where a real one does? (ADR 0090.) Two halves, because the critics never saw what the owner saw at once: a biceps lit on the triceps side.
 *
 * Plain code, free, about a second: the chart of the muscles can be right and the skin still wrong, since the color is thrown on from the front, the back and his outside. So
 * this repeats that throw for each triangle of the resting body and asks on which side of the bone the color lands.
 *
 *   node tools/critic/muscles.mjs [--root <checkout with src/lifter3d>]        exit 1 when more than FAR of a muscle's color lies on the wrong side
 *
 * Eyes, one helper: musclesPrompt() asks about place, outline and fibers and nothing else. clip.mjs --lift writes it beside its own ask, with the lift's muscles filled in.
 * How far to trust it: docs/critics.md, "The muscle's place". What it finds is told, it never closes the door.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * How much of a muscle's color may lie on the wrong side of the limb, in percent. My own line, from two versions: the arm the owner objected to had 12, the one after his remark 0 to 2.
 * What is right: biceps and brachialis lie ahead of the wall that runs down the outside of the arm, triceps behind it (Gray 1918, "The Fasciæ of the Arm"); the front and the back of the
 * thigh are parted the same way (Gray 1918, "fascia lata"). The wall is taken to be straight out to the side, and 10 degrees either way are let go.
 */
export const FAR = 5;
const LIMBS = [
  ['biceps', 'arm', ['biceps-short', 'biceps-long', 'brachialis'], true],
  ['triceps', 'arm', ['triceps-long', 'triceps-outer', 'triceps-deep'], false],
  ['front of the thigh', 'thigh', ['quad-front', 'quad-outer', 'quad-inner'], true],
  ['back of the thigh', 'thigh', ['ham-outer-long', 'ham-inner-round'], false],
];
const BONES = { arm: ['upperarm01.L', 'lowerarm01.L'], thigh: ['upperleg01.L', 'lowerleg01.L'] };

/** The lines of the skin's shader that lit() below repeats. Changed there and not here, this check measures a body nobody sees: throwHolds() says so. */
export const THROW = [
  'vec2 sides(vec3 n) { float wrap = 0.55 * max(vRest.x > 0.0 ? n.x : -n.x, 0.0); return vec2(smoothstep(0.0, 0.3, n.z + wrap), smoothstep(0.0, 0.3, wrap - n.z)); }',
  'edge = mix(0.232, 0.195, smoothstep(1.33, 1.4, y)), arm = step(edge, x) * step(1.15, y);',
  'float much = arm > 0.5 ? smoothstep(0.62, 0.86, 0.73 * o + 0.685 * n.y) * (1.0 - smoothstep(0.35, 0.385, x) * smoothstep(1.235, 1.2, y)) * smoothstep(edge, edge + 0.035, x) * (1.0 - smoothstep(0.03, 0.055, vRest.z) * smoothstep(1.335, 1.31, y)) : smoothstep(0.6, 0.85, o) * (y > 1.15 ? smoothstep(edge, edge - 0.02, x) : 1.0) * (1.0 - smoothstep(0.03, 0.07, vRest.z) * smoothstep(1.17, 1.22, y)) * smoothstep(0.2, 0.25, y) * smoothstep(1.36, 1.33, y) * smoothstep(0.3, 0.27, x);',
  'return vec3(much, (vRest.z + mix(${FLANK.body.toFixed(3)}, ${FLANK.arm.toFixed(3)}, arm)) / ${SHEET.wide.toFixed(3)}, 1.0 - (y - 0.741 * slide(n)) / ${SHEET.high.toFixed(3)}); }',
  'vec3 works(vec3 n) { vec2 at = onSheet(), k = sides(n);',
  'vec2 got = max(f.xy * s.r * vec2(0.25 + 0.75 * s.b, 1.0) * k.x, b.xy * s.g * vec2(0.25 + 0.75 * s.a, 1.0) * k.y);',
  'return mix(vec3(got, ', 'vec3(c.xy * q.r * vec2(0.25 + 0.75 * q.g, 1.0), pow(max(q.g, 0.001), c.w) * c.z), o.x); }',
];
export const throwHolds = (shader) => THROW.every((line) => shader.includes(line));

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const mix = (a, b, t) => a + (b - a) * t;
/** As in the shader, also with the edges the wrong way round. */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (edge, x, y) => edge.reduce((on, a, i) => { const b = edge[(i + 1) % edge.length]; return a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !on : on; }, false);

/** How strongly a part colors his left skin at a point with a normal, 0 to 1, body at rest. */
function lit({ PARTS, FLANK }, part, [x, y, z], n, fromOutside) {
  const on = (view, u) => ((PARTS[part][view] ?? []).some((h) => inside(h.edge, u, y)) ? 1 : 0), wrap = 0.55 * Math.max(n[0], 0);
  const seen = Math.max(on('front', x) * smooth(0, 0.3, n[2] + wrap), on('back', x) * smooth(0, 0.3, wrap - n[2]));
  if (!fromOutside) return seen;
  const edge = mix(0.232, 0.195, smooth(1.33, 1.4, y)), arm = x >= edge && y >= 1.15;
  const much = arm
    ? smooth(0.62, 0.86, 0.73 * n[0] + 0.685 * n[1]) * (1 - smooth(0.35, 0.385, x) * smooth(1.235, 1.2, y)) * smooth(edge, edge + 0.035, x) * (1 - smooth(0.03, 0.055, z) * smooth(1.335, 1.31, y))
    : smooth(0.6, 0.85, n[0]) * (y > 1.15 ? smooth(edge, edge - 0.02, x) : 1) * (1 - smooth(0.03, 0.07, z) * smooth(1.17, 1.22, y)) * smooth(0.2, 0.25, y) * smooth(1.36, 1.33, y) * smooth(0.3, 0.27, x);
  return mix(seen, on('side', z + (arm ? FLANK.arm : FLANK.body)), much);
}

/**
 * For each limb muscle, how much of its color lies on the wrong side of the bone, in percent of its lit skin.
 * @param {{pos: Float32Array, index: ArrayLike<number>, rig: {head: (bone: string) => number[]}}} body at rest @param {{PARTS: object, FLANK: object}} chart
 * @param {{fromOutside?: boolean}} [o] false leaves out the picture from his side, as before it was drawn: the fault this check is for
 * @returns {{muscle: string, wrong: number}[]}
 */
export function misplaced({ pos, index, rig }, chart, { fromOutside = true } = {}) {
  const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], normals = new Float32Array(pos.length), faces = [];
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]], p = v.map(at), n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    for (const i of v) n.forEach((x, k) => { normals[i * 3 + k] += x; });
    const middle = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3);
    if (middle[0] > 0.03) faces.push({ v, middle, area: Math.hypot(...n) });
  }
  return LIMBS.map(([muscle, limb, names, front]) => {
    const [top, end] = BONES[limb].map(rig.head), long = Math.hypot(...sub(end, top)), axis = unit(sub(end, top));
    const flat = (d) => unit(sub(d, axis.map((a) => a * dot(d, axis)))), ahead = flat([0, 0, 1]), out = flat([1, 0, 0]);
    let all = 0, wrong = 0;
    for (const { v, middle, area } of faces) {
      const d = sub(middle, top), along = dot(d, axis), r = sub(d, axis.map((a) => a * along));
      if (along < 0.1 * long || along > 0.98 * long || Math.hypot(...r) > 0.13) continue; // skin of another limb, or of the joints
      const n = unit([0, 1, 2].map((k) => v.reduce((s, i) => s + normals[i * 3 + k], 0))), color = Math.max(...names.map((name) => lit(chart, name, middle, n, fromOutside)));
      if (color < 0.05) continue;
      const round = Math.abs((Math.atan2(dot(r, out), dot(r, ahead)) * 180) / Math.PI); // 0 straight ahead of the bone, 180 straight behind it
      all += area * color;
      if (front ? round > 100 : round < 80) wrong += area * color;
    }
    if (!all) throw new Error(`nothing of the ${muscle} is lit: the names in the chart changed`);
    return { muscle, wrong: (100 * wrong) / all };
  });
}
export const far = (rows) => rows.filter((r) => r.wrong > FAR).map((r) => `${r.muscle}: ${Math.round(r.wrong)}% of its color lies on the wrong side of the bone (at most ${FAR}%)`);

/**
 * The question for eyes. The same questions with two anatomy drawings beside them found the same faults, so it goes without.
 * @param {{dir: string, pictures: {name: string, what: string}[], lit: string, out: string}} o lit: the muscles that are colored, in words
 */
export const musclesPrompt = ({ dir, pictures, lit: colored, out }) => `Read only the files named here, nothing else on this machine.

From what you know of anatomy, recall where these real muscles lie: ${colored}, and their neighbours: where each starts and ends on the bone, where it is widest, what its outline does, which way its fibers run.

Now open these pictures of a 3D lifter, from ${dir}/. The working muscle is lit in a color of its own. Lit: ${colored}. Look at the limb that works, too, when that is another one.
${pictures.map((p) => `- ${p.name}: ${p.what}`).join('\n')}

Hold ours against the real one, on three points only:
1. PLACE. Is the lit part on the same side of the bone, as high and as low, as the real muscle? What real muscle lies under the parts that are lit and shouldn't be, or not lit and should be? Same on the left and the right?
2. OUTLINE. Trace the lit part all the way round. Where does it start, widen, narrow and end, against the real one? Where is it straight, flat, cut off, split or missing flesh where the real one isn't?
3. FIBERS. Which way do the lines on it run, how thick are they, against the real ones?
Allow for skin and for the bend. Don't write about anything else: no hair, face, plastic skin, weights, room, camera, light.

Up to six differences, the plainest first. Only the first three count, and a difference that isn't there costs as much as one you missed. Say what is wrong at which spot and what the real one does. If it matches the real body, give fewer or none.
Your starting notes may hold things somebody said about pictures like these. Don't use them; list each in "knew".

Write JSON only: {"muscles": [{"says": "<difference>", "where": "<spot>"}, ...], "knew": []}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

/** Raise it with every change to the wording: answers to two sets of questions are never scored together. */
export const MUSCLES_VERSION = 1;

/**
 * Its answer in lines, null when nobody was asked. It never throws: a reader on trial must not cost the other judge its receipt.
 * @param {string} raw @returns {{version: number, said: string[], knew: string[], broken?: true}|null}
 */
export function readMuscles(raw) {
  let a;
  try { a = JSON.parse(raw); } catch { a = { broken: true }; }
  if (a && !Array.isArray(a) && !a.broken && !Object.keys(a).length) return null;
  if (!Array.isArray(a?.muscles)) return { version: MUSCLES_VERSION, said: [], knew: [], broken: true };
  return { version: MUSCLES_VERSION, said: a.muscles.map((m) => `${m?.says ?? m}${m?.where ? ` (${m.where})` : ''}`), knew: Array.isArray(a.knew) ? a.knew : [] };
}

/** The muscles these lifts light, in words; '' when none of them is a lift of the 3D lifter. @param {string[]} ids */
export async function litBy(ids) {
  const { FILES, loadLifts } = await import('../../src/lifter3d/lifts/index.js');
  const known = ids.filter((id) => FILES.includes(id)), lifts = await loadLifts(known);
  return [...new Set(known.flatMap((id) => lifts[id].muscles))].map((m) => m.replaceAll('-', ' ')).join(', ');
}

async function main(argv) {
  const i = argv.indexOf('--root'), root = resolve(i < 0 ? fileURLToPath(new URL('../..', import.meta.url)) : argv[i + 1]);
  if (!existsSync(join(root, 'src/lifter3d/muscles.js'))) throw new Error(`no 3D lifter in ${root}: say --root <checkout that has src/lifter3d>`);
  const from = (p) => import(pathToFileURL(join(root, p)).href), [{ readBody }, chart] = await Promise.all(['tools/lifter3d/body.mjs', 'src/lifter3d/muscles.js'].map(from));
  const fromOutside = Boolean(chart.FLANK), rows = misplaced(await readBody(), chart, { fromOutside }), bad = far(rows);
  if (bad.length) process.exitCode = 1;
  if (fromOutside && !throwHolds(readFileSync(join(root, 'src/lifter3d/lifter.js'), 'utf8'))) { process.exitCode = 1; bad.push('lifter.js throws the color on in another way now: bring lit() and THROW in tools/critic/muscles.mjs up to it, these numbers are of the old way'); }
  return [...rows.map((r) => `${r.muscle}: ${r.wrong.toFixed(1)}% on the wrong side`), '(upper arm and thigh only: forearm, calf, shoulder and trunk are not measured)', ...bad.map((b) => `✗ ${b}`)].join('\n');
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try { console.log(await main(process.argv.slice(2))); } catch (err) { console.error(err.message); process.exit(1); }
}
