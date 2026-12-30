/**
 * Which man is on the screen: the film man (film-man.js) or the drawn one. One switch for the live lifter, the lessons and every picture made beforehand (tools/lifter3d), so a page never
 * shows two men. Loads nothing heavy by itself.
 */
/** The film man in place of the drawn one, for everybody. In the address, for one page: ?man=film or ?man=drawn. */
export const FILMED = true;
/** @param {string} [search] the address's own part */
export function filmed(search = globalThis.location?.search, on = FILMED) { const v = new URLSearchParams(search ?? '').get('man'); return v === 'film' || (v !== 'drawn' && on); }
/** ms a page waits for the film man's files once everything else is here. Later than that he is there the next time: his files are kept by then, and nobody sees one man turn into another. */
export const MAN_MS = 2500;
const sizeOf = (quality) => (quality === 'phone' ? 'phone' : 'laptop'), begun = {};
/** Both of his code files are asked for at once: one that asks for the next costs a phone a trip over the network. */
const fetched = (size) => Promise.all([import('./film-man.js'), import('./film-man-file.js')]).then(([m]) => m.loadMan(size)).catch(() => null);
/** Begin with his files now, for whoever asks for him next: once the body he rides on is here, the line is free while the rest is still being worked out. */
export function early(quality, man = filmed(), load = fetched) { if (man) begun[sizeOf(quality)] ??= load(sizeOf(quality)); }
/** His files, on their way: nothing for the drawn man, or where they can't be had. @param {boolean} man @param {string} quality of the stage: a phone gets the small ones @returns {(ms?: number) => Promise<object | null>} ask with how long to wait */
export function coming(man, quality, load = fetched) {
  const size = sizeOf(quality), files = man ? begun[size] ?? load(size) : null; delete begun[size]; // not kept: once he stands, nobody needs them again
  return (ms = MAN_MS) => (files ? Promise.race([files, ...(Number.isFinite(ms) ? [new Promise((ok) => setTimeout(ok, ms, null))] : [])]) : Promise.resolve(null));
}
/** For a picture made beforehand: he is on the stage, or it is no picture. */
export async function stand(stage, quality = 'laptop', man = filmed()) { if (!man) return null; const files = await coming(true, quality)(Infinity); if (!files) throw new Error('the film man has no files here'); return stage.be(files); }
/** Whose work he is made with. CC BY asks for the name, the license and that it was changed, where he is shown. */
export const CREDIT = [
  { what: 'His head', from: 'GNM head', at: 'https://github.com/google/gnm', by: 'Google', license: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' },
  { what: 'Skin detail', from: 'Infinite, 3D Head Scan', at: 'https://www.triplegangers.com', by: 'Lee Perry-Smith', license: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
];
