/**
 * Which man is on the screen: the film man (film-man.ts) or the drawn one. One switch for the live lifter, the lessons and every picture made beforehand (tools/lifter3d), so a page never
 * shows two men. Loads nothing heavy by itself.
 */
/** The film man in place of the drawn one, for everybody. In the address, for one page: ?man=film or ?man=drawn. */
export const FILMED = true;
/** @param search the address's own part */
export function filmed(search: string = globalThis.location?.search, on = FILMED) { const v = new URLSearchParams(search ?? '').get('man'); return v === 'film' || (v !== 'drawn' && on); }
/** ms a page waits for the film man's files once everything else is here. Later than that he is there the next time: his files are kept by then, and nobody sees one man turn into another. */
export const MAN_MS = 2500;
/** On a laptop he is waited for longer: the page says he is on the way, a workout is still being set up, and after an update his files come down afresh. At 2.5 s a whole workout was watched with the drawn man in his place (Dec 30). */
export const waitsFor = (quality) => (sizeOf(quality) === 'laptop' ? 9000 : MAN_MS);
/** Bytes of his files that a page waits for, by size (test: they are what lies in man/). */
export const MAN_BYTES = { phone: 1.1e6, laptop: 2.2e6 };
/**
 * How long to wait for him on this line: as the body before him came down. On a line that would need three times the wait he can't be here in time, so the drawn man stands at once and the
 * film man comes at the next visit. A body that was kept from last time says nothing about the line, and then he is waited for.
 */
export function waitOn(quality, seen: Pick<PerformanceResourceTiming, 'name'|'requestStart'|'responseEnd'|'transferSize'>[] = (globalThis.performance?.getEntriesByType?.('resource') ?? []) as PerformanceResourceTiming[]) {
  const ms = waitsFor(quality), of = seen.find((e) => /\/body\.bin$/.test(e.name.split('?')[0]) && e.transferSize > 0 && e.responseEnd > e.requestStart && e.requestStart > 0);
  return of && (MAN_BYTES[sizeOf(quality)] * (of.responseEnd - of.requestStart)) / of.transferSize > 3 * ms ? 0 : ms;
}
const sizeOf = (quality) => (quality === 'phone' ? 'phone' : 'laptop'), begun: Loose = {};
/** Both of his code files are asked for at once: one that asks for the next costs a phone a trip over the network. */
const fetched = (size, late) => Promise.all([import('./film-man.ts'), import('./film-man-file.ts')]).then(([m]) => m.loadMan(size, undefined, late)).catch(() => null);
/** late: nobody waits for him any more. His files still come down and are kept for the next time, but they aren't worked out now: the drawn man is being put together, and a phone has one pair of hands. */
const ask = (size, load) => { const on: {late: boolean, files?: Promise<unknown>} = { late: false }; on.files = load(size, () => on.late); return on; };
/** Begin with his files now, for whoever asks for him next: once the body he rides on is here, the line is free while the rest is still being worked out. */
export function early(quality, man = filmed(), load = fetched) { if (man) begun[sizeOf(quality)] ??= ask(sizeOf(quality), load); }
/** His files, on their way: nothing for the drawn man, or where they can't be had. @param quality of the stage: a phone gets the small ones @returns ask with how long to wait */
export function coming(man: boolean, quality: string, load = fetched): (ms?: number) => Promise<Loose | null> {
  const size = sizeOf(quality), on = man ? begun[size] ?? ask(size, load) : null; delete begun[size]; // not kept: once he stands, nobody needs them again
  return (ms = MAN_MS) => (on ? Promise.race([on.files, ...(Number.isFinite(ms) ? [new Promise((ok) => setTimeout(() => { on.late = true; ok(null); }, ms))] : [])]) : Promise.resolve(null));
}
/** For a picture made beforehand: he is on the stage, or it is no picture. */
export async function stand(stage, quality = 'laptop', man = filmed()) { if (!man) return null; const files = await coming(true, quality)(Infinity); if (!files) throw new Error('the film man has no files here'); return stage.be(files); }
/** Whose work he is made with. CC BY asks for the name, the license and that it was changed, where he is shown. */
export const CREDIT = [
  { what: 'His head', from: 'GNM head', at: 'https://github.com/google/gnm', by: 'Google', license: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' },
  { what: 'Skin detail', from: 'Infinite, 3D Head Scan', at: 'https://www.triplegangers.com', by: 'Lee Perry-Smith', license: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
];
