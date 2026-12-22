/**
 * Field shapes without values, and a scan for anything secret-looking.
 *
 * Agents need to know what an API sent (which fields, which types) without
 * ever seeing the values: the repo and its CI logs are public, and a rider's
 * numbers, ids and key are theirs. Used by the Settings "Copy diagnostics"
 * blob (diag.js), the intervals.icu drift check
 * (tools/icu-contract/shape.mjs) and the fixture tests. Pure, no DOM.
 */

/** @param {unknown} v @returns {string} JSON type name: null, array, object, number, string, boolean */
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/**
 * Every field path in a JSON value with the set of types seen there. Array
 * items share one path segment `[]`, so `sportSettings[].ftp` covers every
 * item. Values are never kept.
 * @param {unknown} json
 * @param {number} [depth] how deep to go (default 6)
 * @returns {Map<string, Set<string>>}
 */
export function shapePaths(json, depth = 6) {
  const out = new Map();
  const add = (path, t) => (out.get(path) ?? out.set(path, new Set()).get(path)).add(t);
  const walk = (v, path, d) => {
    const t = typeOf(v);
    if (path) add(path, t);
    if (d >= depth) return;
    if (t === 'array') for (const item of v) walk(item, `${path}[]`, d + 1);
    else if (t === 'object') for (const [k, item] of Object.entries(v)) walk(item, path ? `${path}.${k}` : k, d + 1);
  };
  walk(json, '', 0);
  return out;
}

/**
 * Compact "path:type|type" lines for a JSON value, capped, for diagnostics.
 * @param {unknown} json @param {number} [max] @returns {string[]}
 */
export function shapeLines(json, max = 40) {
  const lines = [...shapePaths(json, 3)].map(([p, ts]) => `${p}:${[...ts].sort().join('|')}`);
  return lines.length > max ? [...lines.slice(0, max), `…${lines.length - max} more`] : lines;
}

/**
 * Has a live response drifted from the fields the app relies on?
 * @param {Map<string, Set<string>>} live shapePaths of the live answer
 * @param {{path: string, type: string, optional?: boolean}[]} fields
 * @returns {{missing: string[], changed: {path: string, want: string, got: string}[]}}
 *   missing: a required field the live answer never sends; changed: a field
 *   whose non-null types no longer include the one the app reads. Null alone
 *   is not drift (a ride can lack a value); an optional field may be absent.
 */
export function drift(live, fields) {
  const missing = [];
  const changed = [];
  for (const f of fields) {
    const seen = live.get(f.path);
    if (!seen) {
      if (!f.optional) missing.push(f.path);
      continue;
    }
    const real = [...seen].filter((t) => t !== 'null');
    if (real.length && !real.includes(f.type)) changed.push({ path: f.path, want: f.type, got: real.sort().join('|') });
  }
  return { missing, changed };
}

/**
 * The fields worth checking against a live answer: a list item's fields are
 * skipped when that list came back empty (no rides or no curve isn't drift).
 * @param {{path: string}[]} fields @param {Map<string, Set<string>>} live
 */
export const applicable = (fields, live) => fields.filter((f) => !f.path.includes('[]') || live.has(f.path.slice(0, f.path.indexOf('[]') + 2)));

/**
 * Patterns that must never leave the phone or land in the repo: API keys
 * (Claude's sk-ant- keys, long runs mixing letters and digits), basic-auth headers, intervals.icu
 * athlete ids (i + digits), e-mail addresses.
 */
export const SECRET_PATTERNS = [
  ['Claude API key', /\bsk-ant-[\w-]+/],
  ['key-like token', /\b(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{20,}\b/],
  ['basic auth', /Basic\s+[A-Za-z0-9+/=]{8,}/],
  ['API_KEY credential', /API_KEY:/],
  ['athlete id', /\bi\d{3,}\b/],
  ['e-mail address', /[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/i],
];

/**
 * Names of the secret patterns a text matches (empty when clean).
 * @param {string} text @returns {string[]}
 */
export const findSecrets = (text) => SECRET_PATTERNS.filter(([, re]) => re.test(String(text))).map(([name]) => name);

/**
 * Replace anything secret-looking in every string of a JSON-able value.
 * @template T @param {T} v @returns {T}
 */
export function redact(v) {
  if (typeof v === 'string') return SECRET_PATTERNS.reduce((s, [, re]) => s.replace(new RegExp(re.source, `${re.flags}g`), '[redacted]'), v);
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redact(x)]));
  return v;
}
