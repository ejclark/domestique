/**
 * Composition: which pieces each piece is built from, found by drawing it.
 *
 * Agents (and people) compose pieces more reliably when they can see the
 * whole structure: a gauge is a state word and a number, a cluster is three
 * gauges, a screen is a cluster. The catalogue already declares `slots`, but
 * atoms are drawn through `ctx.atom` and never declared, and a declaration
 * can drift from what the code draws. So this module draws every piece in
 * every variant and mock state with a recorder on `ctx.slot` and `ctx.atom`,
 * and reports what each one actually used. Nothing is declared by hand, so
 * it cannot drift (the same rule as the catalogue JSON: one source).
 *
 * Pure: the catalogue and a mock-data function in, plain records out.
 */
import { renderPiece } from './parts.js';

/**
 * A copy of the catalogue whose renders record every child they draw.
 * @param {Record<string, object>} catalog
 * @param {Map<string, Set<string>>} seen piece id -> ids it drew directly
 * @returns {Record<string, object>}
 */
function recording(catalog, seen) {
  const out = {};
  for (const [id, p] of Object.entries(catalog)) {
    seen.set(id, seen.get(id) ?? new Set());
    const variants = {};
    for (const [name, v] of Object.entries(p.variants)) {
      variants[name] = {
        ...v,
        render: (input, ctx, opts) => {
          const rec = (child) => seen.get(id).add(child);
          return v.render(input, {
            ...ctx,
            slot: (child, o) => { rec(child); return ctx.slot(child, o); },
            atom: (a, args) => { rec(a); return ctx.atom(a, args); },
          }, opts);
        },
      };
    }
    out[id] = { ...p, variants };
  }
  return out;
}

/**
 * What every piece draws directly, across all its variants and mock states
 * (a template with its own demo fill, as the gallery shows it).
 * @param {Record<string, object>} catalog
 * @param {(state: string) => object} mockData
 * @returns {Record<string, string[]>} id -> ids it is built from, in the
 *   order it first draws them (a cluster's gauges top to bottom)
 */
export function usesAll(catalog, mockData) {
  const seen = new Map();
  const cat = recording(catalog, seen);
  for (const p of Object.values(cat)) {
    if (p.level === 'atom') continue; // an atom draws marks, not pieces
    for (const variant of Object.keys(p.variants)) {
      for (const s of p.states ?? []) {
        renderPiece(p.id, mockData(s), { catalog: cat, variant }); // a template draws its own demo fill
      }
    }
  }
  return Object.fromEntries([...seen].map(([id, set]) => [id, [...set]]));
}

/**
 * The reverse: for each piece, the pieces that draw it.
 * @param {Record<string, string[]>} uses from usesAll
 * @returns {Record<string, string[]>}
 */
export function usedIn(uses) {
  const out = Object.fromEntries(Object.keys(uses).map((id) => [id, []]));
  for (const [id, kids] of Object.entries(uses)) for (const k of kids) (out[k] ??= []).push(id);
  for (const k of Object.keys(out)) out[k].sort();
  return out;
}

/**
 * A piece and everything under it as an indented tree, one piece a line,
 * id then title: the shape a builder copies when composing a new screen.
 * @param {string} id
 * @param {Record<string, object>} catalog
 * @param {Record<string, string[]>} uses from usesAll
 * @returns {string}
 */
export function treeText(id, catalog, uses) {
  const lines = [`${id}  ${catalog[id]?.title ?? ''}`.trimEnd()];
  const walk = (pid, pad, path) => {
    const kids = uses[pid] ?? [];
    kids.forEach((k, i) => {
      const last = i === kids.length - 1;
      const loop = path.includes(k) ? '  (repeats above)' : '';
      lines.push(`${pad}${last ? '└── ' : '├── '}${k}  ${catalog[k]?.title ?? ''}${loop}`.trimEnd());
      if (!loop) walk(k, pad + (last ? '    ' : '│   '), [...path, k]);
    });
  };
  walk(id, '', [id]);
  return lines.join('\n');
}
