/**
 * What the 3D lifter can begin before the page is there. A file of its own that asks for no other: in3d.js brings half the page along, and
 * strength.html calls early() as soon as it opens. Painting his skin is his longest wait of his own, on threads of their own (../lifter3d/painting.js).
 *   asked()     is he wanted on this page: 'off', 'on' or 'any'   (the address, see in3d.js)
 *   card()      what is wrong with the graphics card, or '': looked at once a page
 *   early()     his skin, painted while all else is still on the line
 */
export const IN_3D = true;
/** @param {string} [search] the address's own part @returns {'off'|'on'|'any'} */
export function asked(search = globalThis.location?.search, on = IN_3D) {
  const v = new URLSearchParams(search ?? '').get('lifter');
  return v === '3d-any' ? 'any' : v === '3d' ? 'on' : v === 'flat' ? 'off' : on ? 'on' : 'off';
}

/** The card's own name, for the report. */
export const found = { card: '' };
/** Is there a real graphics card? Asked before anything is fetched: a machine that draws 3D with its processor would stand still for seconds just to find out. @returns {string} what is wrong, or '' */
export function noCard(make = () => document.createElement('canvas')) {
  const gl = make().getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return 'no graphics card for 3D';
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = found.card = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page may hold only so many
  return /swiftshader|llvmpipe|software|basic render/i.test(name) ? `3D would be drawn by the processor (${name.slice(0, 60)})` : '';
}
/** The card, looked at once a page: what is wrong with it, or ''. */
let looked = null;
export const card = () => (looked ??= noCard());

/** Start painting his skin before the page is here: it needs nothing else, and all else he waits for is still on the line. Where he won't be shown, nothing is painted. */
export async function early({ look = card, paint: skin = () => import('../lifter3d/painting.js').then((m) => m.paintings()) } = {}) {
  const mode = asked();
  if (mode === 'off' || (mode !== 'any' && look())) return false;
  await skin();
  return true;
}
