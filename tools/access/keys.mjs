/**
 * What somebody without a finger, a mouse or eyes on the screen meets: which controls the page says it has (Chrome's own accessibility tree, open or sealed parts alike), what Tab
 * reaches, whether the place is seen, and whether it is still there after a press.
 */
import { decodePng } from '../deploy-shots/png.mjs';

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const CODES = { Tab: 9, Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, Backspace: 8 };

/** One press, as a keyboard sends it. @param {object} p @param {string} key @param {{shift?: boolean, ctrl?: boolean}} [o] */
export async function press(p, key, { shift = false, ctrl = false } = {}) {
  const text = key === 'Enter' ? '\r' : key === 'Space' ? ' ' : key.length === 1 ? key : undefined;
  const ev = { key: key === 'Space' ? ' ' : key, code: key.length === 1 ? (/\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`) : key, windowsVirtualKeyCode: CODES[key] ?? key.toUpperCase().charCodeAt(0), modifiers: (shift ? 8 : 0) + (ctrl ? 2 : 0) };
  await p.send('Input.dispatchKeyEvent', { type: text && !ctrl ? 'keyDown' : 'rawKeyDown', ...ev, ...(text && !ctrl && { text }) });
  await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...ev });
  await wait(60);
}
/** Letters into whatever has the place. */
export const type = async (p, text) => { await p.send('Input.insertText', { text }); await wait(80); };
export const pause = wait;

const PRESSABLE = new Set(['button', 'link', 'radio', 'checkbox', 'switch', 'textbox', 'searchbox', 'spinbutton', 'combobox', 'listbox', 'slider', 'tab', 'menuitem', 'option', 'DisclosureTriangle', 'PopUpButton']);
const val = (n, name) => n.properties?.find((x) => x.name === name)?.value?.value;

/** What the page tells a screen reader or a voice: every node that counts, in order. @returns {Promise<{role: string, name: string, desc: string, value: any, dom: number, ax: string, parent: string, state: object}[]>} */
export async function tree(p) {
  await p.send('Accessibility.enable');
  const { nodes } = await p.send('Accessibility.getFullAXTree');
  const by = new Map(nodes.map((n) => [n.nodeId, n]));
  /** The boxes it stands in that have a name, nearest first. */
  const inside = (n) => { const out = []; for (let u = by.get(n.parentId); u; u = by.get(u.parentId)) if (!u.ignored && u.name?.value) out.push({ role: u.role?.value, name: u.name.value }); return out; };
  return nodes.filter((n) => !n.ignored).map((n) => ({
    inside: inside(n),
    role: n.role?.value, name: (n.name?.value ?? '').replace(/\s+/g, ' ').trim(), desc: n.description?.value ?? '', value: n.value?.value, dom: n.backendDOMNodeId, ax: n.nodeId, parent: n.parentId,
    state: Object.fromEntries(['checked', 'pressed', 'expanded', 'selected', 'disabled', 'invalid', 'focused', 'modal', 'live', 'required', 'errormessage', 'focusable', 'valuemin', 'valuemax', 'valuetext'].map((k) => [k, val(n, k)]).filter(([, v]) => v !== undefined)),
  }));
}
export const controlsOf = (nodes) => nodes.filter((n) => PRESSABLE.has(n.role) && !n.state.disabled);

/** A function run on the thing itself, wherever it stands. @param {number} dom its backendDOMNodeId @param {string} fn 'function () { ... this ... }' */
export async function on(p, dom, fn) {
  const { object } = await p.send('DOM.resolveNode', { backendNodeId: dom });
  if (!object?.objectId) return null;
  const r = await p.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: fn, returnByValue: true, awaitPromise: true });
  return r.result?.value ?? null;
}
/** Where a finger would press it: its own box, or the label's that belongs to it when that is larger. { x, y, w, h } or null when it isn't drawn. */
export const boxOf = (p, dom) => on(p, dom, `function () {
  let e = this.nodeType === 1 ? this : this.parentElement; if (!e) return null;
  const big = (a, b) => !a || (b && b.width * b.height > a.width * a.height) ? b : a;
  let r = e.getBoundingClientRect();
  const lab = e.closest('label') ?? [...(e.labels ?? [])][0]; if (lab && (lab.contains(e) || /radio|checkbox/.test(e.type))) r = big(r, lab.getBoundingClientRect());
  /* a part that wraps the real input: its host is what a finger meets */
  const host = e.getRootNode().host; if (host && r.width * r.height < 100) r = big(r, host.getBoundingClientRect());
  if (host) for (let u = e.parentElement; u; u = u.parentElement) { const b = u.getBoundingClientRect(); if (u.hasAttribute('part') && b.height <= 80) r = big(r, b); }
  return r.width < 1 || r.height < 1 ? null : { x: r.x, y: r.y, w: r.width, h: r.height };
}`);

/** The thing that has the place now, inside sealed parts too. */
const ACTIVE = `(() => { let e = document.activeElement; while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement; return e; })()`;
export const focused = (p) => p.evaluate(`(() => { const e = ${ACTIVE}; if (!e || e === document.body || e === document.documentElement) return null; const r = e.getBoundingClientRect();
  if (!e.__key) e.__key = 'k' + (window.__keys = (window.__keys ?? 0) + 1);
  let own = r; for (const l of [e.closest('label'), ...(e.labels ?? [])]) if (l?.contains(e) || (l && /radio|checkbox/.test(e.type))) { const b = l.getBoundingClientRect(); if (b.width * b.height > own.width * own.height) own = b; }
  if (e.getRootNode().host) for (let u = e.parentElement; u; u = u.parentElement) { const b = u.getBoundingClientRect(); if (u.hasAttribute('part') && b.height <= 80 && b.width * b.height > own.width * own.height) own = b; }
  const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, own.x + own.width / 2)), Math.min(innerHeight - 1, Math.max(0, own.y + own.height / 2)));
  let host = e; while (host.getRootNode().host) host = host.getRootNode().host;
  return { key: e.__key, tag: e.tagName.toLowerCase(), id: e.id, cls: [...e.classList].slice(0, 2).join('.'), type: e.type ?? '', name: e.name ?? '', say: (e.getAttribute('aria-label') || e.innerText || [...(e.labels ?? [])].map((l) => l.innerText).join(' ') || host.innerText || host.getAttribute?.('label') || '').replace(/\\s+/g, ' ').trim().slice(0, 60),
    x: own.x, y: own.y, w: own.width, h: own.height, edge: r.width > 11 && r.height > 11 ? 2 * (r.width + r.height) : 2 * (own.width + own.height), shown: own.bottom > 1 && own.top < innerHeight - 1, under: Boolean(top) && !(host.contains(top) || top.contains(host) || [...(e.labels ?? [])].some((l) => l.contains(top))), top: own.y + scrollY, dialog: (() => { for (let n = e; n; n = n.assignedSlot ?? n.parentElement ?? n.getRootNode().host) if (n.matches?.('dialog, [role=dialog], [role=alertdialog]')) return true; return false; })() }; })()`);

/** Is the place seen? The spot is photographed with it and without, and the dots that changed enough to tell apart (3 to 1, WCAG 2.2) are counted, against a line one dot wide round it. */
export async function ringSeen(p, f) {
  const pad = 6, clip = { x: Math.max(0, f.x - pad), y: Math.max(0, f.y - pad), width: Math.min(900, f.w + 2 * pad), height: Math.min(500, f.h + 2 * pad), scale: 1 };
  const snap = async () => decodePng(Buffer.from((await p.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, x: clip.x + f.sx, y: clip.y + f.sy } })).data, 'base64'));
  await p.evaluate(`(() => { const s = document.createElement('style'); s.id = '__still'; s.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important }'; document.head.append(s); })()`);
  Object.assign(f, await p.evaluate(`({ sx: scrollX, sy: scrollY })`));
  await wait(60);
  const withIt = await snap();
  await p.evaluate(`(() => { const e = ${ACTIVE}; window.__had = e; e.blur(); })()`);
  await wait(60);
  const without = await snap();
  await p.evaluate(`window.__had?.focus({ preventScroll: true, focusVisible: true }); document.getElementById('__still')?.remove()`);
  let changed = 0;
  const lum = (d, i) => { const c = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * c(d[i]) + 0.7152 * c(d[i + 1]) + 0.0722 * c(d[i + 2]); };
  if (withIt.width === without.width && withIt.height === without.height) for (let i = 0; i < withIt.data.length; i += 4) { const a = lum(withIt.data, i), b = lum(without.data, i); if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3) changed += 1; }
  const dpr = withIt.width / clip.width;
  return changed / (f.edge * dpr); // its own edge, or its label's when it is hidden
}

/** Tab from the top until it has come round. @param {object} p @param {{most?: number, rings?: boolean}} [o] @returns {Promise<object[]>} each stop, in order */
export async function tabWalk(p, { most = 70, rings = true } = {}) {
  await p.evaluate(`(() => { document.activeElement?.blur?.(); getSelection()?.removeAllRanges(); scrollTo(0, 0); })()`);
  const stops = [], seen = new Set();
  let out = 0;
  for (let i = 0; i < most; i += 1) {
    await press(p, 'Tab');
    const f = await focused(p);
    if (!f) { out += 1; if (out > 1) break; continue; }
    if (seen.has(f.key)) break;
    seen.add(f.key);
    if (rings && f.shown) f.ring = await ringSeen(p, f).catch(() => null);
    stops.push(f);
  }
  return stops;
}
