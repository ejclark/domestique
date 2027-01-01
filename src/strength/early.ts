/**
 * What the 3D lifter can begin before the lifting page is there. strength.html names this file first, so it asks for no more than it needs: in3d.ts brings half the page along.
 * Painting his skin is the longest work he has of his own, on threads of their own (../lifter3d/painting.ts), and needs nothing that is still on the line.
 */
/** The switch for everybody (in3d.ts says what the address can change). */
export const IN_3D = true;
/** @param search the address's own part */
export function asked(search: string = globalThis.location?.search, on = IN_3D): 'off'|'on'|'any' {
  const v = new URLSearchParams(search ?? '').get('lifter');
  return v === '3d-any' ? 'any' : v === '3d' ? 'on' : v === 'flat' ? 'off' : on ? 'on' : 'off';
}

/** The card's own name, for the report. */
export const found = { card: '' };
/** Is there a real graphics card? Asked before anything is fetched: a machine that draws 3D with its processor would stand still for seconds just to find out. @returns what is wrong, or '' */
export function noCard(make: (...a: any[]) => any = () => document.createElement('canvas')): string {
  const gl = make().getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return 'no graphics card for 3D';
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = found.card = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page may hold only so many
  return /swiftshader|llvmpipe|software|basic render/i.test(name) ? `3D would be drawn by the processor (${name.slice(0, 60)})` : '';
}

let looked: string|null = null;
/** The card, looked at once a page: what is wrong with it, or ''. */
export const card = (): string => (looked ??= noCard());

/** Paint his skin now. Where he won't be shown, nothing is painted. @returns whether it was begun */
export function early({ look = card, paint = () => import('../lifter3d/painting.ts').then((m) => m.paintings()) }: { look?: () => string, paint?: () => Promise<unknown> } = {}): boolean {
  const mode = asked();
  if (mode === 'off' || (mode !== 'any' && look())) return false;
  paint().catch(() => {}); // lost on the way: in3d.ts asks again when he is wanted
  return true;
}
if (globalThis.document?.getElementById?.('boot-guard')) early();
