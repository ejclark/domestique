/**
 * Sweaty-hand tap targets: how tall each control on the ride page is
 * guaranteed to be, read from the real markup (index.html) and the
 * stylesheets it loads, in load order, with a small CSS cascade (selector
 * match, specificity, then source order).
 *
 * Pass marks (docs/ux-eval.md, "Sweaty-hand criteria"):
 * - mid-ride controls: 48 CSS px (Material Design touch target, 48 dp; Apple
 *   HIG asks 44 pt, WCAG 2.2 SC 2.5.5 AAA asks 44 px). Under 44 is sev 3
 *   (a gloved or sweaty thumb misses), 44 to 47 sev 2.
 * - every other button: WCAG 2.2 SC 2.5.8 (AA) floor of 24 px, sev 3 under it.
 *
 * Limits: reads min-height only (the guarantee), not a height a grid or
 * padding happens to give; width and spacing, and controls drawn by script,
 * are checked by eye in deploy screenshots and by headless Chrome where it
 * runs. Rules behind state pseudo-classes (:active, :hover...) don't count.
 */

/** Containers whose buttons are used mid-ride (ride bar, effort bar, coach's strip, pivot, controls, Adjust sheet). */
export const RIDE_SCOPES = ['.ridebar', '.effort-bar', '.talk-bar', '.coach-me', '#pivot', '.controls', '#adjust'];
export const RIDE_MIN = 48;
export const HIG_MIN = 44;
export const WCAG_MIN = 24;

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const attrsOf = (s) => Object.fromEntries([...s.matchAll(/([a-zA-Z_:][-\w:.]*)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)].map((m) => [m[1].toLowerCase(), (m[2] ?? '').replace(/^["']|["']$/g, '')]));
const node = (tag, a) => ({ tag, id: a.id ?? null, classes: (a.class ?? '').split(/\s+/).filter(Boolean), attrs: a });

/**
 * Every <button> in a page, each with its ancestor chain (outermost first,
 * the button last). `body` carries `bodyAttrs` (e.g. data-riding="true").
 * @param {string} html @param {Record<string, string>} [bodyAttrs]
 * @returns {Array<{chain: object[], label: string}>}
 */
export function buttons(html, bodyAttrs = {}) {
  const src = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const stack = [];
  const out = [];
  for (const m of src.matchAll(/<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    if (m[3] != null) { for (const b of out) if (b.open && stack.includes(b.el)) b.label += m[3]; continue; }
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') {
      const at = stack.map((n) => n.tag).lastIndexOf(tag);
      if (at >= 0) stack.length = at;
      continue;
    }
    const a = attrsOf(m[2]);
    const n = node(tag, tag === 'body' ? { ...a, ...bodyAttrs } : a);
    if (tag === 'button') out.push({ el: n, chain: [...stack, n], label: '', open: true });
    if (!VOID.has(tag) && !m[2].trim().endsWith('/')) stack.push(n);
  }
  for (const b of out) b.open = false;
  return out.map(({ chain, label, el }) => ({ chain, label: (el.attrs['aria-label'] || label).replace(/\s+/g, ' ').trim() || (el.id ? `#${el.id}` : el.classes[0] ?? 'button') }));
}

/** One compound selector (no combinators) as parts, or null when it uses a state pseudo-class. */
function compound(s) {
  const parts = { tag: null, ids: [], classes: [], attrs: [], nots: [] };
  let rest = s;
  rest = rest.replace(/:not\(([^()]*)\)/g, (_, inner) => { parts.nots.push(inner); return ''; });
  if (/:[a-z-]+/i.test(rest.replace(/\[[^\]]*\]/g, ''))) return null; // :active, :hover, ::before...
  rest = rest.replace(/\[([\w-]+)(?:([~|^$*]?=)"?([^"\]]*)"?)?\]/g, (_, k, op, v) => { parts.attrs.push([k.toLowerCase(), op ?? null, v ?? null]); return ''; });
  rest = rest.replace(/#([\w-]+)/g, (_, id) => { parts.ids.push(id); return ''; });
  rest = rest.replace(/\.([\w-]+)/g, (_, c) => { parts.classes.push(c); return ''; });
  const tag = rest.trim();
  if (tag && tag !== '*') parts.tag = tag.toLowerCase();
  return parts;
}

function matchOne(n, p) {
  if (p.tag && p.tag !== n.tag) return false;
  if (p.ids.some((id) => id !== n.id)) return false;
  if (p.classes.some((c) => !n.classes.includes(c))) return false;
  for (const [k, op, v] of p.attrs) {
    if (!(k in n.attrs)) return false;
    if (op === '=' && n.attrs[k] !== v) return false;
  }
  for (const inner of p.nots) { const q = compound(inner); if (q && matchOne(n, q)) return false; }
  return true;
}

/**
 * Specificity [ids, classes+attrs+pseudo, tags] of a selector, or null when
 * it doesn't match the chain's last element. Descendant and child combinators
 * are both read as descendant (a safe over-match for a floor check).
 * @param {string} sel @param {object[]} chain
 */
export function matches(sel, chain) {
  const steps = sel.trim().replace(/\s*>\s*/g, ' ').split(/\s+/).map(compound);
  if (steps.some((s) => !s)) return null;
  let i = chain.length - 1;
  if (!matchOne(chain[i], steps[steps.length - 1])) return null;
  for (let s = steps.length - 2; s >= 0; s--) {
    i--;
    while (i >= 0 && !matchOne(chain[i], steps[s])) i--;
    if (i < 0) return null;
  }
  return steps.reduce((t, p) => [t[0] + p.ids.length, t[1] + p.classes.length + p.attrs.length + p.nots.length, t[2] + (p.tag ? 1 : 0)], [0, 0, 0]);
}

/** Does cascade key a (specificity..., source order) beat b? */
const later = (a, b) => { const k = a.findIndex((v, i) => v !== b[i]); return k >= 0 && a[k] > b[k]; };

/**
 * The winning value of one property for an element, by cascade.
 * @param {string[]} sheets CSS sources in load order
 * @param {object[]} chain @param {string} prop
 * @returns {{value: string, sel: string}|null}
 */
export function cascade(sheets, chain, prop) {
  let best = null;
  let order = 0;
  for (const css of sheets) {
    const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{([\s\S]*?\})\s*\}/g, (all, inner) => (/prefers-reduced-motion/.test(all) ? '' : inner));
    for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const decl = m[2].match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
      order++;
      if (!decl) continue;
      for (const sel of m[1].split(',')) {
        const sp = matches(sel, chain);
        if (!sp) continue;
        const key = [...sp, order];
        if (!best || later(key, best.key)) best = { key, value: decl[1].trim(), sel: sel.trim() };
      }
    }
  }
  return best && { value: best.value, sel: best.sel };
}

const px = (v) => (v && /^\d+(\.\d+)?px$/.test(v) ? Number.parseFloat(v) : 0);
const inScope = (chain, scope) => chain.some((n) => (scope[0] === '#' ? n.id === scope.slice(1) : n.classes.includes(scope.slice(1))));

/**
 * Tap-target rows for the audit: each mid-ride control's guaranteed height
 * while riding against 48 px, and the smallest other button against 24 px.
 * @param {string} html index.html @param {string[]} sheets its stylesheets in load order
 */
export function targetChecks(html, sheets) {
  const rows = [];
  const ride = buttons(html, { 'data-riding': 'true' });
  const isRide = (b) => RIDE_SCOPES.some((s) => inScope(b.chain, s)) && !b.chain.some((n) => n.classes.includes('setup-only'));
  for (const b of ride.filter(isRide)) {
    const w = cascade(sheets, b.chain, 'min-height');
    const h = px(w?.value);
    rows.push({ persona: 'sweaty hand', what: `tap target: ${b.label}`, value: `${h} px${w ? ` (${w.sel})` : ''}`, need: `${RIDE_MIN} px`, ok: h >= RIDE_MIN, sev: h < HIG_MIN ? 3 : 2 });
  }
  const rest = buttons(html, { 'data-riding': 'false' }).filter((b) => !isRide(b) && !b.chain.some((n) => n.classes.includes('linkish')));
  const sized = rest.map((b) => ({ b, h: px(cascade(sheets, b.chain, 'min-height')?.value) })).sort((x, y) => x.h - y.h);
  if (sized.length) {
    const small = sized.filter((s) => s.h < WCAG_MIN);
    rows.push({ persona: 'any hand', what: 'every other button at least the WCAG 2.5.8 floor', value: small.length ? small.slice(0, 4).map((s) => `${s.b.label} ${s.h} px`).join(', ') : `smallest ${sized[0].h} px`, need: `${WCAG_MIN} px`, ok: !small.length, sev: 3 });
  }
  return rows;
}
