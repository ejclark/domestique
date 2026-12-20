#!/usr/bin/env node
/**
 * The parts library and theme as a shadcn/ui-format registry, so any tool
 * that reads that format (its CLI, its MCP server, an agent) can list and
 * install Domestique's parts. The format is adopted directly from shadcn/ui's
 * open registry schema (MIT; ui.shadcn.com/docs/registry, ADR 0022 idea 6):
 * `r/registry.json` is the index, `r/<name>.json` one item with every file's
 * content inlined. Generated from the same sources as the catalogue
 * (catalogJson, src/tokens.js, theme.css, the import graph), never by hand.
 *
 *   npm run parts:registry                    print registry.json
 *   npm run parts:registry -- --write         write r/registry.json and r/<name>.json
 *   npm run parts:registry -- --check         exit 1 if r/ on disk differs
 *   add --out <dir> to write or check another folder (a site build)
 *
 * r/ is not committed (it is in .gitignore): items inline source code, so any
 * edit to a part would leave committed copies stale. Generate at deploy time.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { catalogJson } from './catalog.mjs';
import { LEVELS } from '../../src/parts.js';
import { TOKENS, parseTheme } from '../../src/tokens.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const HOMEPAGE = 'https://github.com/ejclark/domestique';
/** Where r/ will be served once the site build copies it (a later step). */
export const SERVED = 'https://ejclark.github.io/domestique/r';
export const SCHEMA = { registry: 'https://ui.shadcn.com/schema/registry.json', item: 'https://ui.shadcn.com/schema/registry-item.json' };
const CREDIT = "Registry format adopted from shadcn/ui's registry schema (MIT, https://ui.shadcn.com/docs/registry).";
const FIX = 'npm run parts:registry -- --write';

/** Item and file `type` values in shadcn's registry-item schema (files may not be registry:font). */
export const ITEM_TYPES = ['registry:lib', 'registry:block', 'registry:component', 'registry:ui', 'registry:hook', 'registry:theme', 'registry:page', 'registry:file', 'registry:style', 'registry:base', 'registry:font', 'registry:item'];
export const FILE_TYPES = ITEM_TYPES.filter((t) => t !== 'registry:font');

/** Relative imports in one module's text: static `import`/`export ... from './x'` and bare `import './x'`. */
export function importsOf(text) {
  const re = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.{1,2}\/[^'"]+)['"]/g;
  return [...text.matchAll(re)].map((m) => m[1] ?? m[2]);
}

/**
 * Every repo file a module pulls in, itself included, sorted.
 * @param {string} entry repo-relative, e.g. 'src/part-catalog.js'
 * @param {(rel: string) => string} [read]
 * @returns {string[]}
 */
export function closure(entry, read = (rel) => readFileSync(join(ROOT, rel), 'utf8')) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length) {
    const f = queue.shift();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const spec of importsOf(read(f))) queue.push(posix.normalize(posix.join(posix.dirname(f), spec)));
  }
  return [...seen].sort();
}

/** One file entry: repo path, type, and the same path from the project root as target. */
const fileEntry = (rel, read) => ({ path: rel, type: 'registry:file', target: `~/${rel}`, content: read(rel) });

const docsFor = (what) => `Agents: read ${HOMEPAGE}/blob/main/llms.txt first, then only the page you need under docs/parts/<id>.md (${what}). Every part is plain HTML from data, coloured only by theme tokens.`;

/**
 * Every item, content inlined, in install order.
 * @param {(rel: string) => string} [read] repo file reader (tests pass their own)
 */
export function items(read = (rel) => readFileSync(join(ROOT, rel), 'utf8')) {
  const themes = parseTheme(read('theme.css'));
  const all = catalogJson();
  const byLevel = Object.fromEntries(LEVELS.map((l) => [l, all.filter((p) => p.level === l).map((p) => p.id)]).filter(([, ids]) => ids.length));
  const count = Object.entries(byLevel).map(([l, ids]) => `${ids.length} ${l}${ids.length === 1 ? '' : 's'}`).join(', ');
  const meta = (extra) => ({ source: HOMEPAGE, generatedBy: 'tools/parts/registry.mjs', credit: CREDIT, ...extra });
  const core = closure('src/part-catalog.js', read);
  return [
    {
      name: 'domestique-theme',
      type: 'registry:theme',
      title: 'Domestique Wind Tunnel theme',
      description: `The Wind Tunnel colour tokens: navy night, lime on target, amber caution, cyan the plan. ${Object.keys(TOKENS).length} custom properties, each with one declared job and the contrast it needs (src/tokens.js). theme.css is the source: night is the default :root, day is :root[data-theme="day"]. cssVars mirrors it in shadcn's light/dark keys (day as light, night as dark); shadcn projects keep light on :root and dark under .dark, the reverse of our default, so install theme.css to keep our selectors.`,
      categories: ['theme', 'tokens'],
      cssVars: { light: themes.day, dark: themes.night },
      files: ['theme.css', 'src/tokens.js'].map((rel) => fileEntry(rel, read)),
      docs: docsFor('colour jobs: src/tokens.js, or npm run parts:tokens'),
      meta: meta({ themes: { default: 'night', night: ':root', day: ':root[data-theme="day"]' }, kinds: [...new Set(Object.values(TOKENS).map((t) => t.kind))] }),
    },
    {
      name: 'domestique-parts-core',
      type: 'registry:item',
      title: 'Domestique parts library',
      description: `The live metric displays as composable parts: ${count}. Each part answers one rider question (what, how much, when) from ride data and returns HTML; draw(id, data) in src/part-catalog.js. The files are exactly what src/part-catalog.js imports. Universal: every file has an explicit target, so it installs into any project without a framework. Gauges are specs inside one file (src/part-gauges.js), not separate files, so they install together and there is no item per gauge.`,
      categories: ['parts', 'metrics', 'cycling'],
      registryDependencies: [`${SERVED}/domestique-theme.json`],
      files: [...core, 'parts.css'].map((rel) => fileEntry(rel, read)),
      docs: docsFor('one page per part, its question, variants, states and data keys'),
      meta: meta({ entry: 'src/part-catalog.js', styles: 'parts.css', parts: byLevel }),
    },
  ];
}

/** The index: every item without its file contents. */
export function registry(list = items()) {
  return {
    $schema: SCHEMA.registry,
    name: 'domestique',
    homepage: HOMEPAGE,
    items: list.map((it) => ({ ...it, files: it.files.map(({ content, ...f }) => f) })),
  };
}

/** Every file under r/, relative to the output folder -> text. @returns {Map<string, string>} */
export function generate(read) {
  const list = items(read);
  const json = (o) => JSON.stringify(o, null, 2) + '\n';
  const files = new Map([['registry.json', json(registry(list))]]);
  for (const it of list) files.set(`${it.name}.json`, json({ $schema: SCHEMA.item, ...it }));
  return files;
}

/**
 * Hand validator for the fields we use, from shadcn's registry-item schema:
 * name and type required; type and files[].type from its lists; path and type
 * per file, target too for registry:file and registry:page; string arrays,
 * string-valued cssVars maps, string docs, object meta. Unknown keys refused.
 * @returns {string[]} problems, empty when valid
 */
export function validateItem(it) {
  const p = [];
  const KEYS = ['$schema', 'name', 'type', 'title', 'description', 'author', 'dependencies', 'devDependencies', 'registryDependencies', 'files', 'cssVars', 'css', 'envVars', 'docs', 'categories', 'meta', 'extends'];
  const str = (v) => typeof v === 'string' && v.length > 0;
  const strs = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  for (const k of Object.keys(it)) if (!KEYS.includes(k)) p.push(`unknown field ${k}`);
  if (!str(it.name)) p.push('name is required');
  if (!ITEM_TYPES.includes(it.type)) p.push(`type ${it.type} is not a registry type`);
  for (const k of ['title', 'description', 'docs', 'author', 'extends']) if (k in it && typeof it[k] !== 'string') p.push(`${k} must be a string`);
  for (const k of ['dependencies', 'devDependencies', 'registryDependencies', 'categories']) if (k in it && !strs(it[k])) p.push(`${k} must be strings`);
  if ('meta' in it && !obj(it.meta)) p.push('meta must be an object');
  if ('cssVars' in it) {
    if (!obj(it.cssVars)) p.push('cssVars must be an object');
    else for (const [k, v] of Object.entries(it.cssVars)) {
      if (!['theme', 'light', 'dark'].includes(k)) p.push(`cssVars.${k} is not theme, light or dark`);
      else if (!obj(v) || !Object.values(v).every((x) => typeof x === 'string')) p.push(`cssVars.${k} must map names to strings`);
    }
  }
  if ('files' in it) {
    if (!Array.isArray(it.files)) p.push('files must be an array');
    else it.files.forEach((f, i) => {
      if (!str(f.path)) p.push(`files[${i}].path is required`);
      if (!FILE_TYPES.includes(f.type)) p.push(`files[${i}].type ${f.type} is not a file type`);
      if ((f.type === 'registry:file' || f.type === 'registry:page') && !str(f.target)) p.push(`files[${i}].target is required for ${f.type}`);
      if ('content' in f && typeof f.content !== 'string') p.push(`files[${i}].content must be a string`);
      for (const k of Object.keys(f)) if (!['path', 'type', 'target', 'content'].includes(k)) p.push(`files[${i}] unknown field ${k}`);
    });
  }
  return p;
}

/** Problems with r/ under `out` against a fresh generation. @returns {string[]} */
export function check(out = join(ROOT, 'r')) {
  const files = generate();
  const problems = [];
  for (const [rel, text] of files) {
    const p = join(out, rel);
    if (!existsSync(p)) problems.push(`missing r/${rel}`);
    else if (readFileSync(p, 'utf8') !== text) problems.push(`stale r/${rel}`);
  }
  if (existsSync(out)) for (const f of readdirSync(out)) if (f.endsWith('.json') && !files.has(f)) problems.push(`no such item r/${f}`);
  return problems;
}

/** Write r/ under `out`, removing item files that no longer exist. */
export function write(out = join(ROOT, 'r')) {
  const files = generate();
  mkdirSync(out, { recursive: true });
  for (const [rel, text] of files) writeFileSync(join(out, rel), text);
  const gone = readdirSync(out).filter((f) => f.endsWith('.json') && !files.has(f));
  for (const f of gone) rmSync(join(out, f));
  return { written: files.size, removed: gone };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--out');
  const out = i >= 0 ? args[i + 1] : undefined;
  if (args.includes('--write')) {
    const { written, removed } = write(out);
    console.log(`wrote ${written} registry files${removed.length ? `; removed ${removed.join(', ')}` : ''}`);
  } else if (args.includes('--check')) {
    const problems = check(out);
    if (problems.length) { console.error(`${problems.join('\n')}\nThe registry is out of step with its sources: run ${FIX}`); process.exit(1); }
    console.log('registry in step');
  } else {
    process.stdout.write(generate().get('registry.json'));
  }
}
