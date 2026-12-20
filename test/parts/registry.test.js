/**
 * The shadcn-format registry (tools/parts/registry.mjs, ADR 0022 idea 6) is
 * generated from the catalogue's own sources and checked in memory: r/ is not
 * committed, so editing a part never turns this suite red. It must list each
 * item once, match the fields and types of shadcn's registry-item schema,
 * carry exactly the files the catalogue imports (proven by installing them
 * into an empty folder and drawing a part), and leak nothing secret.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { items, registry, generate, validateItem, closure, importsOf, check, write, ITEM_TYPES, FILE_TYPES, SERVED } from '../../tools/parts/registry.mjs';
import { mockData } from '../../src/part-mock.js';

const tmp = (p) => mkdtempSync(join(tmpdir(), p));
const byName = Object.fromEntries(items().map((it) => [it.name, it]));

test('registry.json lists every item file once, and each one is written', () => {
  const files = generate();
  const index = JSON.parse(files.get('registry.json'));
  const names = index.items.map((i) => i.name);
  assert.equal(new Set(names).size, names.length, 'no item twice');
  assert.deepEqual([...files.keys()].filter((f) => f !== 'registry.json').sort(), names.map((n) => `${n}.json`).sort());
  assert.equal(index.name, 'domestique');
  assert.match(index.homepage, /^https:\/\/github\.com\/ejclark\/domestique$/);
  assert.equal(index.$schema, 'https://ui.shadcn.com/schema/registry.json');
  assert.ok(index.items.every((i) => i.files.every((f) => !('content' in f))), 'the index carries no file contents');
  const out = tmp('registry-');
  try {
    write(out);
    for (const n of names) assert.ok(existsSync(join(out, `${n}.json`)), `${n}.json written`);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('every item and the index entries pass the registry-item fields and types', () => {
  for (const [file, text] of generate()) {
    const list = file === 'registry.json' ? JSON.parse(text).items : [JSON.parse(text)];
    for (const it of list) assert.deepEqual(validateItem(it), [], `${file} ${it.name}`);
  }
  for (const it of items()) {
    assert.ok(it.title && it.description && it.docs, `${it.name} has title, description, docs`);
    assert.match(it.docs, /llms\.txt/);
    assert.match(it.meta.credit, /shadcn\/ui.*MIT/);
    assert.ok(it.files.every((f) => f.target === `~/${f.path}`), 'every file lands at its own repo path (a universal item)');
  }
  assert.equal(byName['domestique-theme'].type, 'registry:theme');
  assert.equal(byName['domestique-parts-core'].type, 'registry:item');
  assert.deepEqual(byName['domestique-parts-core'].registryDependencies, [`${SERVED}/domestique-theme.json`]);
});

test('the validator refuses what the schema refuses, and takes the smallest valid item', () => {
  const ok = { name: 'x', type: 'registry:item', files: [{ path: 'a.js', type: 'registry:file', target: '~/a.js' }] };
  assert.deepEqual(validateItem(ok), []);
  assert.deepEqual(validateItem({ name: 'x', type: 'registry:lib', files: [{ path: 'a.js', type: 'registry:lib' }] }), [], 'target only needed for file and page');
  const bad = (change) => validateItem({ ...ok, ...change });
  assert.match(bad({ type: 'registry:widget' }).join(), /not a registry type/);
  assert.match(bad({ name: '' }).join(), /name is required/);
  assert.match(bad({ colour: 'red' }).join(), /unknown field colour/);
  assert.match(bad({ files: [{ path: 'a.js', type: 'registry:file' }] }).join(), /target is required/);
  assert.match(bad({ files: [{ path: 'a.js', type: 'registry:page' }] }).join(), /target is required/);
  assert.match(bad({ files: [{ path: 'a.ttf', type: 'registry:font', target: '~/a.ttf' }] }).join(), /not a file type/);
  assert.match(bad({ files: [{ path: 'a.js', type: 'registry:file', target: '~/a.js', content: 3 }] }).join(), /content must be a string/);
  assert.match(bad({ cssVars: { light: { bg: 1 } } }).join(), /must map names to strings/);
  assert.match(bad({ cssVars: { night: {} } }).join(), /not theme, light or dark/);
  assert.match(bad({ registryDependencies: 'x' }).join(), /must be strings/);
  assert.match(bad({ meta: [] }).join(), /meta must be an object/);
  assert.equal(ITEM_TYPES.length, 12);
  assert.ok(!FILE_TYPES.includes('registry:font') && FILE_TYPES.length === 11);
});

test('imports are read from code, not from comments or type notes', () => {
  const src = [
    "import { a } from './a.js';",
    'import {\n  b,\n  c,\n} from "../lib/b.js";',
    "export { d } from './d.js';",
    "import './side.js';",
    " * @param {import('./typedef.js').T} t",
    "// import { z } from './commented.js';",
    "import fs from 'node:fs';",
  ].join('\n');
  assert.deepEqual(importsOf(src), ['./a.js', '../lib/b.js', './d.js', './side.js']);
  const files = { 'src/e.js': "import './f.js';\nimport { g } from '../g.js';", 'src/f.js': "import { e } from './e.js';", 'g.js': '' };
  assert.deepEqual(closure('src/e.js', (rel) => files[rel]), ['g.js', 'src/e.js', 'src/f.js'], 'follows ../ and stops on a cycle');
});

test('the parts item carries exactly the import closure of src/part-catalog.js, plus parts.css', () => {
  const paths = byName['domestique-parts-core'].files.map((f) => f.path);
  const js = paths.filter((p) => p.endsWith('.js'));
  assert.deepEqual(js, closure('src/part-catalog.js'));
  assert.ok(js.includes('src/part-gauges.js') && js.includes('src/parts.js'));
  assert.ok(!js.includes('src/part-picks.js') && !js.includes('src/app.js'), 'nothing the catalogue does not import');
  assert.deepEqual(paths.filter((p) => !p.endsWith('.js')), ['parts.css']);
  assert.deepEqual(byName['domestique-theme'].files.map((f) => f.path), ['theme.css', 'src/tokens.js']);
});

test('installed into an empty folder, the parts item draws a gauge with nothing else present', async () => {
  const dir = tmp('registry-install-');
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    for (const f of byName['domestique-parts-core'].files) {
      const to = join(dir, f.target.replace(/^~\//, ''));
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, f.content);
    }
    const { draw, CATALOG } = await import(pathToFileURL(join(dir, 'src/part-catalog.js')).href);
    assert.ok(Object.keys(CATALOG).length > 10);
    assert.match(draw('gauge.power', mockData('on')), /data-part="gauge\.power"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('file contents are the repo files, and the theme cssVars are theme.css (day as light, night as dark)', () => {
  for (const it of items()) for (const f of it.files) assert.equal(f.content, readFileSync(f.path, 'utf8'), f.path);
  const { light, dark } = byName['domestique-theme'].cssVars;
  assert.equal(dark.bg, '#040a16');
  assert.equal(light.bg, '#f3f6fb');
  assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).sort(), 'day inherits what it does not override');
});

test('no item carries a key, a secret or athlete data', () => {
  for (const [file, text] of generate()) assert.doesNotMatch(text, /api[_-]?key|secret|athlete/i, file);
  assert.match('ICU_API_KEY', /api[_-]?key|secret|athlete/i, 'the pattern catches the names our secrets use');
});

test('--check passes in step and names a stale, a missing and an unknown item file; the CLI says how to fix', () => {
  const out = tmp('registry-check-');
  try {
    write(out);
    assert.deepEqual(check(out), []);
    writeFileSync(join(out, 'domestique-theme.json'), '{}\n');
    rmSync(join(out, 'registry.json'));
    writeFileSync(join(out, 'gone.json'), '{}\n');
    assert.deepEqual(check(out).sort(), ['missing r/registry.json', 'no such item r/gone.json', 'stale r/domestique-theme.json']);
    const r = spawnSync(process.execPath, ['tools/parts/registry.mjs', '--check', '--out', out], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /npm run parts:registry -- --write/);
    assert.deepEqual(write(out).removed, ['gone.json']);
    assert.equal(spawnSync(process.execPath, ['tools/parts/registry.mjs', '--check', '--out', out]).status, 0);
  } finally { rmSync(out, { recursive: true, force: true }); }
  const printed = JSON.parse(execFileSync(process.execPath, ['tools/parts/registry.mjs'], { encoding: 'utf8' }));
  assert.deepEqual(printed, registry());
});

test('r/ is generated, never committed, so a part edit cannot leave a stale copy', () => {
  assert.equal(execFileSync('git', ['ls-files', 'r'], { encoding: 'utf8' }), '');
  assert.match(readFileSync('.gitignore', 'utf8'), /^r\/$/m);
});
