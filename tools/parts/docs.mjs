#!/usr/bin/env node
/**
 * One markdown page per catalogue piece, printed on demand, so an agent loads
 * just the piece it needs instead of whole source files (absorbed from
 * shadcn/ui, ADR 0022). Built from the same code as the catalogue JSON, never
 * written to disk: a Dec 20 with/without check found committed pages cost a
 * regenerate step on every catalogue change and saved nothing.
 *
 *   npm run parts:docs -- gauge.power   one piece's page
 *   npm run parts:docs -- --list        every piece, one line: id, title, question
 *
 * An unknown id exits 1 and names the closest ids.
 */
import { pathToFileURL } from 'node:url';
import { catalogJson, composition } from './catalog.mjs';
import { CATALOG } from '../../src/part-catalog.js';
import { mockData, MOCK_STATES } from '../../src/part-mock.js';
import { treeText } from '../../src/part-tree.js';
import * as atoms from '../../src/part-atoms.js';
import * as gauges from '../../src/part-gauges.js';
import * as clusters from '../../src/part-clusters.js';
import * as templates from '../../src/part-templates.js';
import { draw } from '../../src/part-catalog.js';

const HEADER = 'Printed from the parts catalogue by `npm run parts:docs`.';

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
    ...(p.usedIn.length ? p.usedIn.map((i) => `- ${i}: ${title(i)}`) : ['- nothing yet (a top-level piece)']),
    '',
    '## Colours',
    '- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`',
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


/** Every piece, one line each: id, title and the rider question. @returns {string} */
export function listText() {
  return catalogJson().map((p) => `${p.id}  ${p.title}: ${p.question ?? 'no rider question'}`).join('\n');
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
  if (args.includes('--list')) console.log(listText());
  else {
    const id = args.find((a) => !a.startsWith('--'));
    if (!id) { console.error('usage: npm run parts:docs -- <id> | --list'); process.exit(2); }
    const p = catalogJson().find((x) => x.id === id);
    if (!p) { console.error(`no part "${id}"; closest: ${closest(id).join(', ')}`); process.exit(1); }
    process.stdout.write(pageFor(p));
  }
}
