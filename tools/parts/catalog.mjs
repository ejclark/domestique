#!/usr/bin/env node
/**
 * The parts catalogue as JSON, for agents: the same pieces, questions,
 * variants, states and data reads the gallery (parts.html) shows people,
 * generated from the same code so the two never drift. Optionally applies a
 * copied picks line to show which variant each piece would draw.
 *
 *   npm run parts:catalog                      every piece
 *   npm run parts:catalog -- --level molecule  one level
 *   npm run parts:catalog -- --picks 'parts-picks v2 {...}'
 *   npm run parts:catalog -- --tree screen.ride   what a piece is built from
 *   npm run parts:catalog -- --tree               every page and template
 *
 * Each record carries `uses` (the pieces it draws, found by drawing it, see
 * src/part-tree.js) and `usedIn` (the pieces that draw it).
 */
import { pathToFileURL } from 'node:url';
import { CATALOG } from '../../src/part-catalog.js';
import { DATA, readsOf, variantFor } from '../../src/parts.js';
import { decodeAll } from '../../src/part-picks.js';
import { mockData } from '../../src/part-mock.js';
import { usesAll, usedIn, treeText } from '../../src/part-tree.js';

let cached;
/** What each piece draws and what draws it, worked out once per run. */
export function composition() {
  if (!cached) { const uses = usesAll(CATALOG, mockData); cached = { uses, usedIn: usedIn(uses) }; }
  return cached;
}

/**
 * Trees for one piece, or for every page and template when no id is given.
 * @param {string} [id] @returns {string}
 */
export function trees(id) {
  const { uses } = composition();
  const ids = id ? [id] : Object.values(CATALOG).filter((p) => p.level === 'page' || p.level === 'template').map((p) => p.id);
  for (const i of ids) if (!CATALOG[i]) throw new Error(`no part ${i}`);
  return ids.map((i) => treeText(i, CATALOG, uses)).join('\n\n');
}

/**
 * One plain record per piece, in catalog order.
 * @param {{level?: string, picks?: Record<string, string>}} [o]
 */
export function catalogJson({ level, picks = {} } = {}) {
  const { uses, usedIn: by } = composition();
  return Object.values(CATALOG)
    .filter((p) => !level || p.level === level)
    .map((p) => ({
      id: p.id,
      level: p.level,
      fidelity: p.fidelity ?? 'draft',
      line: p.line ?? null,
      title: p.title,
      question: p.question ?? null,
      reads: readsOf(p, CATALOG).map((k) => ({ key: k, ...(DATA[k] ?? {}) })),
      slots: p.slots ?? [],
      uses: uses[p.id] ?? [],
      usedIn: by[p.id] ?? [],
      variants: Object.entries(p.variants).map(([name, v]) => ({ name, label: v.label })),
      default: p.default,
      draws: variantFor(p, picks),
      states: p.states ?? [],
      ...(p.sizes ? { sizes: p.sizes } : {}),
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  if (process.argv.includes('--tree')) {
    const id = arg('--tree');
    console.log(trees(id && !id.startsWith('--') ? id : undefined));
    process.exit(0);
  }
  const line = arg('--picks');
  const picks = line ? decodeAll(line, CATALOG)?.picks ?? {} : {};
  console.log(JSON.stringify(catalogJson({ level: arg('--level'), picks }), null, 2));
}
