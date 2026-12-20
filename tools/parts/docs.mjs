#!/usr/bin/env node
/**
 * One markdown page per catalogue piece, plus llms.txt at the repo root, so
 * an agent loads just the piece it needs instead of whole source files (an
 * idea absorbed from shadcn/ui, ADR 0022). Generated from the same code as
 * the catalogue JSON (catalogJson, composition, DATA), never hand-written,
 * so the pages can't drift; `npm test` fails when they are stale.
 *
 *   npm run parts:docs -- gauge.power   print one piece's page
 *   npm run parts:docs -- --write       write docs/parts/<id>.md and llms.txt,
 *                                       remove pages for pieces that are gone
 *   npm run parts:docs -- --check       exit 1 if the files on disk are stale
 *
 * An unknown id exits 1 and names the closest ids.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { catalogJson, composition } from './catalog.mjs';
import { CATALOG } from '../../src/part-catalog.js';
import { LEVELS } from '../../src/parts.js';
import { mockData, MOCK_STATES } from '../../src/part-mock.js';
import { treeText } from '../../src/part-tree.js';
import { TOKENS, KINDS } from '../../src/tokens.js';
import * as atoms from '../../src/part-atoms.js';
import * as gauges from '../../src/part-gauges.js';
import * as clusters from '../../src/part-clusters.js';
import * as templates from '../../src/part-templates.js';
import { draw } from '../../src/part-catalog.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HEADER = 'Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.';

/** Which src/part-*.js file and export defines each id (checked, not declared). */
const MODULES = [['src/part-atoms.js', atoms], ['src/part-gauges.js', gauges], ['src/part-clusters.js', clusters], ['src/part-templates.js', templates]];
/** @param {string} id @returns {string} e.g. `src/part-gauges.js (GAUGES)` */
export function codeOf(id) {
  for (const [file, mod] of MODULES) {
    for (const [name, v] of Object.entries(mod)) {
      if (name !== name.toUpperCase() || !v || typeof v !== 'object') continue;
      if (Object.hasOwn(v, id)) return `${file} (${name})`;
    }
  }
  return 'unknown';
}

/** The stylesheets the gallery loads for parts (parts.html), theme.css aside. */
const SHEETS = ['parts.css', 'trace.css', 'story.css'];
let rules;
/** CSS rules as {sel: [{classes, attrs}], vars}, parsed once. */
function cssRules() {
  if (rules) return rules;
  const css = SHEETS.map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
    sel: sel.split(',').map((s) => {
      const own = s.replace(/:root\[[^\]]*\]|html\[[^\]]*\]/g, '');
      return {
        classes: [...own.matchAll(/\.([\w-]+)/g)].map((m) => m[1]),
        attrs: [...own.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].map((m) => (m[2] === undefined ? m[1] : `${m[1]}=${m[2]}`)),
      };
    }),
    vars: [...body.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]),
  }));
  return rules;
}

/**
 * Colour tokens a piece's drawing can use: every token in a rule whose
 * selector's classes and attributes all appear somewhere in the piece drawn
 * in every variant and mock state (an atom: with each of its samples). An over-estimate by design (a day-only
 * rule counts), never a guess: fonts are left out.
 * @param {string} id @returns {string[]} token names, sorted by kind then name
 */
export function tokensOf(id) {
  const p = CATALOG[id];
  const inputs = p.level === 'atom' ? p.samples ?? [] : (p.states?.length ? p.states : MOCK_STATES).map((s) => mockData(s));
  const html = Object.keys(p.variants).flatMap((variant) => inputs.map((d) => draw(id, d, { variant }))).join('');
  const classes = new Set([...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)));
  const attrs = new Set([...html.matchAll(/(data-[\w-]+)="([^"]*)"/g)].flatMap((m) => [m[1], `${m[1]}=${m[2]}`]));
  const used = new Set();
  for (const r of cssRules()) {
    const hit = r.sel.some((s) => (s.classes.length || s.attrs.length) && s.classes.every((c) => classes.has(c)) && s.attrs.every((a) => attrs.has(a)));
    if (hit) for (const v of r.vars) if (TOKENS[v] && TOKENS[v].kind !== 'font') used.add(v);
  }
  const order = Object.keys(KINDS);
  return [...used].sort((a, b) => order.indexOf(TOKENS[a].kind) - order.indexOf(TOKENS[b].kind) || a.localeCompare(b));
}

/** Token lines grouped by kind; an atom is drawn only inside a parent. */
function tokenLines(p) {
  const byKind = new Map();
  for (const n of tokensOf(p.id)) byKind.set(TOKENS[n].kind, [...(byKind.get(TOKENS[n].kind) ?? []), `--${n}`]);
  return byKind.size ? [...byKind].map(([k, ns]) => `- ${k}: ${ns.join(', ')}`) : ['- none found'];
}

/** @param {ReturnType<typeof catalogJson>[number]} p @returns {string} one piece's page */
export function pageFor(p) {
  const { uses } = composition();
  const title = (i) => CATALOG[i]?.title ?? '';
  const samples = p.level === 'atom' ? CATALOG[p.id].samples ?? [] : [];
  const input = samples.length ? JSON.stringify(samples[0]) : `mockData('${p.states[0] ?? 'on'}')`;
  const out = [
    `# ${p.title} (\`${p.id}\`)`,
    '',
    `Answers the rider's question: ${p.question ?? 'none of its own'}`,
    '',
    `- id: ${p.id}`,
    `- level: ${p.level}`,
    `- fidelity: ${p.fidelity}`,
    `- product line: ${p.line ?? 'none (shared by every line)'}`,
    `- code: ${codeOf(p.id)}`,
    '',
    '## Variants',
    ...p.variants.map((v) => `- ${v.name}: ${v.label}${v.name === p.default ? ' (default)' : ''}`),
    ...(p.sizes ? ['', '## Sizes per layout', ...Object.entries(p.sizes).map(([k, v]) => `- ${k}: ${v.join(', ')}`)] : []),
    '',
    '## States drawn',
    ...(p.states.length ? p.states.map((s) => `- ${s}`) : ['- none of its own: a parent passes its arguments']),
    ...(samples.length ? ['', '## Arguments (its gallery samples)', ...samples.map((a) => `- \`${JSON.stringify(a)}\``)] : []),
    '',
    '## Data it reads',
    ...(p.reads.length
      ? p.reads.map((r) => `- ${r.key} (${r.unit ?? 'no unit'}): ${r.what ?? 'not in DATA'}. From ${r.from ?? 'unknown'}.`)
      : ['- none of its own (draws from what its parent passes)']),
    '',
    '## Built from',
    '```text',
    treeText(p.id, CATALOG, uses),
    '```',
    '',
    '## Used in',
    ...(p.usedIn.length ? p.usedIn.map((i) => `- [${i}](${i}.md): ${title(i)}`) : ['- nothing yet (a top-level piece)']),
    '',
    '## Colour tokens its CSS uses',
    ...tokenLines(p),
    '- Jobs and contrast pairs: `npm run parts:tokens -- --text`',
    '',
    '## How to draw it',
    '```js',
    `draw('${p.id}', ${input}, { variant: '${p.default}' }) // returns HTML`,
    '```',
    samples.length ? '- draw: src/part-catalog.js (an atom takes its arguments, not ride data)' : `- draw: src/part-catalog.js; mockData: src/part-mock.js (states: ${MOCK_STATES.join(', ')})`,
    '',
    HEADER,
    '',
  ];
  return out.join('\n');
}

const LEVEL_HEAD = { atom: 'Atoms', molecule: 'Molecules (gauges)', organism: 'Organisms', template: 'Templates', page: 'Pages' };
const SCRIPT_WORDS = {
  test: 'every test (~5 s); must be green before a push',
  serve: 'serve the site on http://localhost:8000',
  audit: 'page audit; a severity 3+ finding fails',
  e2e: 'headless Chrome end-to-end scenarios',
  loop: 'rank what to work on next',
  'parts:catalog': 'every part as JSON (`--level`, `--picks`, `--tree <id>`)',
  'parts:tokens': 'colour jobs and contrast pairs as JSON (`--text`, `--kind`)',
  'parts:docs': 'one part\'s doc page (`<id>`); `--write` regenerates docs/parts and llms.txt',
};

/** @param {ReturnType<typeof catalogJson>} all @returns {string} the llms.txt index */
export function llmsTxt(all) {
  const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {};
  return [
    '# Domestique',
    '',
    '> One training app led by a live voice ride coach: a static web app (plain HTML, CSS and ES modules, no build, no dependencies) that reads Bluetooth power, heart rate and cadence, coaches by voice, and tells the after-ride story. Wind Tunnel brand: navy night, lime on target, amber caution, cyan the plan. Its screens are built from a parts library (atoms, gauges, clusters, templates, pages); each part below has its own page, generated from the catalogue.',
    '',
    '## Start here',
    '- [CLAUDE.md](CLAUDE.md): what the app is, the bar, principles, how to test and push',
    '- [LESSONS.md](LESSONS.md): past misses and the rule each one taught; read before editing',
    '- [docs/agent-kit.md](docs/agent-kit.md): skills, agents and how the kit is measured',
    '',
    '## Decisions',
    '- [docs/adr/README.md](docs/adr/README.md): every architecture decision record, by number',
    '',
    '## Parts',
    '- [docs/parts.md](docs/parts.md): how parts work, how to add a metric, variant or view',
    ...LEVELS.flatMap((level) => {
      const ps = all.filter((p) => p.level === level);
      return ps.length ? ['', `### ${LEVEL_HEAD[level] ?? level}`, ...ps.map((p) => `- [${p.title}](docs/parts/${p.id}.md): ${p.question ?? 'no rider question'}`)] : [];
    }),
    '',
    '## Colour jobs',
    '- [src/tokens.js](src/tokens.js): every theme token with its job and contrast pairs',
    '- `npm run parts:tokens`: the same as JSON (`--text` for one fact per line)',
    '',
    '## Commands',
    ...Object.entries(scripts).map(([name, cmd]) => `- \`npm run ${name}\`: ${SCRIPT_WORDS[name] ?? cmd}`),
    '',
  ].join('\n');
}

/** Every generated file, path relative to the repo root -> content. @returns {Map<string, string>} */
export function generate() {
  const all = catalogJson();
  const files = new Map(all.map((p) => [`docs/parts/${p.id}.md`, pageFor(p)]));
  files.set('llms.txt', llmsTxt(all));
  return files;
}

/**
 * What differs between `root` and a fresh generation: missing or changed
 * files, and stale pages under docs/parts for pieces that are gone.
 * @param {string} [root] @returns {string[]} one line per problem; empty when in step
 */
export function check(root = ROOT) {
  const files = generate();
  const problems = [];
  for (const [rel, text] of files) {
    const p = join(root, rel);
    if (!existsSync(p)) problems.push(`missing ${rel}`);
    else if (readFileSync(p, 'utf8') !== text) problems.push(`stale ${rel}`);
  }
  for (const rel of onDisk(root)) if (!files.has(rel)) problems.push(`no such part ${rel}`);
  return problems;
}

/** @param {string} root @returns {string[]} docs/parts/*.md on disk, relative */
const onDisk = (root) => (existsSync(join(root, 'docs/parts')) ? readdirSync(join(root, 'docs/parts')).filter((f) => f.endsWith('.md')).map((f) => `docs/parts/${f}`) : []);

/** Write every page and llms.txt under `root`, remove stale pages. @param {string} [root] */
export function write(root = ROOT) {
  const files = generate();
  mkdirSync(join(root, 'docs/parts'), { recursive: true });
  for (const [rel, text] of files) writeFileSync(join(root, rel), text);
  const gone = onDisk(root).filter((rel) => !files.has(rel));
  for (const rel of gone) rmSync(join(root, rel));
  return { written: files.size, removed: gone };
}

/** Ids nearest to a mistyped one: shared characters in order, then length gap. @param {string} id */
export function closest(id, n = 5) {
  const dist = (a, b) => {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  };
  return Object.keys(CATALOG).map((k) => [k, dist(id, k) - (k.includes(id) ? 10 : 0)]).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, n).map(([k]) => k);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  if (args.includes('--write')) {
    const { written, removed } = write();
    console.log(`wrote ${written} files${removed.length ? `; removed ${removed.join(', ')}` : ''}`);
  } else if (args.includes('--check')) {
    const problems = check();
    if (problems.length) {
      console.error(`${problems.join('\n')}\nParts docs are out of step with the catalogue: run npm run parts:docs -- --write`);
      process.exit(1);
    }
    console.log('parts docs in step');
  } else {
    const id = args.find((a) => !a.startsWith('--'));
    if (!id) { console.error('usage: npm run parts:docs -- <id> | --write | --check'); process.exit(2); }
    const p = catalogJson().find((x) => x.id === id);
    if (!p) { console.error(`no part "${id}"; closest: ${closest(id).join(', ')}`); process.exit(1); }
    process.stdout.write(pageFor(p));
  }
}
