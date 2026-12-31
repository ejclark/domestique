/**
 * The 3D lifter shows how a lift is done. He is a teacher, not a picture of the person lifting: his build is the one that shows form
 * best, and nothing saved about anyone (sets, weights, body, weeks) may shape him. Progress has pages of its own.
 * So three things are held here: his folder is handed nothing from the rest of the app, it reads no storage, and no way in changes his build.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { body } from '../../tools/lifter3d/measure.mjs';
import { makeBody } from '../../src/lifter3d/lifter.js';

const HOME = 'src/lifter3d';
const WHY = 'The lifter teaches form; he never shows anyone\'s progress. Put it on a progress page (src/strength/progress-ui.js) instead';
const scripts = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js') && !f.includes('vendor')).map((f) => join(dir, f));
/** The code without its comments, which may name anything. */
const bare = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** What a file of his folder takes from outside it, or reads from storage. @param {string} file @param {string} code */
function reaches(file, code) {
  const own = bare(code), out = [];
  for (const [, to] of own.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"`]([^'"`]+)['"`]/g)) {
    const at = normalize(join(dirname(file), to));
    if (to.startsWith('.') && !at.startsWith(`${HOME}/`)) out.push(`${file} takes ${at}`);
  }
  for (const [what] of own.matchAll(/\b(?:localStorage|sessionStorage|indexedDB)\b/g)) out.push(`${file} reads ${what}`);
  return out;
}

/** Every call that would give him another build. @param {string} file @param {string} code */
const reshapes = (file, code) => [...bare(code).matchAll(/lifter\??\.(grown|grow|shape|build|scale)\s*\(|\bforLifter\s*\(/g)].map(([what]) => `${file} calls ${what}`);

test('his folder takes nothing from the rest of the app and reads nothing saved', () => {
  const files = scripts(HOME); assert.ok(files.length > 60, 'the whole folder is looked at');
  assert.deepEqual(files.flatMap((f) => reaches(f, readFileSync(f, 'utf8'))), [], WHY);
});

test('no page gives him another build', () => {
  const files = scripts('src').filter((f) => !f.startsWith(HOME)); assert.ok(files.length > 200, 'the whole app is looked at');
  assert.deepEqual(files.flatMap((f) => reshapes(f, readFileSync(f, 'utf8'))), [], WHY);
});

test('those two catch a planted breach, and let honest work pass', () => {
  assert.equal(reaches(`${HOME}/live.js`, "import { loadLifts } from '../strength/log.js';").length, 1);
  assert.equal(reaches(`${HOME}/way-in/scene.js`, "const m = await import('../../saved.js');").length, 1);
  assert.equal(reaches(`${HOME}/stage.js`, "const sets = JSON.parse(localStorage.getItem('lifts'));").length, 1);
  assert.deepEqual(reaches(`${HOME}/way-in/scene.js`, "import { makeStage } from '../stage.js'; // not localStorage"), []);
  assert.equal(reshapes('src/strength/in3d.js', 'live.stage.lifter.grown(forLifter(growthOf(log)));').length, 2);
  assert.deepEqual(reshapes('src/strength/in3d.js', "live?.stage.lifter.wear(now); live?.stage.lifter.work(['quads']);"), []);
});

test('whatever he is told in a workout, his build stays the one he was made with', () => {
  const him = makeBody(body), made = Float32Array.from(him.flesh.pos);
  him.work(['chest', 'triceps']); him.tense({ core: 1 }); him.worked({ biceps: 1, quads: 0.5 }); him.wear('tank');
  assert.deepEqual(him.flesh.pos, made);
  // Each way in, by name: a new one is added here on purpose, and only if it leaves his build alone. grown is on its way out.
  const known = ['flesh', 'group', 'meshes', 'pose', 'wear', 'air', 'load', 'light', 'work', 'tense', 'worked', 'grown', 'tint', 'atRest', 'sore', 'hurt', 'glow', 'material'];
  assert.deepEqual(Object.keys(him).filter((k) => !known.includes(k)), [], WHY);
});
