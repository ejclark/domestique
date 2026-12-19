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
 */
import { pathToFileURL } from 'node:url';
import { CATALOG } from '../../src/part-catalog.js';
import { DATA, readsOf, variantFor } from '../../src/parts.js';
import { decodeAll } from '../../src/part-picks.js';

/**
 * One plain record per piece, in catalog order.
 * @param {{level?: string, picks?: Record<string, string>}} [o]
 */
export function catalogJson({ level, picks = {} } = {}) {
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
      variants: Object.entries(p.variants).map(([name, v]) => ({ name, label: v.label })),
      default: p.default,
      draws: variantFor(p, picks),
      states: p.states ?? [],
      ...(p.sizes ? { sizes: p.sizes } : {}),
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const line = arg('--picks');
  const picks = line ? decodeAll(line, CATALOG)?.picks ?? {} : {};
  console.log(JSON.stringify(catalogJson({ level: arg('--level'), picks }), null, 2));
}
